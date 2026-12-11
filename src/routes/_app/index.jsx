import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import PageHeader from "@/components/PageHeader";
import SetupChecklist from "@/components/SetupChecklist";
import CostTrendChart from "@/components/CostTrendChart";
import EscalationLadder from "@/components/EscalationLadder";
import TokenBreakdown from "@/components/TokenBreakdown";
import RunsTable from "@/components/RunsTable";
import Panel from "@/components/Panel";
import StatusBadge from "@/components/StatusBadge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { SAMPLE_RUNS, SAMPLE_SKILLS, SAMPLE_TREND } from "@/lib/sample";
import { compact, pct, signed, usd } from "@/lib/format";

export const Route = createFileRoute("/_app/")({
  head: () => ({
    meta: [
      { title: "Overview · TokenEconomizer" },
      { name: "description", content: "Compare coding-agent spend against a vanilla baseline." },
    ],
  }),
  component: Overview,
});

const EMPTY_DATA = { runs: [], turns: [], skills: [], evaluations: [], reports: [], configured: false };
const EXAMPLE_BASELINE_TOKENS = 27600;
const EXAMPLE_OPTIMIZED_TOKENS = 20100;
const tokens = (run) => (run.tokens_cached || 0) + (run.tokens_fresh || 0) + (run.tokens_output || 0);
const sum = (list, read) => list.reduce((total, item) => total + (read(item) || 0), 0);

function buildTrend(baselineRuns, optimizedRuns) {
  let baseline = 0;
  let optimized = 0;
  return baselineRuns.map((run, i) => {
    baseline += run.cost_usd || 0;
    optimized += optimizedRuns[i]?.cost_usd || 0;
    return { step: String(i + 1), baseline: Number(baseline.toFixed(2)), optimized: Number(optimized.toFixed(2)) };
  });
}

function ExampleLabel() {
  return <StatusBadge variant="neutral" className="mr-2 align-middle">Example</StatusBadge>;
}

