import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import LogIntake from "@/components/LogIntake";
import ExposureReportCard from "@/components/ExposureReportCard";
import { Alert } from "@/components/ui/alert";

export const Route = createFileRoute("/_app/logs")({
  head: () => ({
    meta: [
      { title: "Log analysis · TokenEconomizer" },
      { name: "description", content: "Estimate prunable tool schemas and loop burn from historical agent traces." },
    ],
  }),
  component: LogsPage,
});

function LogsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    getSupabaseBrowserClient()
      .from("exposure_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (error) throw error;
        if (active) setReports(data ?? []);
      })
      .catch((error) => active && setLoadError(error?.message || "Could not load reports."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Log analysis"
        description="Upload historical traces to estimate prunable schemas and the cost of failure loops. Estimates only; savings are confirmed by live proxy runs."
      />

      <Panel label="New batch" meta="JSON, JSONL or CSV" surface>
        <LogIntake onAnalyzed={(report) => setReports((current) => [report, ...current])} />
      </Panel>

      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <p className="label-mono">Reports</p>
          <p className="num text-xs text-muted-foreground">{reports.length} batches</p>
        </div>

        {loading && <p className="text-sm text-muted-foreground">Loading reports…</p>}

        {!loading && reports.length === 0 && (
          <div className="rounded-surface border border-dashed border-border/80 px-4 py-10 text-center">
            {loadError
              ? <Alert variant="destructive">{loadError}</Alert>
              : <p className="text-sm text-muted-foreground">No batches yet. Load the sample trace to see the estimate.</p>}
          </div>
        )}

        {reports.map((report) => (
          <ExposureReportCard key={report.id} report={report} />
        ))}
      </div>
    </div>
  );
}