import { planRequest } from "./engine.server.js";

export function getChatCompletionsUrl(baseUrl) {
  return `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
}

export function prepareChatCompletion(body, config, skills) {
  const plan = planRequest(body, config, skills);
  return {
    plan,
    body: {
      ...body,
      model: body.model || config.model,
      messages: plan.messages,
      tools: plan.tools.length ? plan.tools : undefined,
    },
  };
}

export function forwardUpstreamOnce({ baseUrl, apiKey, body, fetchImpl = fetch }) {
  return fetchImpl(getChatCompletionsUrl(baseUrl), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
}

export function createProxyResponse(upstream, { toolsPruned = 0, interventions = 0, latencyMs = 0 } = {}) {
  const headers = new Headers(upstream.headers);
  for (const header of [
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
    "set-cookie",
    "set-cookie2",
  ]) {
    headers.delete(header);
  }
  headers.set("x-te-tools-pruned", String(toolsPruned));
  headers.set("x-te-interventions", String(interventions));
  headers.set("x-te-latency-ms", String(latencyMs));
  headers.delete("content-length");
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });
}
