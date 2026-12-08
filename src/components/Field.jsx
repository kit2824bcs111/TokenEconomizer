export const inputClass =
  "w-full rounded-lg border border-input bg-black/30 px-2.5 py-1.5 font-mono text-[12px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/40 focus:border-primary/60";

export default function Field({ label, hint, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="label-mono mb-1.5 block">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[10.5px] leading-relaxed text-muted-foreground/70">{hint}</span>}
    </label>
  );
}