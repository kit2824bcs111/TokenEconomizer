import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import LogIntake from "@/components/LogIntake";
import ExposureReportCard from "@/components/ExposureReportCard";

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
        eyebrow="Log analysis"
        title="Measure exposure before traffic."
        description="Upload historical traces to count what pruning would have withheld and what failure loops burned. This is an estimate, not a saving: only live proxy runs prove the number."
      />

      <Panel label="New batch" meta="JSON · JSONL · CSV">
        <LogIntake onAnalyzed={(report) => setReports((current) => [report, ...current])} />
      </Panel>

      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <p className="label-mono">Reports</p>
          <p className="num text-[10px] text-muted-foreground">{reports.length} batches</p>
        </div>

        {loading && <p className="text-[12px] text-muted-foreground">Loading…</p>}

        {!loading && reports.length === 0 && (
          <div className="rounded-xl border border-dashed border-border/80 px-4 py-10 text-center">
            <p className={loadError ? "text-[12.5px] text-destructive" : "text-[12.5px] text-muted-foreground"}>
              {loadError || "No batches yet. Load the sample trace to see the arithmetic."}
            </p>
          </div>
        )}

        {reports.map((report) => (
          <ExposureReportCard key={report.id} report={report} />
        ))}
      </div>
    </div>
  );
}