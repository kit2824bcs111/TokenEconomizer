export default function Panel({ label, meta, children, className = "", surface = false }) {
  return (
    <section className={`${surface ? "panel p-4 sm:p-5" : "border-t border-border pt-5"} ${className}`}>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">{label}</h2>
        {meta && <p className="text-[13px] text-muted-foreground">{meta}</p>}
      </div>
      {children}
    </section>
  );
}