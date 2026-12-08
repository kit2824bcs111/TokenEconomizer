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
    <article className="panel p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-[13.5px] font-medium text-foreground">{report.name}</h3>
          <p className="mt-0.5 font-mono text-[10px] text-muted-foreground/70">{report.source}</p>
        </div>
        <p className="num text-[12px] text-primary">
          {usd(report.est_savings_usd)} <span className="text-[10px] text-muted-foreground">/ {usd(report.baseline_cost_usd)} baseline</span>
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
        {STATS.map(([label, read]) => (
          <div key={label}>
            <p className="label-mono text-[9px]">{label}</p>
            <p className="num mt-1 text-[13px] text-foreground/90">{read(report)}</p>
          </div>
        ))}
      </div>

      {report.top_tools?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border/50 pt-3">
          {report.top_tools.map((tool) => (
            <span key={tool.name} className="rounded border border-border/70 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              {tool.name} <span className="text-foreground/60">{tool.count}</span>
            </span>
          ))}
        </div>
      )}

      {report.notes && <p className="mt-3 text-[10.5px] leading-relaxed text-muted-foreground/70">{report.notes}</p>}
    </article>
  );
}