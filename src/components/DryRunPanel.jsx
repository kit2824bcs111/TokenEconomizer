import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { dryRunRequest } from "@/lib/server-fns";
import { SAMPLE_TOOLS, SAMPLE_TRACE } from "@/lib/sampleTrace";
import { inputClass } from "./Field";

const DEFAULT_BODY = () =>
  JSON.stringify({ model: "gemini-3.8-flash", messages: SAMPLE_TRACE.messages, tools: SAMPLE_TOOLS }, null, 2);

const TONE = {
  prune: "text-[hsl(190_70%_62%)]",
  trigger: "text-[hsl(28_90%_62%)]",
  redirect: "text-[hsl(28_90%_62%)]",
  skill: "text-[hsl(280_55%_72%)]",
  abort: "text-[hsl(5_78%_62%)]",
};

export default function DryRunPanel() {
  const [body, setBody] = useState(DEFAULT_BODY);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = useServerFn(dryRunRequest);

  const onRun = async () => {
    setBusy(true);
    try {
      const response = await run({ data: { body } });
      setResult(response);
    } catch (error) {
      setResult({ ok: false, error: error?.message || "The dry pass failed." });
    } finally {
      setBusy(false);
    }
  };

  const plan = result?.plan;

  return (
    <div className="space-y-3">
      <p className="text-[11.5px] leading-relaxed text-muted-foreground">
        Runs the pipeline without calling upstream: pruning, trigger detection, redirect and skill match.
      </p>
      <textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        spellCheck={false}
        className={`${inputClass} h-44 resize-y leading-relaxed`}
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onRun}
          disabled={busy}
          className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-primary transition-colors hover:bg-primary/20 disabled:opacity-50"
        >
          {busy ? "running…" : "dry pass"}
        </button>
        <button
          type="button"
          onClick={() => {
            setBody(DEFAULT_BODY());
            setResult(null);
          }}
          className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground hover:text-foreground"
        >
          reset
        </button>
      </div>

      {result && !result.ok && <p className="text-[11.5px] text-[hsl(5_78%_62%)]">{result.error}</p>}

      {plan && (
        <div className="space-y-3 rounded-lg border border-border/70 bg-black/25 p-3">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <p className="label-mono text-[9px]">tools</p>
              <p className="num mt-1 text-[13px] text-foreground">
                {plan.tools_before} → <span className="text-primary">{plan.tools_after}</span>
              </p>
            </div>
            <div>
              <p className="label-mono text-[9px]">turns</p>
              <p className="num mt-1 text-[13px] text-foreground">{plan.turns}</p>
            </div>
            <div>
              <p className="label-mono text-[9px]">verdict</p>
              <p className={`num mt-1 text-[13px] ${plan.abort ? "text-[hsl(5_78%_62%)]" : "text-primary"}`}>
                {plan.abort ? "abort" : plan.actions.length ? "intervene" : "clean"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1">
            {plan.tools_kept.map((name) => (
              <span key={name} className="rounded border border-border/70 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                {name}
              </span>
            ))}
          </div>

          {plan.actions.length > 0 && (
            <ul className="space-y-1 border-t border-border/50 pt-2">
              {plan.actions.map((action, i) => (
                <li key={i} className="flex items-baseline gap-2 text-[11px]">
                  <span className={`num w-[52px] shrink-0 uppercase ${TONE[action.type] || "text-muted-foreground"}`}>
                    {action.type}
                  </span>
                  <span className="text-muted-foreground">{action.detail}</span>
                </li>
              ))}
            </ul>
          )}

          <p className="border-t border-border/50 pt-2 font-mono text-[10px] leading-relaxed text-muted-foreground/70">
            churn {plan.churn} · dense errors {String(plan.dense_errors)} · injected {plan.injected_messages}
          </p>
        </div>
      )}
    </div>
  );
}