import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import { setRunOutcome } from "@/lib/server-fns";
import { compact, ms, usd } from "@/lib/format";
import StatusBadge from "@/components/StatusBadge";
import { Alert } from "@/components/ui/alert";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export const Route = createFileRoute("/_app/runs/$runId")({
  head: () => ({
    meta: [{ title: "Run detail · TokenEconomizer" }],
  }),
  component: RunDetail,
});

const INTERVENTION_TONE = {
  none: "text-muted-foreground",
  prune: "text-info",
  redirect: "text-warning",
  skill: "text-foreground",
  abort: "text-danger",
};

function RunDetail() {
  const { runId } = Route.useParams();
  const [run, setRun] = useState(null);
  const [turns, setTurns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const mark = useServerFn(setRunOutcome);

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseBrowserClient();
    Promise.all([
      supabase.from("task_runs").select("*").eq("id", runId).maybeSingle(),
      supabase.from("run_turns").select("*").eq("run_id", runId).order("index", { ascending: true }).limit(200),
    ])
      .then(([runResult, turnsResult]) => {
        if (runResult.error) throw runResult.error;
        if (turnsResult.error) throw turnsResult.error;
        if (!active) return;
        setRun(runResult.data);
        setTurns(turnsResult.data ?? []);
      })
      .catch((error) => active && setLoadError(error?.message || "Could not load run details."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [runId]);

  const setOutcome = async (outcome) => {
    try {
      await mark({ data: { runId, outcome } });
      setRun((current) => ({ ...current, outcome }));
      toast.success(`Marked ${outcome}`);
    } catch (error) {
      toast.error(error?.message || "Could not record the result");
    }
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading run…</p>;
  if (loadError) return <Alert variant="destructive">{loadError}</Alert>;
  if (!run) return <p className="text-sm text-muted-foreground">That run no longer exists.</p>;

  const totalTokens = (run.tokens_cached || 0) + (run.tokens_fresh || 0) + (run.tokens_output || 0);

  return (
    <div className="space-y-6">
      <Link to="/runs" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
        <ArrowLeft className="h-4 w-4" /> All runs
      </Link>

      <div className="flex flex-col gap-4 border-b border-border/60 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            {run.dataset || "Dataset"}, seed {run.seed ?? "—"}
          </p>
          <h1 className="num mt-2 break-all text-[28px] font-semibold tracking-tight text-foreground">{run.task_id}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {run.mode === "optimized" ? "Proxied run" : "Vanilla ReAct baseline"}, {run.turns ?? 0} turns,{" "}
            {run.interventions ?? 0} interventions
          </p>
        </div>
        <ToggleGroup
          type="single"
          value={run.outcome || "pending"}
          onValueChange={(value) => value && setOutcome(value)}
          aria-label="Run outcome"
          className="justify-start"
        >
          {["pass", "fail", "pending"].map((value) => (
            <ToggleGroupItem key={value} value={value} aria-label={`Mark run ${value}`} aria-pressed={(run.outcome || "pending") === value}>
              {value.charAt(0).toUpperCase() + value.slice(1)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <dl className="grid grid-cols-2 divide-x divide-border border-y border-border py-4 sm:grid-cols-4">
        {[
          ["Cost", usd(run.cost_usd, 4)],
          ["Tokens", compact(totalTokens)],
          ["Latency", ms(run.latency_ms)],
          ["Cached share", totalTokens ? `${Math.round(((run.tokens_cached || 0) / totalTokens) * 100)}%` : "—"],
        ].map(([label, value]) => (
          <div key={label} className="px-3 first:pl-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="num mt-1 text-lg text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      {run.abort_reason && (
        <Alert variant="destructive">
          <p className="font-medium">Run aborted</p>
          <p className="mt-1">{run.abort_reason}</p>
        </Alert>
      )}

      {run.tool_mask?.length > 0 && (
        <section className="border-t border-border pt-5">
          <h2 className="mb-3 text-base font-semibold">Tool mask held for this task</h2>
          <div className="flex flex-wrap gap-1.5">
            {run.tool_mask.map((name) => (
              <span key={name} className="rounded-md border border-border px-2 py-1 font-mono text-xs text-muted-foreground">
                {name}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="border-t border-border pt-5">
        <h2 className="mb-3 text-base font-semibold">Turn timeline</h2>
        {turns.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">No turn records for this run.</p>
        ) : (
          <ol className="divide-y divide-border">
            {turns.map((turn) => (
              <li key={turn.id} className="flex gap-3 py-3">
                <span className="num w-8 shrink-0 pt-0.5 text-sm text-muted-foreground">
                  {String(turn.index).padStart(2, "0")}
                </span>
                <span className={`mt-2 h-2 w-2 shrink-0 rounded-sm ${turn.ok === false ? "bg-danger" : "bg-success"}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="num text-sm text-foreground">{turn.tool_name || "assistant"}</span>
                    {turn.intervention && turn.intervention !== "none" && (
                      <span className={`num text-xs capitalize ${INTERVENTION_TONE[turn.intervention]}`}>
                        {turn.intervention}
                      </span>
                    )}
                    <span className="num ml-auto text-xs text-muted-foreground">
                      {compact((turn.tokens_in || 0) + (turn.tokens_out || 0))} tokens, {usd(turn.cost_usd, 4)}
                    </span>
                  </div>
                  {turn.note && <p className="mt-1 truncate text-sm text-muted-foreground">{turn.note}</p>}
                  {turn.error_signature && (
                    <p className="num mt-1 truncate text-xs text-danger">{turn.error_signature}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}