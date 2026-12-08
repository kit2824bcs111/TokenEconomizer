export default function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <header className="flex flex-col gap-5 border-b border-border/60 pb-6 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <p className="label-mono mb-2.5">{eyebrow}</p>}
        <h1 className="font-display text-[34px] leading-[1.05] tracking-tight text-foreground sm:text-[42px]">
          {title}
        </h1>
        {description && (
          <p className="mt-2.5 max-w-2xl text-[13.5px] leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}