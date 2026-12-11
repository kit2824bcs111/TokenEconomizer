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
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
        title="Evaluations"
        description="Cost reduction counts only against a vanilla baseline, across three seeds, with a pass/fail signal on every run. The gate allows a 15–30% reduction with no more than a 2-point pass-rate drop."
      />

      <Panel label="New evaluation" meta="Three seeds required" surface>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name">
            <Input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Prune + guard v1" />
          </Field>
          <Field label="Dataset">
            <Input className={inputClass} value={form.dataset} onChange={(e) => setForm({ ...form, dataset: e.target.value })} />
          </Field>
          <Field label="Tasks">
            <Input type="number" min={1} className={`${inputClass} num`} value={form.tasks} onChange={(e) => setForm({ ...form, tasks: e.target.value })} />
          </Field>
        </div>
        <div className="mt-3 flex justify-end">
          <Button type="button" onClick={onCreate}>Create evaluation</Button>
        </div>
      </Panel>

      {loading && <p className="text-sm text-muted-foreground">Loading evaluations…</p>}

      {!loading && evaluations.length === 0 && (
        <div className="rounded-surface border border-dashed border-border/80 px-4 py-10 text-center">
          <p className={loadError ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
            {loadError || "No evaluations yet."}
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {evaluations.map((evaluation) => (
          <article key={evaluation.id} className="panel p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">{evaluation.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {evaluation.dataset}, {evaluation.tasks} tasks
                </p>
              </div>
              <StatusBadge variant={evaluation.status === "complete" ? "success" : "warning"}>
                {evaluation.status}
              </StatusBadge>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-muted-foreground">Seeds</dt>
                <div className="mt-1.5 flex items-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className={`h-1.5 w-4 rounded-sm ${i < (evaluation.seeds || 0) ? "bg-success" : "bg-muted"}`}
                    />
                  ))}
                  <span className="num ml-1 text-xs text-muted-foreground">{evaluation.seeds || 0} of 3 seeds</span>
                </div>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Reduction</dt>
                <dd className={`num mt-1 text-base ${(evaluation.reduction_pct || 0) >= 15 ? "text-success" : "text-foreground"}`}>
                  {pct(evaluation.reduction_pct || 0)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Pass delta</dt>
                <dd className={`num mt-1 text-base ${(evaluation.pass_delta || 0) >= -2 ? "text-success" : "text-danger"}`}>
                  {signed(evaluation.pass_delta || 0)} pt
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Cost</dt>
                <dd className="num mt-1 text-sm text-foreground">
                  {usd(evaluation.optimized_cost || 0)}
                  <span className="text-xs text-muted-foreground"> / {usd(evaluation.baseline_cost || 0)}</span>
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
              <StatusBadge variant={evaluation.gate_pass ? "success" : "neutral"}>
                {evaluation.gate_pass ? "Gate met" : "Gate not met"}
              </StatusBadge>
              <Button
                type="button"
                onClick={() => onRecompute(evaluation)}
                disabled={busyId === evaluation.id}
                variant="outline"
                size="sm"
              >
                {busyId === evaluation.id ? "Scoring…" : "Recompute"}
              </Button>
            </div>

            {evaluation.notes && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{evaluation.notes}</p>}
          </article>
        ))}
      </div>
    </div>
  );
}