import { compact } from "@/lib/format";

const PARTS = [
  { key: "cached", label: "Cached input", color: "hsl(190 70% 56%)" },
  { key: "fresh", label: "Fresh input", color: "hsl(74 88% 62%)" },
  { key: "output", label: "Output", color: "hsl(210 16% 62%)" },
];

const total = (row) => (row.cached || 0) + (row.fresh || 0) + (row.output || 0);

export default function TokenBreakdown({ baseline, optimized }) {
  return (
    <div className="space-y-4">
      {[
        ["baseline", baseline],
        ["optimized", optimized],
      ].map(([mode, row]) => {
        const sum = total(row) || 1;
        return (
          <div key={mode}>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="label-mono">{mode}</span>
              <span className="num text-[10px] text-muted-foreground">{compact(sum)} tok</span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted/50">
              {PARTS.map((part) => (
                <div
                  key={part.key}
                  style={{
                    width: `${((row[part.key] || 0) / sum) * 100}%`,
                    background: part.color,
                    opacity: mode === "baseline" ? 0.55 : 1,
                  }}
                  className="h-full transition-all duration-700"
                />
              ))}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
        {PARTS.map((part) => (
          <span key={part.key} className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: part.color }} />
            {part.label}
          </span>
        ))}
      </div>
    </div>
  );
}