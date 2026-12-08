import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import Field, { inputClass } from "@/components/Field";

export const Route = createFileRoute("/_app/skills")({
  head: () => ({
    meta: [
      { title: "Micro-skills · TokenEconomizer" },
      { name: "description", content: "Detectors and instructions injected on repeated failure, with a retirement rule." },
    ],
  }),
  component: SkillsPage,
});

const EMPTY = { name: "", detector: "", instruction: "" };

function SkillsPage() {
  const [skills, setSkills] = useState([]);
  const [rule, setRule] = useState({ activations: 12, winRate: 0.5 });
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const load = async () => {
    const { data, error } = await getSupabaseBrowserClient()
      .from("micro_skills")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    setSkills(data ?? []);
  };

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    Promise.all([
      load(),
      supabase.from("proxy_configs").select("*").order("created_at", { ascending: false }).limit(1),
    ])
      .then(([, configResult]) => {
        if (configResult.error) throw configResult.error;
        const config = configResult.data?.[0];
        if (config) {
          setRule({
            activations: config.skill_retire_activations ?? 12,
            winRate: config.skill_min_win_rate ?? 0.5,
          });
        }
      })
      .catch((error) => setLoadError(error?.message || "Could not load skills."))
      .finally(() => setLoading(false));
  }, []);

  const add = async () => {
    if (!form.name.trim() || !form.detector.trim() || !form.instruction.trim()) {
      toast.error("Name, detector and instruction are all required.");
      return;
    }
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Please sign in again before adding a skill.");
      const { error } = await supabase.from("micro_skills").insert({
        ...form,
        user_id: user.id,
        activations: 0,
        successes: 0,
        billed_tokens: 0,
        status: "probation",
      });
      if (error) throw error;
      setForm(EMPTY);
      await load();
      toast.success("Skill added on probation");
    } catch (error) {
      toast.error(error?.message || "Could not add the skill");
    }
  };

  const setStatus = async (skill, status, reason) => {
    try {
      const { data, error } = await getSupabaseBrowserClient()
        .from("micro_skills")
        .update({ status, retire_reason: reason || "" })
        .eq("id", skill.id)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Skill not found.");
      await load();
    } catch (error) {
      toast.error(error?.message || "Could not update the skill");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Micro-skills"
        title="Last intervention, first to go."
        description="A skill is billed on every turn it is injected. Each one is scored on activations and wins, and retired once it stops paying for itself."
      />

      <Panel label="Retirement rule" meta={`${rule.activations} activations · ${Math.round(rule.winRate * 100)}% floor`}>
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          A skill is retired when it reaches {rule.activations} activations with a win rate under{" "}
          {Math.round(rule.winRate * 100)}%. Until then it stays on probation and is never counted as a saving.
        </p>
      </Panel>

      <Panel label="New skill" meta="starts on probation">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name">
            <input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="pytest-collection-first" />
          </Field>
          <Field label="Detector" hint="Matched against the last tool error.">
            <input className={inputClass} value={form.detector} onChange={(e) => setForm({ ...form, detector: e.target.value })} placeholder="ModuleNotFoundError on test import" />
          </Field>
        </div>
        <div className="mt-3">
          <Field label="Instruction injected">
            <textarea
              className={`${inputClass} h-20 resize-y leading-relaxed`}
              value={form.instruction}
              onChange={(e) => setForm({ ...form, instruction: e.target.value })}
              placeholder="Run the test file directly before importing it; the package path is shadowed by the local directory."
            />
          </Field>
        </div>
        <div className="mt-3 flex justify-end">
          <button type="button" onClick={add} className="rounded-lg bg-primary px-3.5 py-2 text-[12px] font-medium text-primary-foreground hover:opacity-90">
            Add skill
          </button>
        </div>
      </Panel>

      <Panel label="Library" meta={loading ? "loading" : `${skills.length} skills`}>
        {loadError && <p role="alert" className="mb-3 text-[12px] text-destructive">{loadError}</p>}
        {skills.length === 0 && !loading ? (
          <p className="py-6 text-center text-[12px] text-muted-foreground">No skills yet.</p>
        ) : (
          <div className="space-y-2">
            {skills.map((skill) => {
              const winRate = skill.activations ? (skill.successes || 0) / skill.activations : 0;
              const failing = skill.activations >= rule.activations && winRate < rule.winRate;
              return (
                <div key={skill.id} className="rounded-lg border border-border/60 px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="font-mono text-[11.5px] text-foreground/90">{skill.name}</span>
                    <span className="num text-[10px] text-muted-foreground">{skill.activations || 0}×</span>
                    <span className={`num text-[10px] ${winRate >= rule.winRate ? "text-primary" : "text-[hsl(5_78%_62%)]"}`}>
                      {Math.round(winRate * 100)}% win
                    </span>
                    <span
                      className={`num rounded px-1.5 py-0.5 text-[9.5px] uppercase tracking-[0.1em] ${
                        skill.status === "active"
                          ? "bg-primary/10 text-primary"
                          : skill.status === "probation"
                            ? "bg-[hsl(28_90%_62%)]/10 text-[hsl(28_90%_62%)]"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {skill.status}
                    </span>
                    <div className="ml-auto flex gap-1.5">
                      {skill.status !== "active" && (
                        <button
                          type="button"
                          onClick={() => setStatus(skill, "active")}
                          className="rounded border border-border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground hover:text-primary"
                        >
                          activate
                        </button>
                      )}
                      {skill.status !== "retired" && (
                        <button
                          type="button"
                          onClick={() => setStatus(skill, "retired", failing ? "below retirement floor" : "retired manually")}
                          className="rounded border border-border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground hover:text-[hsl(5_78%_62%)]"
                        >
                          retire
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">{skill.detector}</p>
                  {failing && (
                    <p className="mt-1 font-mono text-[10px] text-[hsl(28_90%_62%)]">
                      below floor: {skill.activations} activations at {Math.round(winRate * 100)}%
                    </p>
                  )}
                  {skill.retire_reason && (
                    <p className="mt-1 font-mono text-[10px] text-muted-foreground/60">retired · {skill.retire_reason}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}