const ERROR_HINTS = [
  "error",
  "traceback",
  "exception",
  "failed",
  "not found",
  "no such file",
  "syntaxerror",
  "importerror",
  "modulenotfounderror",
  "assertionerror",
  "command not found",
];

const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "when", "then", "have", "has",
  "are", "was", "were", "will", "would", "should", "your", "their", "there", "which", "while",
  "using", "use", "used", "file", "files", "code", "task", "test", "tests", "please", "make",
  "sure", "returns", "return", "string", "object", "given", "path", "content", "call", "calls",
]);

export const estimateTokens = (value) => {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? "");
  return Math.max(1, Math.ceil(text.length / 4));
};

export const toolName = (tool) => tool?.function?.name || tool?.name || "unknown";
export const toolSchema = (tool) => tool?.function ?? tool ?? {};
export const toolSchemaTokens = (tool) => estimateTokens(toolSchema(tool));

const words = (text) => String(text || "").toLowerCase().match(/[a-z][a-z0-9_.-]{2,}/g) || [];

export const textOf = (content) => {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((p) => (typeof p === "string" ? p : p?.text || "")).join("\n");
  return content ? JSON.stringify(content) : "";
};

export const looksLikeError = (text) => {
  const lower = String(text || "").toLowerCase();
  return ERROR_HINTS.some((hint) => lower.includes(hint));
};

const signatureOf = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/0x[0-9a-f]+/g, "")
    .replace(/\d+/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);

const META_TOOL = {
  type: "function",
  function: {
    name: "tool_search",
    description:
      "Search the full tool catalog and load any pruned tool back into context. Use when the current tool mask lacks what the task needs.",
    parameters: {
      type: "object",
      properties: { query: { type: "string" }, limit: { type: "integer" } },
      required: ["query"],
    },
  },
};

export function scoreTool(tool, contextWords) {
  const name = toolName(tool).toLowerCase();
  const description = words(toolSchema(tool).description || "");
  let score = 0;
  if (contextWords.has(name)) score += 8;
  for (const part of name.split(/[-_.]/)) if (part.length > 2 && contextWords.has(part)) score += 3;
  for (const word of description) if (!STOP.has(word) && contextWords.has(word)) score += 1;
  return score;
}

export function pruneTools(tools, context, budget = 8, metaTool = true) {
  const contextWords = new Set(words(context));
  const ranked = tools
    .map((tool) => ({ tool, score: scoreTool(tool, contextWords), tokens: toolSchemaTokens(tool) }))
    .sort((a, b) => b.score - a.score || toolName(a.tool).localeCompare(toolName(b.tool)));

  const keepCount = Math.max(1, Math.min(Math.round(budget) || 1, ranked.length));
  const kept = ranked.slice(0, keepCount);
  const dropped = ranked.slice(keepCount);

  return {
    kept: metaTool ? [...kept.map((r) => r.tool), META_TOOL] : kept.map((r) => r.tool),
    dropped: dropped.map((r) => r.tool),
    droppedTokens: dropped.reduce((sum, r) => sum + r.tokens, 0),
    keptTokens: kept.reduce((sum, r) => sum + r.tokens, 0),
    scores: ranked.map((r) => ({
      name: toolName(r.tool),
      score: r.score,
      tokens: r.tokens,
      kept: kept.some((k) => k.tool === r.tool),
    })),
  };
}

export function analyzeTrajectory(messages = []) {
  const toolMessages = messages.filter((m) => m.role === "tool" || m.role === "function");
  const counts = new Map();
  for (const message of toolMessages) {
    const signature = signatureOf(textOf(message.content));
    if (!signature) continue;
    const entry = counts.get(signature) || { count: 0, tokens: estimateTokens(textOf(message.content)) };
    entry.count += 1;
    counts.set(signature, entry);
  }

  let repeated = null;
  for (const [signature, entry] of counts) {
    if (entry.count >= 3 && (!repeated || entry.count > repeated.count)) {
      repeated = { signature, count: entry.count, tokens: entry.tokens };
    }
  }

  const errorTurns = toolMessages.filter((m) => looksLikeError(textOf(m.content))).length;
  const denseErrors = toolMessages.length >= 4 && errorTurns / toolMessages.length >= 0.6;

  const edits = new Map();
  for (const message of messages) {
    for (const call of message.tool_calls || []) {
      const name = String(call.function?.name || "").toLowerCase();
      if (!/write|edit|patch|replace|create_file|apply/.test(name)) continue;
      let args = {};
      try {
        args = JSON.parse(call.function?.arguments || "{}");
      } catch {
        args = {};
      }
      const target = args.path || args.file || args.file_path || args.filename || name;
      edits.set(target, (edits.get(target) || 0) + 1);
    }
  }
  const churnCount = edits.size ? Math.max(...edits.values()) : 0;

  return {
    repeated,
    errorTurns,
    denseErrors,
    churnCount,
    churn: churnCount >= 3,
    turns: messages.filter((m) => m.role === "assistant").length,
    toolTurns: toolMessages.length,
  };
}

