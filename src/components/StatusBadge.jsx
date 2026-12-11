const VARIANTS = {
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-danger/30 bg-danger/10 text-danger",
  neutral: "border-border bg-muted text-muted-foreground",
  outline: "border-border bg-transparent text-foreground",
};

export default function StatusBadge({ variant = "neutral", children, className = "" }) {
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs leading-4 capitalize ${VARIANTS[variant] || VARIANTS.neutral} ${className}`}>
      {children}
    </span>
  );
}
