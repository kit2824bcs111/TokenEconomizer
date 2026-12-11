import { compact, pct, usd } from "@/lib/format";

const STATS = [
  ["Tasks", (r) => r.tasks_parsed],
  ["Turns", (r) => compact(r.turns_parsed)],
  ["Loops", (r) => r.loops_detected],
  ["Prunable tok", (r) => compact(r.prunable_tokens)],
  ["Loop burn tok", (r) => compact(r.loop_burn_tokens)],
  ["Est. saving", (r) => pct(r.est_savings_pct)],
];

export default function ExposureReportCard({ report }) {
  return (
    <article className="border-t border-border pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-foreground">{report.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{report.source}</p>
        </div>
        <p className="num text-sm text-foreground">
          Estimated {usd(report.est_savings_usd)} <span className="text-xs text-muted-foreground">of {usd(report.baseline_cost_usd)} baseline</span>
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 sm:grid-cols-3 lg:grid-cols-6">
        {STATS.map(([label, read]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="num mt-1 text-sm text-foreground">{read(report)}</dd>
          </div>
        ))}
      </dl>

      {report.top_tools?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border pt-3">
          {report.top_tools.map((tool) => (
            <span key={tool.name} className="rounded-md border border-border px-2 py-1 font-mono text-xs text-muted-foreground">
              {tool.name} <span className="text-foreground">{tool.count}</span>
            </span>
          ))}
        </div>
      )}

      {report.notes && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{report.notes}</p>}
    </article>
  );
}