function Overview() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadError("");
    const supabase = getSupabaseBrowserClient();
    Promise.all([
      supabase.from("task_runs").select("*").order("created_at", { ascending: true }).limit(500),
      supabase.from("run_turns").select("*").order("index", { ascending: true }).limit(500),
      supabase.from("micro_skills").select("*").order("created_at", { ascending: false }).limit(20),
      supabase.from("evaluations").select("*").order("created_at", { ascending: false }).limit(5),
      supabase.from("exposure_reports").select("*").order("created_at", { ascending: false }).limit(5),
      supabase.from("proxy_configs").select("*").order("created_at", { ascending: false }).limit(1),
    ])
      .then(([runsResult, turnsResult, skillsResult, evalsResult, reportsResult, configResult]) => {
        if (!active) return;
        const failed = [runsResult, turnsResult, skillsResult, evalsResult, reportsResult, configResult]
          .find((result) => result.error);
        if (failed) throw failed.error;
        setData({
          runs: runsResult.data ?? [],
          turns: turnsResult.data ?? [],
          skills: skillsResult.data ?? [],
          evaluations: evalsResult.data ?? [],
          reports: reportsResult.data ?? [],
          configured: Boolean(configResult.data?.[0]),
        });
      })
      .catch((error) => active && setLoadError(error?.message || "Could not load dashboard data."));
    return () => {
      active = false;
    };
  }, [reloadVersion]);

  const loaded = data || EMPTY_DATA;
  const actualRuns = loaded.runs;
  const hasRuns = actualRuns.length > 0;
  const baselineRuns = actualRuns.filter((run) => run.mode === "baseline");
  const optimizedRuns = actualRuns.filter((run) => run.mode === "optimized");
  const hasComparison = baselineRuns.length > 0 && optimizedRuns.length > 0;
  const baselineCost = sum(baselineRuns, (run) => run.cost_usd);
  const optimizedCost = sum(optimizedRuns, (run) => run.cost_usd);
  const baselineTokens = sum(baselineRuns, tokens);
  const optimizedTokens = sum(optimizedRuns, tokens);
  const actualReduction = baselineCost ? ((baselineCost - optimizedCost) / baselineCost) * 100 : null;
  const actualTokenReduction = baselineTokens ? (1 - optimizedTokens / baselineTokens) * 100 : null;
  const completeEval = loaded.evaluations.find((item) => item.status === "complete") || loaded.evaluations[0];
  const redirects = loaded.turns.filter((turn) => turn.intervention === "redirect").length;
  const skillTurns = loaded.turns.filter((turn) => turn.intervention === "skill").length;
  const aborts = actualRuns.filter((run) => run.abort_reason).length;
  const sampleTrend = preview ? SAMPLE_TREND : [];
  const sampleEnd = sampleTrend[sampleTrend.length - 1] || { baseline: 0, optimized: 0 };
  const sampleSaved = sampleEnd.baseline - sampleEnd.optimized;
  const sampleReduction = sampleEnd.baseline ? (sampleSaved / sampleEnd.baseline) * 100 : 0;
  const sampleTokenReduction = (1 - EXAMPLE_OPTIMIZED_TOKENS / EXAMPLE_BASELINE_TOKENS) * 100;
  const useExampleData = preview;

  const trend = useExampleData ? sampleTrend : hasComparison ? buildTrend(baselineRuns, optimizedRuns) : [];
  const ladder = useExampleData
    ? [
        { stage: "Responses intercepted", value: 4182, note: "every turn" },
        { stage: "Masks applied", value: 412, note: "fixed per task" },
        { stage: "Loop triggers", value: 148, note: "rule-based" },
        { stage: "Redirects injected", value: 96, note: "one per run" },
        { stage: "Runs aborted", value: 23, note: "2.5× budget" },
      ]
    : hasRuns
      ? [
          { stage: "Responses intercepted", value: loaded.turns.length, note: "every turn" },
          { stage: "Masks applied", value: actualRuns.filter((run) => run.tool_mask?.length).length, note: "fixed per task" },
          { stage: "Loop triggers", value: redirects + skillTurns, note: "rule-based" },
          { stage: "Redirects injected", value: redirects, note: "one per run" },
          { stage: "Runs aborted", value: aborts, note: "2.5× budget" },
        ]
      : [
          { stage: "Responses intercepted", value: null, note: "every turn" },
          { stage: "Masks applied", value: null, note: "fixed per task" },
          { stage: "Loop triggers", value: null, note: "rule-based" },
          { stage: "Redirects injected", value: null, note: "one per run" },
          { stage: "Runs aborted", value: null, note: "2.5× budget" },
        ];

  const composition = useExampleData
    ? { baseline: { cached: 0, fresh: 25800, output: 1800 }, optimized: { cached: 3200, fresh: 15200, output: 1700 } }
    : {
        baseline: {
          cached: sum(baselineRuns, (run) => run.tokens_cached),
          fresh: sum(baselineRuns, (run) => run.tokens_fresh),
          output: sum(baselineRuns, (run) => run.tokens_output),
        },
        optimized: {
          cached: sum(optimizedRuns, (run) => run.tokens_cached),
          fresh: sum(optimizedRuns, (run) => run.tokens_fresh),
          output: sum(optimizedRuns, (run) => run.tokens_output),
        },
      };

  const skills = useExampleData
    ? SAMPLE_SKILLS
    : loaded.skills.slice(0, 4).map((skill) => ({
        name: skill.name,
        detector: skill.detector,
        activations: skill.activations || 0,
        winRate: skill.activations ? (skill.successes || 0) / skill.activations : 0,
        status: skill.status,
      }));
  const recentRuns = useExampleData ? SAMPLE_RUNS : hasRuns ? [...actualRuns].reverse().slice(0, 6) : [];
  const saved = useExampleData ? sampleSaved : hasRuns ? baselineCost - optimizedCost : null;
  const reduction = useExampleData ? sampleReduction : actualReduction;
  const tokenReduction = useExampleData
    ? sampleTokenReduction
    : actualTokenReduction;
  const passDelta = useExampleData ? -0.8 : completeEval?.pass_delta ?? null;
  const done = {
    configured: loaded.configured,
    hasReports: loaded.reports.length > 0,
    hasEvaluation: loaded.evaluations.some((item) => item.status === "complete"),
  };
  const isLoading = !data && !loadError;

  return (
    <div className="space-y-7" aria-busy={isLoading}>
      {preview && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-muted px-4 py-3 text-sm">
          <p><ExampleLabel />Example data. None of this is yours.</p>
          <Button variant="outline" size="sm" onClick={() => setPreview(false)}>Exit preview</Button>
        </div>
      )}

      <PageHeader
        title="Overview"
        description="Compare coding-agent spend with a vanilla baseline and check whether quality held."
        actions={
          !preview && (
            <Button variant="secondary" onClick={() => setPreview(true)}>
              Preview with example data
            </Button>
          )
        }
      />

      {loadError && (
        <Alert variant="destructive" className="flex flex-wrap items-center justify-between gap-3">
          <span>{loadError}</span>
          <Button variant="outline" size="sm" onClick={() => {
            setData(null);
            setReloadVersion((version) => version + 1);
          }}>
            Retry
          </Button>
        </Alert>
      )}

      <section className="space-y-4 border-b border-border pb-6" aria-label="Savings against baseline">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Saved vs vanilla</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {preview && <ExampleLabel />}
              <p className="num text-5xl font-medium tracking-tight">
                {!preview && (isLoading || loadError || !hasComparison) ? "—" : saved == null ? "—" : usd(saved)}
              </p>
              <p className={`num text-lg ${saved == null || (!preview && !hasComparison) ? "text-muted-foreground" : saved >= 0 ? "text-success" : "text-danger"}`}>
                {(!preview && (isLoading || loadError || !hasComparison)) || reduction == null ? "—" : `${pct(reduction)} vs vanilla`}
              </p>
            </div>
          </div>
        </div>
        {preview ? (
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <span><ExampleLabel />Vanilla spend <span className="num text-foreground">{usd(sampleEnd.baseline)}</span></span>
            <span><ExampleLabel />Optimized spend <span className="num text-foreground">{usd(sampleEnd.optimized)}</span></span>
          </div>
        ) : isLoading || loadError ? (
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <span>Vanilla spend <span className="num text-foreground">—</span></span>
            <span>Optimized spend <span className="num text-foreground">—</span></span>
          </div>
        ) : hasRuns ? (
          <div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <span>Vanilla spend <span className="num text-foreground">{baselineRuns.length ? usd(baselineCost) : "—"}</span></span>
              <span>Optimized spend <span className="num text-foreground">{optimizedRuns.length ? usd(optimizedCost) : "—"}</span></span>
            </div>
            {!hasComparison && <p className="mt-2 text-sm text-muted-foreground">Record both vanilla and optimized runs to compare savings.</p>}
          </div>
        ) : (
          <p className="max-w-2xl text-sm text-muted-foreground">
            No runs yet. Point an agent at the proxy and runs will appear here.{" "}
            <Link to="/proxy" className="text-foreground underline underline-offset-4">Configure the proxy</Link>
          </p>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Secondary measures">
        {[
          ["Token reduction", !preview && !hasComparison ? "—" : tokenReduction == null ? "—" : pct(tokenReduction), preview || hasComparison ? `${compact(preview ? EXAMPLE_BASELINE_TOKENS : baselineTokens)} to ${compact(preview ? EXAMPLE_OPTIMIZED_TOKENS : optimizedTokens)} tokens` : "Compare vanilla and optimized runs"],
          ["Pass@1 delta", preview ? `${signed(passDelta)} pt` : passDelta == null ? "—" : `${signed(passDelta)} pt`, preview ? "3 of 3 seeds" : isLoading || loadError ? "— of 3 seeds" : completeEval ? `${completeEval.seeds || 0} of 3 seeds` : "No evaluation"],
          ["Loop interventions", preview ? "148" : hasRuns ? String(redirects + skillTurns) : "—", preview ? "96 redirects, 23 aborted" : hasRuns ? `${redirects} redirects, ${aborts} aborted` : "Redirects and aborts"],
        ].map(([label, value, detail], index) => (
          <div key={label} className={`${index ? "sm:border-l sm:border-border sm:pl-4" : ""}`}>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 num text-xl">
              {preview && <ExampleLabel />}
              {!preview && (isLoading || loadError) ? "—" : value}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{preview && <ExampleLabel />}{detail}</p>
          </div>
        ))}
      </section>

      <Panel label="Cumulative spend" meta={preview ? "Example dataset" : isLoading ? "Loading" : loadError ? "Unavailable" : hasRuns ? `${actualRuns.length} runs` : "No runs"}>
        {preview && <p className="mb-2"><ExampleLabel /></p>}
        <CostTrendChart data={trend} muted={preview} />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel label="Failure-loop escalation" meta="Interventions">
          <EscalationLadder rows={ladder} muted={preview} />
        </Panel>
        <Panel label="Token composition" meta="By task set">
          {preview && <p className="mb-3"><ExampleLabel /></p>}
          {isLoading && !preview ? (
            <p className="num text-sm text-muted-foreground">—</p>
          ) : hasRuns || preview ? (
            <TokenBreakdown baseline={composition.baseline} optimized={composition.optimized} muted={preview} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {loadError ? "Token data could not be loaded." : "Token data will appear after baseline and optimized runs are recorded."}
            </p>
          )}
        </Panel>
      </div>

      <Panel label="Micro-skills" meta={preview ? "Example data" : isLoading ? "Loading" : loadError ? "Unavailable" : `${loaded.skills.length} skills`}>
        {skills.length ? (
          <div className="divide-y divide-border">
            {skills.map((skill) => (
              <div key={skill.name} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                {preview && <ExampleLabel />}
                <span className="text-sm font-medium">{skill.name}</span>
                <span className="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground sm:block">{skill.detector}</span>
                <span className="num text-sm text-muted-foreground">{skill.activations} activations</span>
                <span className={`num text-sm ${skill.winRate >= 0.5 ? "text-success" : "text-danger"}`}>
                  {Math.round(skill.winRate * 100)}% win
                </span>
                <StatusBadge variant={skill.status === "active" ? "success" : skill.status === "probation" ? "warning" : "neutral"}>
                  {skill.status}
                </StatusBadge>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isLoading ? "—" : loadError ? "Micro-skills could not be loaded." : "No micro-skills yet."}
          </p>
        )}
      </Panel>

      <Panel label="Recent runs" meta={preview ? "Example data" : isLoading ? "Loading" : loadError ? "Unavailable" : hasRuns ? "Newest first" : "No runs"}>
        {recentRuns.length && !preview ? (
          <RunsTable runs={recentRuns} />
        ) : preview ? (
          <div className="divide-y divide-border">
            {recentRuns.map((run) => (
              <div key={`${run.task}-${run.mode}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 text-sm">
                <ExampleLabel />
                <span className="num">{run.task}</span>
                <span className="capitalize text-muted-foreground">{run.mode}</span>
                <span className="num ml-auto text-muted-foreground">{compact(run.tokens)} tokens</span>
                <span className="num">{usd(run.cost)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isLoading ? "—" : loadError ? "Recent runs could not be loaded." : "No runs yet. Point an agent at the proxy and task results will be listed here."}
          </p>
        )}
      </Panel>

      {data && Object.values(done).filter(Boolean).length < 3 && (
        <SetupChecklist {...done} />
      )}
    </div>
  );
}
