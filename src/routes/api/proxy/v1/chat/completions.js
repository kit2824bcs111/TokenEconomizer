import { createFileRoute } from "@tanstack/react-router";
import { waitUntil } from "cloudflare:workers";
import { costFromUsage } from "@/lib/engine.server";
import { decryptUpstreamKey } from "@/lib/credentials.server";
import { DEFAULT_PROXY_CONFIG } from "@/lib/proxyDefaults";
import { createProxyResponse, forwardUpstreamOnce, prepareChatCompletion } from "@/lib/proxyTransport";
import { getSupabaseAdminClient, getUpstreamBaseUrl } from "@/lib/supabase.server";

const unauthorized = () =>
  Response.json(
    { error: { type: "authentication_error", message: "A valid TokenEconomizer proxy API key is required." } },
    { status: 401, headers: { "www-authenticate": "Bearer" } },
  );

async function authenticateProxyKey(request) {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+([A-Za-z0-9._~-]+)$/i);
  if (!match) return { response: unauthorized() };

  const hashBuffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(match[1]));
  const keyHash = [...new Uint8Array(hashBuffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("proxy_api_keys")
    .select("user_id")
    .eq("key_hash", keyHash)
    .is("revoked_at", null)
    .maybeSingle();
  if (error) {
    console.error("Proxy API key lookup failed.", error);
    return {
      response: Response.json(
        { error: { type: "server_error", message: "Proxy authentication is temporarily unavailable." } },
        { status: 500 },
      ),
    };
  }
  if (!data) return { response: unauthorized() };
  return { supabase, userId: data.user_id };
}

async function getOwnerConfig(supabase, userId) {
  const { data, error } = await supabase
    .from("proxy_configs")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data ?? DEFAULT_PROXY_CONFIG;
}

async function recordUsage(supabase, userId, usagePayload, config, plan, latency) {
  if (!usagePayload?.usage) return;
  const usage = costFromUsage(usagePayload.usage, {
    cached: config.price_cached,
    fresh: config.price_fresh,
    output: config.price_output,
  });
  const { error } = await supabase.from("task_runs").insert({
    user_id: userId,
    task_id: usagePayload.taskId,
    task_name: "Live proxied request",
    dataset: "live",
    mode: "optimized",
    seed: 0,
    tokens_cached: usage.cached,
    tokens_fresh: usage.fresh,
    tokens_output: usage.output,
    cost_usd: Number(usage.cost.toFixed(4)),
    latency_ms: latency,
    turns: plan.trajectory.turns,
    outcome: "pending",
    interventions: plan.actions.filter((action) => action.type !== "trigger").length,
    tool_mask: plan.tools.map((tool) => tool?.function?.name || tool?.name).filter(Boolean),
  });
  if (error) throw error;
}

async function recordJsonUsage(response, supabase, userId, config, plan, latency, taskId) {
  const payload = await response.json();
  await recordUsage(supabase, userId, { ...payload, taskId }, config, plan, latency);
}

async function recordStreamUsage(stream, supabase, userId, config, plan, latency, taskId) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let usagePayload;

  const inspectLine = (line) => {
    if (!line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") return;
    try {
      const event = JSON.parse(data);
      if (event.usage) usagePayload = event;
    } catch (error) {
      console.warn("Skipping an unparseable upstream stream event for telemetry.", error);
    }
  };

  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";
    for (const line of lines) inspectLine(line);
    if (done) break;
  }
  if (buffer) inspectLine(buffer);
  await recordUsage(supabase, userId, { ...usagePayload, taskId }, config, plan, latency);
}

function proxyFailure(error) {
  console.error("Proxy request failed.", error);
  return Response.json(
    { error: { type: "server_error", message: "The proxy could not complete this request." } },
    { status: 500 },
  );
}

