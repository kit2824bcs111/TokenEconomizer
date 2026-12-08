import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import RunsTable from "@/components/RunsTable";
import { usd } from "@/lib/format";

export const Route = createFileRoute("/_app/runs/")({
  head: () => ({
    meta: [
      { title: "Runs · TokenEconomizer" },
      { name: "description", content: "Every proxied and baseline task run with tokens, cost, latency and result." },
    ],
  }),
  component: RunsPage,
});

const FILTERS = ["all", "optimized", "baseline"];

function RunsPage() {
  const [runs, setRuns] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    getSupabaseBrowserClient()
      .from("task_runs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200)
      .then(({ data, error }) => {
        if (error) throw error;
        if (active) setRuns(data ?? []);
      })
      .catch((error) => active && setLoadError(error?.message || "Could not load runs."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => (filter === "all" ? runs : runs.filter((run) => run.mode === filter)), [runs, filter]);

  const totals = useMemo(() => {
    const cost = visible.reduce((sum, run) => sum + (Number(run.cost_usd) || 0), 0);
    const optimized = visible.filter((run) => run.mode === "optimized");
    const baseline = visible.filter((run) => run.mode === "baseline");
    const saved = baseline.reduce((sum, run) => sum + (Number(run.cost_usd) || 0), 0) - optimized.reduce((sum, run) => sum + (Number(run.cost_usd) || 0), 0);
    return { cost, saved, optimized: optimized.length, baseline: baseline.length };
  }, [visible]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Runs"
        title="Inspect runs."
        description="Every task the proxy served, plus the vanilla runs it is measured against. Mark a result and the evaluation gate recalculates."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Runs", visible.length],
          ["Optimized", totals.optimized],
          ["Baseline", totals.baseline],
          ["Spend", usd(totals.cost)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border/80 bg-card/50 p-3.5">
            <p className="label-mono text-[9px]">{label}</p>
            <p className="num mt-1.5 text-[16px] text-foreground">{value}</p>
          </div>
        ))}
      </div>

      <Panel label="Run log" meta={loading ? "loading" : `${visible.length} shown`}>
        <div className="mb-3 flex gap-1.5">
          {FILTERS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-md border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors ${
                filter === value
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {value}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="text-[12px] text-muted-foreground">Loading…</p>
        ) : visible.length === 0 ? (
          <p className={`py-8 text-center text-[12px] ${loadError ? "text-destructive" : "text-muted-foreground"}`}>
            {loadError || "No runs yet. They appear here once the proxy serves a request."}
          </p>
        ) : (
          <RunsTable runs={visible} />
        )}
      </Panel>
    </div>
  );
}