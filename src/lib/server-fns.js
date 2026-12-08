import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { analyzeRuns, parseTrace, planRequest } from "./engine.server";
import { DEFAULT_PROXY_CONFIG } from "./proxyDefaults";
import { encryptUpstreamKey } from "./credentials.server";
import { getSupabaseAdminClient, getUpstreamBaseUrl } from "./supabase.server";
import { requireSupabaseUser } from "./supabase-middleware";

const priceSchema = z
  .object({ cached: z.number().min(0).max(1000), fresh: z.number().min(0).max(1000), output: z.number().min(0).max(1000) })
  .partial()
  .optional();

async function loadConfig(supabase, userId) {
  const { data, error } = await supabase
    .from("proxy_configs")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data ?? DEFAULT_PROXY_CONFIG;
}

async function loadEvaluationRuns(supabase, userId, evalId) {
  const { data, error } = await supabase
    .from("task_runs")
    .select("*")
    .eq("user_id", userId)
    .eq("eval_id", evalId)
    .limit(2000);
  if (error) throw error;
  return data ?? [];
}

async function recomputeEvaluationRecord(supabase, userId, evalId) {
  const runs = await loadEvaluationRuns(supabase, userId, evalId);
  const seeds = new Set(runs.map((run) => Number(run.seed)));
  const baseline = runs.filter((run) => run.mode === "baseline");
  const optimized = runs.filter((run) => run.mode === "optimized");
  const sum = (list) => list.reduce((total, run) => total + (Number(run.cost_usd) || 0), 0);
  const passRate = (list) => {
    const scored = list.filter((run) => run.outcome === "pass" || run.outcome === "fail");
    if (!scored.length) return null;
    return (scored.filter((run) => run.outcome === "pass").length / scored.length) * 100;
  };

  const baselineCost = sum(baseline);
  const optimizedCost = sum(optimized);
  const reduction = baselineCost ? ((baselineCost - optimizedCost) / baselineCost) * 100 : 0;
  const baselinePass = passRate(baseline);
  const optimizedPass = passRate(optimized);
  const passDelta =
    baselinePass === null || optimizedPass === null ? null : Number((optimizedPass - baselinePass).toFixed(1));
  const pending = runs.filter((run) => run.outcome === "pending").length;
  const complete = seeds.size >= 3 && baseline.length > 0 && optimized.length > 0 && pending === 0;
  const gatePass = complete && reduction >= 15 && (passDelta ?? -99) >= -2;
  const { data, error } = await supabase
    .from("evaluations")
    .update({
      seeds: seeds.size,
      status: complete ? "complete" : "collecting",
      baseline_cost: Number(baselineCost.toFixed(2)),
      optimized_cost: Number(optimizedCost.toFixed(2)),
      reduction_pct: Number(reduction.toFixed(1)),
      baseline_pass: baselinePass === null ? 0 : Number(baselinePass.toFixed(1)),
      optimized_pass: optimizedPass === null ? 0 : Number(optimizedPass.toFixed(1)),
      pass_delta: passDelta ?? 0,
      gate_pass: gatePass,
      notes: complete
        ? gatePass
          ? "Gate met: cost reduction inside target band with pass-rate drop under 2 points."
          : reduction < 15
            ? "Gate missed: reduction below the 15% floor."
            : "Gate missed: pass-rate drop exceeded 2 points."
        : `${pending} run${pending === 1 ? "" : "s"} still need a grader signal; ${seeds.size}/3 seeds present.`,
    })
    .eq("id", evalId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw Object.assign(new Error("Evaluation not found."), { status: 404 });
  return data;
}

export const getProxySettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseUser])
  .handler(async ({ context }) => ({
    config: await loadConfig(context.supabase, context.user.id),
    upstreamBaseUrl: getUpstreamBaseUrl(),
  }));

export const listProxyApiKeys = createServerFn({ method: "GET" })
  .middleware([requireSupabaseUser])
  .handler(async ({ context }) => {
    const { data, error } = await getSupabaseAdminClient()
      .from("proxy_api_keys")
      .select("id, key_prefix, created_at, revoked_at")
      .eq("user_id", context.user.id)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  });

export const createProxyApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .handler(async ({ context }) => {
    const randomBytes = crypto.getRandomValues(new Uint8Array(32));
    const apiKey = `te_${btoa(String.fromCharCode(...randomBytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_")}`;
    const keyHashBuffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(apiKey));
    const keyHash = [...new Uint8Array(keyHashBuffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const { data, error } = await getSupabaseAdminClient()
      .from("proxy_api_keys")
      .insert({
        user_id: context.user.id,
        key_hash: keyHash,
        key_prefix: apiKey.slice(0, 10),
      })
      .select("id, key_prefix, created_at, revoked_at")
      .single();
    if (error) throw error;
    return { key: apiKey, record: data };
  });

export const revokeProxyApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .validator(z.object({ keyId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { data: key, error } = await getSupabaseAdminClient()
      .from("proxy_api_keys")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", data.keyId)
      .eq("user_id", context.user.id)
      .is("revoked_at", null)
      .select("id, key_prefix, created_at, revoked_at")
      .maybeSingle();
    if (error) throw error;
    if (!key) throw Object.assign(new Error("Active proxy key not found."), { status: 404 });
    return key;
  });

export const getUpstreamCredentialStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseUser])
  .handler(async ({ context }) => {
    const { data, error } = await getSupabaseAdminClient()
      .from("upstream_credentials")
      .select("user_id")
      .eq("user_id", context.user.id)
      .maybeSingle();
    if (error) throw error;
    return { configured: Boolean(data) };
  });

