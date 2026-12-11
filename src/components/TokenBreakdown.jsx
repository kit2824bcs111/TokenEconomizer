import { compact } from "@/lib/format";
import StatusBadge from "@/components/StatusBadge";

const PARTS = [
  { key: "cached", label: "Cached input", color: "hsl(var(--info))" },
  { key: "fresh", label: "Fresh input", color: "hsl(var(--chart-1))" },
  { key: "output", label: "Output", color: "hsl(var(--foreground))" },
];

const total = (row) => (row.cached || 0) + (row.fresh || 0) + (row.output || 0);

export default function TokenBreakdown({ baseline, optimized, muted = false }) {
  return (
    <div className="space-y-4">
      {[
        ["baseline", baseline],
        ["optimized", optimized],
      ].map(([mode, row]) => {
        const sum = total(row);
        return (
          <div key={mode}>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-sm font-medium capitalize">{mode}</span>
              <span className="flex items-center gap-2">
                {muted && <StatusBadge variant="neutral">Example</StatusBadge>}
                <span className="num text-xs text-muted-foreground">{sum ? `${compact(sum)} tok` : "—"}</span>
              </span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-sm bg-muted">
              {PARTS.map((part) => (
                <div
                  key={part.key}
                  style={{
                    width: `${sum ? ((row[part.key] || 0) / sum) * 100 : 0}%`,
                    background: muted ? "hsl(var(--chart-1))" : part.color,
                  }}
                  className="h-full border-r border-background last:border-r-0"
                />
              ))}
            </div>
            <p className="num mt-1 flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
              {muted && <StatusBadge variant="neutral">Example</StatusBadge>}
              {sum
                ? PARTS.map((part) => `${part.key === "cached" ? "cached" : part.key} ${Math.round(((row[part.key] || 0) / sum) * 100)}%`).join(" · ")
                : "No token data"}
            </p>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border pt-3">
        {PARTS.map((part) => (
          <span key={part.key} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-sm" style={{ background: muted ? "hsl(var(--chart-1))" : part.color }} />
            {part.label}
          </span>
        ))}
      </div>
    </div>
  );
}