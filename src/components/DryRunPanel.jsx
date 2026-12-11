import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { dryRunRequest } from "@/lib/server-fns";
import { SAMPLE_TOOLS, SAMPLE_TRACE } from "@/lib/sampleTrace";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";

const DEFAULT_BODY = () =>
  JSON.stringify({ model: "gemini-3.8-flash", messages: SAMPLE_TRACE.messages, tools: SAMPLE_TOOLS }, null, 2);

const TONE = {
  prune: "text-info",
  trigger: "text-warning",
  redirect: "text-warning",
  skill: "text-foreground",
  abort: "text-danger",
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
      <p className="text-sm leading-relaxed text-muted-foreground">
        Runs the pipeline without calling upstream: pruning, trigger detection, redirect and skill match.
      </p>
      <Textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        spellCheck={false}
        className="min-h-44 resize-y font-mono leading-relaxed"
      />
      <div className="flex items-center gap-2">
        <Button
          type="button"
          onClick={onRun}
          disabled={busy}
        >
          {busy ? "Running…" : "Run dry pass"}
        </Button>
        <Button
          type="button"
          onClick={() => {
            setBody(DEFAULT_BODY());
            setResult(null);
          }}
          variant="ghost"
        >
          Reset
        </Button>
      </div>

      {result && !result.ok && <Alert variant="destructive">{result.error}</Alert>}

      {plan && (
        <div className="space-y-3 rounded-lg border border-border bg-black/25 p-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <p className="text-xs text-muted-foreground">Tools</p>
              <p className="num mt-1 text-sm text-foreground">
                {plan.tools_before} to <span className="text-info">{plan.tools_after}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Turns</p>
              <p className="num mt-1 text-sm text-foreground">{plan.turns}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Verdict</p>
              <p className={`num mt-1 text-sm capitalize ${plan.abort ? "text-danger" : "text-success"}`}>
                {plan.abort ? "abort" : plan.actions.length ? "intervene" : "clean"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1">
            {plan.tools_kept.map((name) => (
              <span key={name} className="rounded-md border border-border px-2 py-1 font-mono text-xs text-muted-foreground">
                {name}
              </span>
            ))}
          </div>

          {plan.actions.length > 0 && (
            <ul className="space-y-1 border-t border-border/50 pt-2">
              {plan.actions.map((action, i) => (
                <li key={i} className="flex items-baseline gap-2 text-sm">
                  <span className={`num w-[72px] shrink-0 capitalize ${TONE[action.type] || "text-muted-foreground"}`}>
                    {action.type}
                  </span>
                  <span className="text-muted-foreground">{action.detail}</span>
                </li>
              ))}
            </ul>
          )}

          <p className="border-t border-border pt-3 font-mono text-xs leading-relaxed text-muted-foreground">
            Churn {plan.churn}, dense errors {String(plan.dense_errors)}, injected {plan.injected_messages}
          </p>
        </div>
      )}
    </div>
  );
}