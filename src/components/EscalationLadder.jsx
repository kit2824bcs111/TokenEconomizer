import StatusBadge from "@/components/StatusBadge";

export default function EscalationLadder({ rows = [], muted = false }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.value) || 0));

  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <div key={row.stage}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <span className="text-sm text-foreground">
              <span className="num mr-2 text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
              {row.stage}
            </span>
            <span className="flex items-center gap-2">
              {muted && <StatusBadge variant="neutral">Example</StatusBadge>}
              <span className="num text-xs text-muted-foreground">
                {row.value == null ? "—" : Number(row.value).toLocaleString("en-US")}
              </span>
            </span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-sm bg-muted">
            <div
              className="h-full rounded-sm"
              style={{
                width: `${row.value == null ? 0 : Math.max(((Number(row.value) || 0) / max) * 100, 1.5)}%`,
                background: muted || i !== rows.length - 1 ? "hsl(var(--muted-foreground))" : "hsl(var(--danger))",
              }}
            />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{row.note}</p>
        </div>
      ))}
    </div>
  );
}