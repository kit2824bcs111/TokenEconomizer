export default function StatTile({ label, value, delta, tone = "neutral", hint }) {
  const toneClass =
    tone === "good" ? "text-primary" : tone === "warn" ? "text-[hsl(28_90%_62%)]" : "text-muted-foreground";

  return (
    <div className="group relative overflow-hidden rounded-xl border border-border/80 bg-card/60 p-4 transition-colors duration-300 hover:border-border">
      <p className="label-mono">{label}</p>
      <p className="mt-3 font-display text-[30px] leading-none tracking-tight text-foreground">{value}</p>
      <div className="mt-3 flex items-center gap-2">
        {delta && <span className={`num text-[11px] ${toneClass}`}>{delta}</span>}
        {hint && <span className="truncate text-[11px] text-muted-foreground/70">{hint}</span>}
      </div>
      <span className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
    </div>
  );
}