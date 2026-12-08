import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import { createEvaluation, recomputeEvaluation } from "@/lib/server-fns";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import Field, { inputClass } from "@/components/Field";
import { pct, signed, usd } from "@/lib/format";

export const Route = createFileRoute("/_app/evaluations")({
  head: () => ({
    meta: [
      { title: "Evaluations · TokenEconomizer" },
      { name: "description", content: "Three-seed cost reduction against a vanilla ReAct baseline, gated on pass rate." },
    ],
  }),
  component: EvaluationsPage,
});

const EMPTY = { name: "", dataset: "SWE-bench Lite", tasks: 24 };

function EvaluationsPage() {
  const [evaluations, setEvaluations] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [loadError, setLoadError] = useState("");
  const create = useServerFn(createEvaluation);
  const recompute = useServerFn(recomputeEvaluation);

  const load = async () => {
    const { data, error } = await getSupabaseBrowserClient()
      .from("evaluations")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    setEvaluations(data ?? []);
  };

  useEffect(() => {
    load()
      .catch((error) => setLoadError(error?.message || "Could not load evaluations."))
      .finally(() => setLoading(false));
  }, []);

  const onCreate = async () => {
    if (!form.name.trim()) {
      toast.error("Give the evaluation a name.");
      return;
    }
    try {
      await create({ data: { name: form.name.trim(), dataset: form.dataset.trim() || "custom", tasks: Number(form.tasks) || 1 } });
      setForm(EMPTY);
      await load();
      toast.success("Evaluation created");
    } catch (error) {
      toast.error(error?.message || "Could not create the evaluation");
    }
  };

  const onRecompute = async (evaluation) => {
    setBusyId(evaluation.id);
    try {
      const response = await recompute({ data: { evalId: evaluation.id } });
      await load();
      toast.success(response.evaluation?.gate_pass ? "Gate met" : "Recalculated");
    } catch (error) {
      toast.error(error?.message || "Could not recalculate");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evaluations"
        title="Verify savings."
        description="Cost reduction counts only against a vanilla baseline, across three seeds, with a pass/fail signal on every run. The gate allows a 15–30% reduction with no more than a 2-point pass-rate drop."
      />

      <Panel label="New evaluation" meta="three seeds required">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Name">
            <input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Prune + guard v1" />
          </Field>
          <Field label="Dataset">
            <input className={inputClass} value={form.dataset} onChange={(e) => setForm({ ...form, dataset: e.target.value })} />
          </Field>
          <Field label="Tasks">
            <input type="number" min={1} className={inputClass} value={form.tasks} onChange={(e) => setForm({ ...form, tasks: e.target.value })} />
          </Field>
        </div>
        <div className="mt-3 flex justify-end">
          <button type="button" onClick={onCreate} className="rounded-lg bg-primary px-3.5 py-2 text-[12px] font-medium text-primary-foreground hover:opacity-90">
            Create evaluation
          </button>
        </div>
      </Panel>

      {loading && <p className="text-[12px] text-muted-foreground">Loading…</p>}

      {!loading && evaluations.length === 0 && (
        <div className="rounded-xl border border-dashed border-border/80 px-4 py-10 text-center">
          <p className={loadError ? "text-[12.5px] text-destructive" : "text-[12.5px] text-muted-foreground"}>
            {loadError || "No evaluations yet."}
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {evaluations.map((evaluation) => (
          <article key={evaluation.id} className="panel p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[13.5px] font-medium text-foreground">{evaluation.name}</h3>
                <p className="mt-0.5 font-mono text-[10px] text-muted-foreground/70">
                  {evaluation.dataset} · {evaluation.tasks} tasks
                </p>
              </div>
              <span
                className={`num rounded px-1.5 py-0.5 text-[9.5px] uppercase tracking-[0.1em] ${
                  evaluation.status === "complete" ? "bg-primary/10 text-primary" : "bg-[hsl(28_90%_62%)]/10 text-[hsl(28_90%_62%)]"
                }`}
              >
                {evaluation.status}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <p className="label-mono text-[9px]">Seeds</p>
                <div className="mt-1.5 flex items-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className={`h-1.5 w-4 rounded-full ${i < (evaluation.seeds || 0) ? "bg-primary" : "bg-muted"}`}
                    />
                  ))}
                  <span className="num ml-1 text-[10px] text-muted-foreground">{evaluation.seeds || 0}/3</span>
                </div>
              </div>
              <div>
                <p className="label-mono text-[9px]">Reduction</p>
                <p className={`num mt-1 text-[15px] ${(evaluation.reduction_pct || 0) >= 15 ? "text-primary" : "text-foreground/85"}`}>
                  {pct(evaluation.reduction_pct || 0)}
                </p>
              </div>
              <div>
                <p className="label-mono text-[9px]">Pass delta</p>
                <p className={`num mt-1 text-[15px] ${(evaluation.pass_delta || 0) >= -2 ? "text-primary" : "text-[hsl(5_78%_62%)]"}`}>
                  {signed(evaluation.pass_delta || 0)} pt
                </p>
              </div>
              <div>
                <p className="label-mono text-[9px]">Cost</p>
                <p className="num mt-1 text-[12px] text-foreground/85">
                  {usd(evaluation.optimized_cost || 0)}
                  <span className="text-[10px] text-muted-foreground"> / {usd(evaluation.baseline_cost || 0)}</span>
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/50 pt-3">
              <p className={`text-[11px] ${evaluation.gate_pass ? "text-primary" : "text-muted-foreground"}`}>
                {evaluation.gate_pass ? "gate met" : "gate not met"}
              </p>
              <button
                type="button"
                onClick={() => onRecompute(evaluation)}
                disabled={busyId === evaluation.id}
                className="rounded-md border border-border px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground hover:text-foreground disabled:opacity-50"
              >
                {busyId === evaluation.id ? "scoring…" : "recompute"}
              </button>
            </div>

            {evaluation.notes && <p className="mt-2 text-[10.5px] leading-relaxed text-muted-foreground/70">{evaluation.notes}</p>}
          </article>
        ))}
      </div>
    </div>
  );
}