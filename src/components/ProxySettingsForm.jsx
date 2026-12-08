import Field, { inputClass } from "./Field";
import Toggle from "./Toggle";

const NUMERIC = [
  { key: "tool_budget", label: "Tool budget", hint: "schemas kept per request" },
  { key: "turn_budget", label: "Turn budget", hint: "abort threshold = 2.5×" },
  { key: "skill_retire_activations", label: "Retire after", hint: "activations before scoring" },
  { key: "skill_min_win_rate", label: "Min win rate", hint: "0–1, below this a skill retires" },
];

const PRICES = [
  { key: "price_cached", label: "Cached input", hint: "$ / 1M tokens" },
  { key: "price_fresh", label: "Fresh input", hint: "$ / 1M tokens" },
  { key: "price_output", label: "Output", hint: "$ / 1M tokens" },
];

export default function ProxySettingsForm({ value, upstreamBaseUrl, onChange, onSave, saving }) {
  const set = (key) => (event) => {
    const raw = event.target.value;
    const numeric = event.target.type === "number";
    onChange(key, numeric ? Number(raw) : raw);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Upstream base URL" hint="Fixed by server configuration; it cannot be changed from the dashboard.">
          <input className={inputClass} value={upstreamBaseUrl || "Not configured"} readOnly />
        </Field>
        <Field label="Default model" hint="Used when the agent omits a model.">
          <input className={inputClass} value={value.model} onChange={set("model")} />
        </Field>
      </div>

      <div>
        <p className="label-mono mb-1">Interventions</p>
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {NUMERIC.map((field) => (
          <Field key={field.key} label={field.label} hint={field.hint}>
            <input
              type="number"
              step={field.key === "skill_min_win_rate" ? 0.05 : 1}
              className={inputClass}
              value={value[field.key]}
              onChange={set(field.key)}
            />
          </Field>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PRICES.map((field) => (
          <Field key={field.key} label={field.label} hint={field.hint}>
            <input type="number" step={0.1} className={inputClass} value={value[field.key]} onChange={set(field.key)} />
          </Field>
        ))}
        <Field label="Judge model" hint="Used only when a trigger fires.">
          <input className={inputClass} value={value.judge_model} onChange={set("judge_model")} />
        </Field>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-4">
        <p className="text-[11px] text-muted-foreground">Changes apply to the next proxied request.</p>
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="rounded-lg bg-primary px-3.5 py-2 text-[12px] font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save configuration"}
        </button>
      </div>
    </div>
  );
}