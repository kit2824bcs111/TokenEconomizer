export default function EscalationLadder({ rows }) {
  const max = Math.max(1, ...rows.map((row) => row.value));

  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <div key={row.stage}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <span className="text-[12px] text-foreground/85">
              <span className="num mr-2 text-[10px] text-muted-foreground/60">{String(i + 1).padStart(2, "0")}</span>
              {row.stage}
            </span>
            <span className="num text-[11px] text-muted-foreground">{Number(row.value || 0).toLocaleString("en-US")}</span>
          </div>
          <div className="h-[3px] w-full overflow-hidden rounded-full bg-muted/60">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.max((row.value / max) * 100, 1.5)}%`,
                background: i === rows.length - 1 ? "hsl(28 90% 62%)" : `hsl(74 88% 62% / ${1 - i * 0.15})`,
              }}
            />
          </div>
          <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground/50">{row.note}</p>
        </div>
      ))}
    </div>
  );
}