export const saveUpstreamCredential = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .validator(z.object({ apiKey: z.string().trim().min(1).max(2000) }))
  .handler(async ({ data, context }) => {
    const encrypted = await encryptUpstreamKey(data.apiKey);
    const { error } = await getSupabaseAdminClient()
      .from("upstream_credentials")
      .upsert(
        {
          user_id: context.user.id,
          encrypted_key: encrypted.encryptedKey,
          nonce: encrypted.nonce,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
    if (error) throw error;
    return { configured: true };
  });

export const removeUpstreamCredential = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .handler(async ({ context }) => {
    const { error } = await getSupabaseAdminClient()
      .from("upstream_credentials")
      .delete()
      .eq("user_id", context.user.id);
    if (error) throw error;
    return { configured: false };
  });

export const analyzeLogBatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .validator(
    z.object({
      name: z.string().min(1).max(140),
      content: z.string().min(2).max(2000000),
      price: priceSchema,
    }),
  )
  .handler(async ({ data, context }) => {
    const { supabase, user } = context;
    const config = await loadConfig(supabase, user.id);
    const price = {
      cached: data.price?.cached ?? config.price_cached,
      fresh: data.price?.fresh ?? config.price_fresh,
      output: data.price?.output ?? config.price_output,
    };

    const runs = parseTrace(data.content);
    if (!runs.length) {
      return { ok: false, error: "No task runs with messages were found in that file." };
    }

    const metrics = analyzeRuns(runs, price);
    const { data: report, error } = await supabase
      .from("exposure_reports")
      .insert({
        user_id: user.id,
        name: data.name,
        source: `${runs.length} task run${runs.length === 1 ? "" : "s"} parsed`,
        ...metrics,
        notes:
          "Estimate from historical traces only. Real savings require live proxy runs, because caching behaviour depends on the exact request stream.",
      })
      .select("*")
      .single();
    if (error) throw error;
    return { ok: true, report };
  });

export const saveProxyConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .validator(
    z.object({
      model: z.string().min(1).max(120),
      pruning_enabled: z.boolean(),
      tool_budget: z.number().min(1).max(64),
      meta_tool_enabled: z.boolean(),
      loop_guard_enabled: z.boolean(),
      turn_budget: z.number().min(1).max(500),
      judge_enabled: z.boolean(),
      judge_model: z.string().min(1).max(120),
      skills_enabled: z.boolean(),
      skill_retire_activations: z.number().min(1).max(500),
      skill_min_win_rate: z.number().min(0).max(1),
      price_cached: z.number().min(0).max(1000),
      price_fresh: z.number().min(0).max(1000),
      price_output: z.number().min(0).max(1000),
    }),
  )
  .handler(async ({ data, context }) => {
    const { data: config, error } = await context.supabase
      .from("proxy_configs")
      .upsert({ ...data, user_id: context.user.id, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
      .select("*")
      .single();
    if (error) throw error;
    return config;
  });

export const dryRunRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .validator(z.object({ body: z.string().min(2).max(400000) }))
  .handler(async ({ data, context }) => {
    const { supabase, user } = context;
    const config = await loadConfig(supabase, user.id);
    const { data: skills, error } = await supabase
      .from("micro_skills")
      .select("*")
      .eq("user_id", user.id)
      .neq("status", "retired")
      .limit(50);
    if (error) throw error;

    let body;
    try {
      body = JSON.parse(data.body);
    } catch {
      return { ok: false, error: "That request body is not valid JSON." };
    }

    const plan = planRequest(body, config, skills ?? []);
    return {
      ok: true,
      plan: {
        tools_before: (body.tools || []).length,
        tools_after: plan.tools.length,
        tools_kept: plan.tools.map((tool) => tool?.function?.name || tool?.name).filter(Boolean),
        actions: plan.actions,
        abort: plan.abort,
        turns: plan.trajectory.turns,
        repeated_signature: plan.trajectory.repeated?.signature || null,
        churn: plan.trajectory.churnCount,
        dense_errors: plan.trajectory.denseErrors,
        injected_messages: plan.messages.length - (body.messages || []).length,
      },
    };
  });

export const createEvaluation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .validator(
    z.object({
      name: z.string().min(1).max(140),
      dataset: z.string().min(1).max(140),
      tasks: z.number().min(1).max(5000),
    }),
  )
  .handler(async ({ data, context }) => {
    const { data: evaluation, error } = await context.supabase
      .from("evaluations")
      .insert({
        user_id: context.user.id,
        name: data.name,
        dataset: data.dataset,
        tasks: data.tasks,
        seeds: 0,
        status: "collecting",
        gate_pass: false,
        notes: "Collecting runs. Three seeds of baseline and optimized runs are required before the gate is scored.",
      })
      .select("*")
      .single();
    if (error) throw error;
    return evaluation;
  });

export const recomputeEvaluation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .validator(z.object({ evalId: z.string().uuid() }))
  .handler(async ({ data, context }) => ({
    ok: true,
    evaluation: await recomputeEvaluationRecord(context.supabase, context.user.id, data.evalId),
  }));

export const setRunOutcome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .validator(z.object({ runId: z.string().uuid(), outcome: z.enum(["pass", "fail", "pending"]) }))
  .handler(async ({ data, context }) => {
    const { data: run, error } = await context.supabase
      .from("task_runs")
      .update({ outcome: data.outcome })
      .eq("id", data.runId)
      .eq("user_id", context.user.id)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    if (!run) throw Object.assign(new Error("Run not found."), { status: 404 });

    if (run.eval_id) {
      const evaluation = await recomputeEvaluationRecord(context.supabase, context.user.id, run.eval_id);
      return { ok: true, run, evaluation };
    }
    return { ok: true, run };
  });
