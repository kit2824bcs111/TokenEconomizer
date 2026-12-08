export default function Toggle({ checked, onChange, label, hint }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/40 py-2.5 last:border-0">
      <div className="min-w-0">
        <p className="text-[12.5px] text-foreground/90">{label}</p>
        {hint && <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full border transition-colors duration-200 ${
          checked ? "border-primary/50 bg-primary/25" : "border-border bg-muted"
        }`}
      >
        <span
          className={`absolute top-[2px] h-3.5 w-3.5 rounded-full transition-all duration-200 ${
            checked ? "left-[18px] bg-primary" : "left-[2px] bg-muted-foreground"
          }`}
        />
      </button>
    </div>
  );
}