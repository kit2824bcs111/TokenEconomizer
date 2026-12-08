import { Link } from "@tanstack/react-router";
import { compact, ms, usd } from "@/lib/format";

export default function RunsTable({ runs }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead>
          <tr className="border-b border-border/70">
            {["Task", "Mode", "Seed", "Tokens", "Cost", "Latency", "Turns", "Result"].map((heading) => (
              <th key={heading} className="label-mono py-2 pr-4 font-normal last:pr-0">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.id} className="border-b border-border/40 transition-colors last:border-0 hover:bg-accent/30">
              <td className="py-2.5 pr-4">
                <Link
                  to="/runs/$runId"
                  params={{ runId: run.id }}
                  className="font-mono text-[11.5px] text-foreground/90 hover:text-primary"
                >
                  {run.task_id}
                </Link>
              </td>
              <td className="py-2.5 pr-4">
                <span
                  className={`num rounded px-1.5 py-0.5 text-[10px] ${
                    run.mode === "optimized" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {run.mode}
                </span>
              </td>
              <td className="num py-2.5 pr-4 text-[11px] text-muted-foreground">{run.seed ?? "—"}</td>
              <td className="num py-2.5 pr-4 text-[11.5px] text-muted-foreground">
                {compact((run.tokens_cached || 0) + (run.tokens_fresh || 0) + (run.tokens_output || 0))}
              </td>
              <td className="num py-2.5 pr-4 text-[11.5px] text-foreground/85">{usd(run.cost_usd)}</td>
              <td className="num py-2.5 pr-4 text-[11px] text-muted-foreground">{ms(run.latency_ms)}</td>
              <td className="num py-2.5 pr-4 text-[11px] text-muted-foreground">{run.turns ?? "—"}</td>
              <td className="py-2.5">
                <span
                  className={`num text-[10.5px] ${
                    run.outcome === "pass"
                      ? "text-primary"
                      : run.outcome === "fail"
                        ? "text-[hsl(5_78%_62%)]"
                        : "text-muted-foreground/70"
                  }`}
                >
                  {run.outcome || "pending"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}