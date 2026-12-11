import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import RunsTable from "@/components/RunsTable";
import { usd } from "@/lib/format";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert } from "@/components/ui/alert";

export const Route = createFileRoute("/_app/runs/")({
  head: () => ({
    meta: [
      { title: "Runs · TokenEconomizer" },
      { name: "description", content: "Every proxied and baseline task run with tokens, cost, latency and result." },
    ],
  }),
  component: RunsPage,
});

const FILTERS = [["all", "All"], ["optimized", "Optimized"], ["baseline", "Baseline"]];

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
        title="Runs"
        description="Every task the proxy served, plus the vanilla runs it is measured against. Mark a result and the evaluation gate recalculates."
      />

      <dl className="grid grid-cols-2 divide-x divide-border border-y border-border py-4 sm:grid-cols-4">
        {[
          ["Runs", visible.length],
          ["Optimized", totals.optimized],
          ["Baseline", totals.baseline],
          ["Spend", usd(totals.cost)],
        ].map(([label, value]) => (
          <div key={label} className="px-3 first:pl-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="num mt-1 text-lg">{value}</dd>
          </div>
        ))}
      </dl>

      <Panel label="Run log" meta={loading ? "Loading" : `${visible.length} shown`}>
        <Tabs value={filter} onValueChange={setFilter} className="mb-4">
          <TabsList aria-label="Filter runs">
            {FILTERS.map(([value, label]) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
          </TabsList>
        </Tabs>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading runs…</p>
        ) : visible.length === 0 ? (
          loadError
            ? <Alert variant="destructive">{loadError}</Alert>
            : <p className="py-6 text-sm text-muted-foreground">No runs yet. Point an agent at the proxy and its requests will appear here.</p>
        ) : (
          <RunsTable runs={visible} />
        )}
      </Panel>
    </div>
  );
}