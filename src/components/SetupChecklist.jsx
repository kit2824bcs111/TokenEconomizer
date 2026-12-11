import { Link } from "@tanstack/react-router";
import StatusBadge from "@/components/StatusBadge";

const STEPS = [
  {
    key: "configured",
    title: "Point the agent at the proxy",
    body: "Swap the base URL. Pruning and loop guards apply on the first turn.",
    cta: "Configure proxy",
    to: "/proxy",
  },
  {
    key: "hasReports",
    title: "Estimate exposure from old logs",
    body: "Upload traces to count prunable schemas and loop burn before live traffic.",
    cta: "Analyze logs",
    to: "/logs",
  },
  {
    key: "hasEvaluation",
    title: "Run three seeds against vanilla",
    body: "Compare against a vanilla baseline. Every run needs a pass or fail result.",
    cta: "Start evaluation",
    to: "/evaluations",
  },
];

export default function SetupChecklist({ configured, hasReports, hasEvaluation }) {
  const done = { configured, hasReports, hasEvaluation };

  return (
    <section aria-labelledby="setup-heading" className="border-t border-border pt-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="setup-heading" className="text-base font-semibold">Setup</h2>
        <p className="text-xs text-muted-foreground">
          {Object.values(done).filter(Boolean).length} of 3 complete
        </p>
      </div>
      <div className="divide-y divide-border">
        {STEPS.map((step) => (
          <Link key={step.key} to={step.to} className="group flex flex-wrap items-center gap-x-3 gap-y-1 py-3 hover:text-foreground">
            <StatusBadge variant={done[step.key] ? "success" : "neutral"}>
              {done[step.key] ? "Done" : "Next"}
            </StatusBadge>
            <span className="text-sm font-medium">{step.title}</span>
            <span className="basis-full pl-[4.25rem] text-xs text-muted-foreground sm:basis-auto sm:pl-0">{step.body}</span>
            <span className="ml-auto hidden text-xs text-muted-foreground underline-offset-4 group-hover:underline sm:inline">{step.cta}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
