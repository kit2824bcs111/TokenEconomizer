export default function StatTile({ label, value, delta, tone = "neutral", hint }) {
  const toneClass =
    tone === "good" ? "text-success" : tone === "warn" ? "text-warning" : "text-muted-foreground";

  return (
    <dl className="py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="num mt-1 text-xl text-foreground">{value}</dd>
      <div className="mt-1 flex items-center gap-2">
        {delta && <span className={`num text-xs ${toneClass}`}>{delta}</span>}
        {hint && <span className="truncate text-xs text-muted-foreground">{hint}</span>}
      </div>
    </dl>
  );
}