import Field, { inputClass } from "./Field";
import Toggle from "./Toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const NUMERIC = [
  { key: "tool_budget", label: "Tool budget", unit: "schemas" },
  { key: "turn_budget", label: "Turn budget", unit: "turns" },
  { key: "skill_retire_activations", label: "Retire after", unit: "activations" },
  { key: "skill_min_win_rate", label: "Minimum win rate", unit: "0 to 1" },
];

const PRICES = [
  { key: "price_cached", label: "Cached input" },
  { key: "price_fresh", label: "Fresh input" },
  { key: "price_output", label: "Output" },
];

export default function ProxySettingsForm({ value, upstreamBaseUrl, onChange, onSave, saving }) {
  const set = (key) => (event) => {
    const raw = event.target.value;
    const numeric = event.target.type === "number";
    onChange(key, numeric ? Number(raw) : raw);
  };

  return (
    <div className="space-y-5">
      <section>
        <h3 className="mb-3 text-base font-semibold">Models</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Upstream base URL" hint="Fixed by server configuration; it cannot be changed from the dashboard.">
          <Input className={`${inputClass} num`} value={upstreamBaseUrl || "Not configured"} readOnly />
        </Field>
        <Field label="Default model" hint="Used when the agent omits a model.">
          <Input className={`${inputClass} num`} value={value.model} onChange={set("model")} />
        </Field>
        <Field label="Judge model" hint="Used only when a trigger fires.">
          <Input className={`${inputClass} num`} value={value.judge_model} onChange={set("judge_model")} />
        </Field>
      </div>
      </section>

      <section>
        <h3 className="mb-3 text-base font-semibold">Budgets and skill retirement</h3>
        <div className="mb-4">
          <Toggle
            label="Tool pruning"
            hint="Withhold unused schemas. Mask is fixed for the whole task to keep the prompt cache warm."
            checked={value.pruning_enabled}
            onChange={(v) => onChange("pruning_enabled", v)}
          />
          <Toggle
            label="Tool-discovery meta-tool"
            hint="Adds tool_search so the agent can pull a pruned tool back instead of stalling."
            checked={value.meta_tool_enabled}
            onChange={(v) => onChange("meta_tool_enabled", v)}
          />
          <Toggle
            label="Failure-loop guard"
            hint="Rule trigger every response, judge only on trigger, one redirect, abort at the ceiling."
            checked={value.loop_guard_enabled}
            onChange={(v) => onChange("loop_guard_enabled", v)}
          />
          <Toggle
            label="Judge on trigger"
            hint="Second opinion before a redirect is spent."
            checked={value.judge_enabled}
            onChange={(v) => onChange("judge_enabled", v)}
          />
          <Toggle
            label="Micro-skill injection"
            hint="Last intervention. Skills that lose get retired instead of billed every turn."
            checked={value.skills_enabled}
            onChange={(v) => onChange("skills_enabled", v)}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {NUMERIC.map((field) => (
            <Field key={field.key} label={field.label}>
              <div className="relative">
                <Input
                  type="number"
                  step={field.key === "skill_min_win_rate" ? 0.05 : 1}
                  className={`${inputClass} num pr-28`}
                  value={value[field.key]}
                  onChange={set(field.key)}
                />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{field.unit}</span>
              </div>
            </Field>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-base font-semibold">Prices per 1M tokens</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {PRICES.map((field) => (
            <Field key={field.key} label={field.label}>
              <div className="relative">
                <Input type="number" step={0.1} className={`${inputClass} num pr-28`} value={value[field.key]} onChange={set(field.key)} />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">$ / 1M</span>
              </div>
            </Field>
          ))}
        </div>
      </section>

      <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-sm text-muted-foreground">Changes apply to the next proxied request.</p>
        <Button
          type="button"
          onClick={onSave}
          disabled={saving}
        >
          {saving ? "Saving…" : "Save configuration"}
        </Button>
      </div>
    </div>
  );
}