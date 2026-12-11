import { Switch } from "@/components/ui/switch";

export default function Toggle({ checked, onChange, label, hint }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/40 py-2.5 last:border-0">
      <div className="min-w-0">
        <p className="text-sm text-foreground">{label}</p>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      </div>
      <Switch className="mt-0.5 h-7 w-12" checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
}