export function matchSkill(skills, errorText) {
  const haystack = String(errorText || "").toLowerCase();
  let best = null;
  for (const skill of skills) {
    const detectorWords = words(skill.detector).filter((w) => !STOP.has(w));
    if (!detectorWords.length) continue;
    const hits = detectorWords.filter((w) => haystack.includes(w)).length;
    const ratio = hits / detectorWords.length;
    if (ratio >= 0.5 && (!best || ratio > best.ratio)) best = { ...skill, ratio };
  }
  return best;
}

const REDIRECT_TEXT =
  "You are repeating a failing approach. Stop editing. Re-read the failing output, state the root cause in one sentence, then take a single different action before editing again.";

export function planRequest(body, config = {}, skills = []) {
  const messages = Array.isArray(body?.messages) ? body.messages : [];
  const tools = Array.isArray(body?.tools) ? body.tools : [];
  const anchor = messages.find((m) => m.role === "user")?.content;
  const anchorText = textOf(anchor);

  const actions = [];
  let nextMessages = messages.slice();
  let nextTools = tools;

  if (config.pruning_enabled !== false && tools.length) {
    const plan = pruneTools(tools, anchorText, config.tool_budget ?? 8, config.meta_tool_enabled !== false);
    nextTools = plan.kept;
    if (plan.dropped.length) {
      actions.push({
        type: "prune",
        detail: `${plan.dropped.length} tool schemas withheld`,
        tokens: plan.droppedTokens,
        tools: plan.dropped.map(toolName),
      });
    }
  }

  const trajectory = analyzeTrajectory(messages);
  let abort = false;

  if (config.loop_guard_enabled !== false) {
    if (trajectory.repeated) {
      actions.push({ type: "trigger", detail: `signature repeated ${trajectory.repeated.count}×` });
    }
    const alreadyRedirected = messages.some(
      (m) => m.role === "system" && textOf(m.content).includes("[te:redirect]"),
    );
    if (trajectory.repeated && !alreadyRedirected) {
      nextMessages = [...nextMessages, { role: "system", content: `[te:redirect] ${REDIRECT_TEXT}` }];
      actions.push({ type: "redirect", detail: "single corrective instruction injected" });
    }
    const budget = (config.turn_budget ?? 25) * 2.5;
    if (trajectory.churn && trajectory.denseErrors && trajectory.repeated && trajectory.turns > budget) {
      abort = true;
      actions.push({
        type: "abort",
        detail: "edit churn + dense errors + repeated signature past 2.5× turn budget",
      });
    }
  }

  if (config.skills_enabled !== false && skills.length) {
    const lastError = [...messages]
      .reverse()
      .find((m) => (m.role === "tool" || m.role === "function") && looksLikeError(textOf(m.content)));
    const skill = lastError ? matchSkill(skills, textOf(lastError.content)) : null;
    if (skill) {
      nextMessages = [...nextMessages, { role: "system", content: `[te:skill] ${skill.instruction}` }];
      actions.push({ type: "skill", detail: skill.name });
    }
  }

  return { tools: nextTools, messages: nextMessages, actions, abort, trajectory };
}

export function costFromUsage(usage, price = {}) {
  const cached = usage?.prompt_tokens_details?.cached_tokens || 0;
  const prompt = usage?.prompt_tokens || 0;
  const fresh = Math.max(0, prompt - cached);
  const output = usage?.completion_tokens || 0;
  const cost =
    (cached / 1e6) * (price.cached ?? 0) +
    (fresh / 1e6) * (price.fresh ?? 0) +
    (output / 1e6) * (price.output ?? 0);
  return { cached, fresh, output, cost };
}

function coerceRuns(parsed) {
  const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.runs) ? parsed.runs : [parsed];
  const withMessages = [];
  const flat = [];

  list.forEach((record, index) => {
    if (!record || typeof record !== "object") return;
    const messages = Array.isArray(record.messages) ? record.messages : Array.isArray(record.turns) ? record.turns : null;
    if (messages) {
      withMessages.push({
        task_id: record.task_id || record.taskId || record.id || `task-${index + 1}`,
        tools: record.tools || record.tool_schemas || [],
        messages,
      });
    } else if (record.role || record.tool_name) {
      flat.push(record);
    }
  });

  if (!withMessages.length && flat.length) {
    const grouped = new Map();
    for (const turn of flat) {
      const id = turn.task_id || turn.taskId || turn.task || "task-1";
      if (!grouped.has(id)) grouped.set(id, { task_id: id, tools: turn.tools || [], messages: [] });
      grouped.get(id).messages.push(turn);
    }
    return [...grouped.values()];
  }

  return withMessages;
}

