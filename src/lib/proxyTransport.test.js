import assert from "node:assert/strict";
import test from "node:test";
import {
  createProxyResponse,
  forwardUpstreamOnce,
  getChatCompletionsUrl,
  prepareChatCompletion,
} from "./proxyTransport.js";

const config = {
  model: "gemini-3.8-flash",
  pruning_enabled: false,
  loop_guard_enabled: false,
  skills_enabled: false,
  meta_tool_enabled: false,
};

const callA = {
  id: "call-a",
  type: "function",
  function: { name: "read_file", arguments: '{"path":"README.md"}' },
  extra_content: { google: { thought_signature: "signature-a" } },
};

const callB = {
  id: "call-b",
  type: "function",
  function: { name: "search_files", arguments: '{"query":"Gemini"}' },
  extra_content: { google: { thought_signature: "signature-b" } },
};

test("builds the Gemini OpenAI-compatible path without adding another version segment", () => {
  assert.equal(
    getChatCompletionsUrl("https://generativelanguage.googleapis.com/v1beta/openai"),
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  );
  assert.equal(
    getChatCompletionsUrl("https://generativelanguage.googleapis.com/v1beta/openai/"),
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  );
});

test("preserves Gemini thought signatures through sequential tool-call history", () => {
  const messages = [{ role: "user", content: "Inspect the project and summarize its Gemini setup." }];
  const firstRequest = prepareChatCompletion({ messages, tools: [] }, config, []);
  assert.equal(firstRequest.body.model, "gemini-3.8-flash");

  messages.push(
    { role: "assistant", tool_calls: [callA] },
    { role: "tool", tool_call_id: callA.id, content: "Read README.md." },
  );
  const secondRequest = prepareChatCompletion({ messages, tools: [] }, config, []);
  assert.deepEqual(secondRequest.body.messages, messages);
  assert.deepEqual(secondRequest.body.messages[1].tool_calls[0].extra_content, callA.extra_content);

  messages.push(
    { role: "assistant", tool_calls: [callB] },
    { role: "tool", tool_call_id: callB.id, content: "Found Gemini configuration." },
  );
  const thirdRequest = prepareChatCompletion({ messages, tools: [] }, config, []);
  assert.deepEqual(thirdRequest.body.messages, messages);
  assert.deepEqual(thirdRequest.body.messages[1].tool_calls[0].extra_content, callA.extra_content);
  assert.deepEqual(thirdRequest.body.messages[3].tool_calls[0].extra_content, callB.extra_content);
});

test("passes streaming tool-call signature chunks through without changing bytes", async () => {
  const streamText = [
    `data: ${JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, ...callA }] } }] })}\n\n`,
    `data: ${JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, ...callB }] } }] })}\n\n`,
    "data: [DONE]\n\n",
  ].join("");
  const upstream = new Response(streamText, {
    headers: { "content-type": "text/event-stream" },
  });
  const [clientStream, telemetryStream] = upstream.body.tee();
  const response = createProxyResponse(
    new Response(clientStream, { status: 200, headers: upstream.headers }),
  );

  assert.equal(await response.text(), streamText);
  assert.equal(await new Response(telemetryStream).text(), streamText);
});

test("returns upstream 429 responses unchanged and performs no retry", async () => {
  let fetchCount = 0;
  const upstreamBody = JSON.stringify({ error: { code: 429, message: "rate limited" } });
  const upstream = await forwardUpstreamOnce({
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    apiKey: "test-key",
    body: { model: config.model, messages: [] },
    fetchImpl: async (url) => {
      fetchCount += 1;
      assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
      return new Response(upstreamBody, {
        status: 429,
        headers: { "content-type": "application/json", "retry-after": "5" },
      });
    },
  });
  const response = createProxyResponse(upstream);

  assert.equal(fetchCount, 1);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "5");
  assert.equal(await response.text(), upstreamBody);
});
