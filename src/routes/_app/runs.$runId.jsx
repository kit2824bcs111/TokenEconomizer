import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import { setRunOutcome } from "@/lib/server-fns";
import { compact, ms, usd } from "@/lib/format";

export const Route = createFileRoute("/_app/runs/$runId")({
  head: () => ({
    meta: [{ title: "Run detail · TokenEconomizer" }],
  }),
  component: RunDetail,
});

const INTERVENTION_TONE = {
  none: "text-muted-foreground/60",
  prune: "text-[hsl(190_70%_62%)]",
  redirect: "text-[hsl(28_90%_62%)]",
  skill: "text-[hsl(280_55%_72%)]",
  abort: "text-[hsl(5_78%_62%)]",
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

  if (loading) return <p className="text-[12px] text-muted-foreground">Loading…</p>;
  if (loadError) return <p role="alert" className="text-[12px] text-destructive">{loadError}</p>;
  if (!run) return <p className="text-[12px] text-muted-foreground">That run no longer exists.</p>;

  const totalTokens = (run.tokens_cached || 0) + (run.tokens_fresh || 0) + (run.tokens_output || 0);

  return (
    <div className="space-y-6">
      <Link to="/runs" className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3 w-3" /> all runs
      </Link>

      <div className="flex flex-col gap-4 border-b border-border/60 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="label-mono mb-2">
            {run.dataset || "dataset"} · seed {run.seed ?? "—"}
          </p>
          <h1 className="font-mono text-[24px] leading-tight text-foreground">{run.task_id}</h1>
          <p className="mt-1.5 text-[12px] text-muted-foreground">
            {run.mode === "optimized" ? "Proxied run" : "Vanilla ReAct baseline"} · {run.turns ?? 0} turns ·{" "}
            {run.interventions ?? 0} interventions
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {["pass", "fail", "pending"].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setOutcome(value)}
              className={`rounded-md border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors ${
                run.outcome === value
                  ? value === "pass"
                    ? "border-primary/50 bg-primary/10 text-primary"
                    : value === "fail"
                      ? "border-[hsl(5_78%_62%)]/50 bg-[hsl(5_78%_62%)]/10 text-[hsl(5_78%_62%)]"
                      : "border-border bg-muted text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Cost", usd(run.cost_usd, 4)],
          ["Tokens", compact(totalTokens)],
          ["Latency", ms(run.latency_ms)],
          ["Cached share", totalTokens ? `${Math.round(((run.tokens_cached || 0) / totalTokens) * 100)}%` : "—"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border/80 bg-card/50 p-3.5">
            <p className="label-mono text-[9px]">{label}</p>
            <p className="num mt-1.5 text-[17px] text-foreground">{value}</p>
          </div>
        ))}
      </div>

      {run.abort_reason && (
        <div className="rounded-xl border border-[hsl(5_78%_62%)]/40 bg-[hsl(5_78%_62%)]/10 px-4 py-3">
          <p className="label-mono text-[9px] text-[hsl(5_78%_62%)]">Aborted</p>
          <p className="mt-1 text-[12px] text-foreground/90">{run.abort_reason}</p>
        </div>
      )}

      {run.tool_mask?.length > 0 && (
        <div className="rounded-xl border border-border/80 bg-card/50 p-4">
          <p className="label-mono mb-2">Tool mask held for this task</p>
          <div className="flex flex-wrap gap-1.5">
            {run.tool_mask.map((name) => (
              <span key={name} className="rounded border border-border/70 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                {name}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="panel p-4 sm:p-5">
        <p className="label-mono mb-3">Turn timeline</p>
        {turns.length === 0 ? (
          <p className="py-6 text-center text-[12px] text-muted-foreground">No turn records for this run.</p>
        ) : (
          <ol className="space-y-0">
            {turns.map((turn) => (
              <li key={turn.id} className="flex gap-3 border-b border-border/40 py-2.5 last:border-0">
                <span className="num w-6 shrink-0 pt-0.5 text-[10px] text-muted-foreground/60">
                  {String(turn.index).padStart(2, "0")}
                </span>
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                    turn.ok === false ? "bg-[hsl(5_78%_62%)]" : "bg-primary/70"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-mono text-[11.5px] text-foreground/90">{turn.tool_name || "assistant"}</span>
                    {turn.intervention && turn.intervention !== "none" && (
                      <span className={`num text-[9.5px] uppercase tracking-[0.1em] ${INTERVENTION_TONE[turn.intervention]}`}>
                        {turn.intervention}
                      </span>
                    )}
                    <span className="num ml-auto text-[10px] text-muted-foreground/70">
                      {compact((turn.tokens_in || 0) + (turn.tokens_out || 0))} tok · {usd(turn.cost_usd, 4)}
                    </span>
                  </div>
                  {turn.note && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{turn.note}</p>}
                  {turn.error_signature && (
                    <p className="mt-0.5 truncate font-mono text-[10px] text-[hsl(5_78%_62%)]/80">{turn.error_signature}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}