export function parseTrace(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) throw new Error("The trace is empty.");

  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    return coerceRuns(JSON.parse(trimmed));
  }

  const lines = trimmed.split(/\r?\n/).filter((line) => line.trim());
  if (lines[0].includes(",") && !lines[0].trim().startsWith("{")) {
    const header = lines[0].split(",").map((h) => h.trim());
    const rows = lines.slice(1).map((line) => {
      const cells = line.split(",");
      const record = {};
      header.forEach((key, i) => {
        record[key] = cells[i]?.trim();
      });
      return {
        task_id: record.task_id,
        role: record.role || "assistant",
        tool_name: record.tool_name,
        content: record.content || record.output || "",
        tool_calls: record.tool_name
          ? [{ function: { name: record.tool_name, arguments: JSON.stringify({ path: record.path || "" }) } }]
          : undefined,
      };
    });
    return coerceRuns(rows);
  }

  return coerceRuns(lines.map((line) => JSON.parse(line)));
}

export function analyzeRuns(runs, price = {}) {
  const freshPrice = price.fresh ?? 0;
  let tasks = 0;
  let turns = 0;
  let loops = 0;
  let churnEvents = 0;
  let prunableTokens = 0;
  let loopBurnTokens = 0;
  let baselineTokens = 0;
  const usage = new Map();
  const loopSamples = [];

  for (const run of runs) {
    tasks += 1;
    const messages = run.messages || [];
    const assistantTurns = messages.filter((m) => m.role === "assistant").length || Math.ceil(messages.length / 2);
    turns += assistantTurns;

    const declared = (run.tools || []).map((tool) => ({ name: toolName(tool), tokens: toolSchemaTokens(tool) }));
    const declaredTokens = declared.reduce((sum, tool) => sum + tool.tokens, 0);
    const used = new Set();
    for (const message of messages) {
      for (const call of message.tool_calls || []) used.add(String(call.function?.name || "").toLowerCase());
      if (message.tool_name) used.add(String(message.tool_name).toLowerCase());
    }
    for (const name of used) usage.set(name, (usage.get(name) || 0) + 1);

    const unused = declared.filter((tool) => !used.has(tool.name.toLowerCase()));
    prunableTokens += unused.reduce((sum, tool) => sum + tool.tokens, 0) * assistantTurns;

    let messageTokens = 0;
    const signatures = new Map();
    for (const message of messages) {
      const tokens = estimateTokens(textOf(message.content) || message.tool_calls || "");
      messageTokens += tokens;
      if (message.role === "tool" || message.role === "function") {
        const signature = signatureOf(textOf(message.content));
        const entry = signatures.get(signature) || { count: 0, tokens };
        entry.count += 1;
        signatures.set(signature, entry);
      }
    }
    baselineTokens += messageTokens + declaredTokens * assistantTurns;

    for (const [, entry] of signatures) {
      if (entry.count >= 3) {
        loopBurnTokens += (entry.count - 1) * entry.tokens;
        loops += 1;
      }
    }

    const trajectory = analyzeTrajectory(messages);
    if (trajectory.churn) churnEvents += 1;
    if (trajectory.repeated && loopSamples.length < 4) {
      loopSamples.push({
        task_id: run.task_id,
        repeats: trajectory.repeated.count,
        churn: trajectory.churnCount,
        dense_errors: trajectory.denseErrors,
      });
    }
  }

  const savedTokens = prunableTokens + loopBurnTokens;
  const estSavingsPct = baselineTokens ? Math.min(60, (savedTokens / baselineTokens) * 100) : 0;
  const baselineCost = (baselineTokens / 1e6) * freshPrice;
  const estSavingsUsd = (savedTokens / 1e6) * freshPrice;

  const topTools = [...usage.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({ name, count }));

  return {
    tasks_parsed: tasks,
    turns_parsed: turns,
    loops_detected: loops,
    churn_events: churnEvents,
    prunable_tokens: Math.round(prunableTokens),
    loop_burn_tokens: Math.round(loopBurnTokens),
    baseline_tokens: Math.round(baselineTokens),
    baseline_cost_usd: Number(baselineCost.toFixed(2)),
    est_savings_pct: Number(estSavingsPct.toFixed(1)),
    est_savings_usd: Number(estSavingsUsd.toFixed(2)),
    top_tools: topTools,
    top_loops: loopSamples,
  };
}