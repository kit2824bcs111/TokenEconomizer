import { Link } from "@tanstack/react-router";
import { compact, ms, usd } from "@/lib/format";
import StatusBadge from "@/components/StatusBadge";

const outcomeVariant = (outcome) => outcome === "pass" ? "success" : outcome === "fail" ? "danger" : "neutral";

export default function RunsTable({ runs }) {
  return (
    <>
      <div className="space-y-3 md:hidden">
        {runs.map((run) => (
          <article key={run.id} className="border-b border-border py-3 last:border-0">
            <div className="flex items-center justify-between gap-3">
              <Link
                to="/runs/$runId"
                params={{ runId: run.id }}
                className="num min-w-0 truncate text-sm underline-offset-4 hover:underline"
              >
                {run.task_id}
              </Link>
              <StatusBadge variant={outcomeVariant(run.outcome)}>{run.outcome || "pending"}</StatusBadge>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <StatusBadge variant={run.mode === "optimized" ? "outline" : "neutral"}>{run.mode}</StatusBadge>
              <span className="num">{compact((run.tokens_cached || 0) + (run.tokens_fresh || 0) + (run.tokens_output || 0))} tokens</span>
              <span className="num">{usd(run.cost_usd)}</span>
            </div>
          </article>
        ))}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-[13px]">
          <thead className="sticky top-0 z-10 bg-background">
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="py-2 pr-4 font-medium">Task</th>
              <th className="py-2 pr-4 font-medium">Mode</th>
              <th className="py-2 pr-4 text-right font-medium">Seed</th>
              <th className="py-2 pr-4 text-right font-medium">Tokens</th>
              <th className="py-2 pr-4 text-right font-medium">Cost</th>
              <th className="py-2 pr-4 text-right font-medium">Latency</th>
              <th className="py-2 pr-4 text-right font-medium">Turns</th>
              <th className="py-2 text-right font-medium">Result</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => (
              <tr key={run.id} className="border-b border-border last:border-0">
                <td className="py-3 pr-4">
                  <Link to="/runs/$runId" params={{ runId: run.id }} className="num text-[13px] underline-offset-4 hover:underline">
                    {run.task_id}
                  </Link>
                </td>
                <td className="py-3 pr-4">
                  <StatusBadge variant={run.mode === "optimized" ? "outline" : "neutral"}>{run.mode}</StatusBadge>
                </td>
                <td className="num py-3 pr-4 text-right text-muted-foreground">{run.seed ?? "—"}</td>
                <td className="num py-3 pr-4 text-right text-muted-foreground">
                  {compact((run.tokens_cached || 0) + (run.tokens_fresh || 0) + (run.tokens_output || 0))}
                </td>
                <td className="num py-3 pr-4 text-right">{usd(run.cost_usd)}</td>
                <td className="num py-3 pr-4 text-right text-muted-foreground">{ms(run.latency_ms)}</td>
                <td className="num py-3 pr-4 text-right text-muted-foreground">{run.turns ?? "—"}</td>
                <td className="py-3 text-right">
                  <StatusBadge variant={outcomeVariant(run.outcome)}>{run.outcome || "pending"}</StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
