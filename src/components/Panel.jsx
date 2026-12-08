export default function Panel({ label, meta, children, className = "" }) {
  return (
    <section className={`panel p-4 sm:p-5 ${className}`}>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <p className="label-mono">{label}</p>
        {meta && <p className="num text-[10px] text-muted-foreground/70">{meta}</p>}
      </div>
      {children}
    </section>
  );
}