export const Route = createFileRoute("/api/proxy/v1/chat/completions")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = await authenticateProxyKey(request);
        if (auth.response) return auth.response;
        try {
          const config = await getOwnerConfig(auth.supabase, auth.userId);
          return Response.json({
            endpoint: "/api/proxy/v1/chat/completions",
            configured: true,
            model: config.model,
            pruning: config.pruning_enabled,
            tool_budget: config.tool_budget,
            loop_guard: config.loop_guard_enabled,
          });
        } catch (error) {
          return proxyFailure(error);
        }
      },
      POST: async ({ request }) => {
        const auth = await authenticateProxyKey(request);
        if (auth.response) return auth.response;

        let body;
        try {
          body = await request.json();
        } catch {
          return Response.json(
            { error: { type: "invalid_request", message: "Body must be JSON." } },
            { status: 400 },
          );
        }
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          return Response.json(
            { error: { type: "invalid_request", message: "Body must be a JSON object." } },
            { status: 400 },
          );
        }

        try {
          const config = await getOwnerConfig(auth.supabase, auth.userId);
          const { data: credential, error: credentialError } = await auth.supabase
            .from("upstream_credentials")
            .select("encrypted_key, nonce")
            .eq("user_id", auth.userId)
            .maybeSingle();
          if (credentialError) throw credentialError;
          if (!credential) {
            return Response.json(
              { error: { type: "not_configured", message: "Add an upstream API key in the dashboard first." } },
              { status: 503 },
            );
          }

          const upstreamKey = await decryptUpstreamKey(credential.encrypted_key, credential.nonce);
          let skills = [];
          if (config.skills_enabled) {
            const { data, error } = await auth.supabase
              .from("micro_skills")
              .select("*")
              .eq("user_id", auth.userId)
              .neq("status", "retired")
              .limit(50);
            if (error) throw error;
            skills = data ?? [];
          }

          const { plan, body: upstreamBody } = prepareChatCompletion(body, config, skills);
          if (plan.abort) {
            return Response.json(
              {
                error: {
                  type: "loop_aborted",
                  message:
                    "TokenEconomizer aborted this run: edit churn, dense errors and a repeated failure signature persisted past 2.5× the turn budget.",
                  trajectory: plan.trajectory,
                },
              },
              { status: 409, headers: { "x-te-aborted": "1" } },
            );
          }

          const startedAt = Date.now();
          let upstream;
          try {
            upstream = await forwardUpstreamOnce({
              baseUrl: getUpstreamBaseUrl(),
              apiKey: upstreamKey,
              body: upstreamBody,
            });
          } catch (error) {
            console.error("Upstream request failed.", error);
            return Response.json(
              { error: { type: "upstream_error", message: "The configured upstream could not be reached." } },
              { status: 502 },
            );
          }

          const latency = Date.now() - startedAt;
          const taskId = request.headers.get("x-te-task-id") || `live-${crypto.randomUUID()}`;
          if (upstream.ok) {
            const telemetry = body.stream === true && upstream.body
              ? (() => {
                  const [clientStream, telemetryStream] = upstream.body.tee();
                  upstream = new Response(clientStream, {
                    status: upstream.status,
                    statusText: upstream.statusText,
                    headers: upstream.headers,
                  });
                  return recordStreamUsage(
                    telemetryStream,
                    auth.supabase,
                    auth.userId,
                    config,
                    plan,
                    latency,
                    taskId,
                  );
                })()
              : recordJsonUsage(upstream.clone(), auth.supabase, auth.userId, config, plan, latency, taskId);
            waitUntil(telemetry.catch((error) => console.error("Proxy usage recording failed.", error)));
          }

          const toolsPruned = plan.actions.find((action) => action.type === "prune")?.tools.length ?? 0;
          return createProxyResponse(upstream, {
            toolsPruned,
            interventions: plan.actions.length,
            latencyMs: latency,
          });
        } catch (error) {
          return proxyFailure(error);
        }
      },
    },
  },
});
