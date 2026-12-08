import { Link } from "@tanstack/react-router";

const STEPS = [
  {
    n: "01",
    title: "Point the agent at the proxy",
    body: "Swap the base URL. Pruning and loop guards apply on the first turn.",
    cta: "Configure proxy",
    to: "/proxy",
  },
  {
    n: "02",
    title: "Estimate exposure from old logs",
    body: "Upload traces. Count prunable schemas and loop burn before live traffic.",
    cta: "Analyze logs",
    to: "/logs",
  },
  {
    n: "03",
    title: "Run three seeds against vanilla",
    body: "No baseline, no claim. Every run needs a pass or fail signal.",
    cta: "Start evaluation",
    to: "/evaluations",
  },
];

export default function SetupChecklist({ doneCount = 0 }) {
  return (
    <section className="rounded-xl border border-border/80 bg-card/40 p-1">
      <div className="flex items-center justify-between px-4 pb-3 pt-4">
        <p className="label-mono">Getting started · new concept</p>
        <p className="num text-[10px] text-muted-foreground">{doneCount}/3 complete</p>
      </div>
      <div className="grid gap-1 md:grid-cols-3">
        {STEPS.map((s) => (
          <Link
            key={s.n}
            to={s.to}
            className="group rounded-lg border border-transparent px-4 py-3 transition-colors duration-200 hover:border-border hover:bg-accent/40"
          >
            <div className="flex items-center gap-2">
              <span className="num text-[10px] text-primary/80">{s.n}</span>
              <span className="text-[13px] font-medium text-foreground">{s.title}</span>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">{s.body}</p>
            <span className="mt-2.5 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70 group-hover:text-primary">
              {s.cta} <span aria-hidden>→</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}