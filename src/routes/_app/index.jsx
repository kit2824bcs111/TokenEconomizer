import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import PageHeader from "@/components/PageHeader";
import StatTile from "@/components/StatTile";
import SetupChecklist from "@/components/SetupChecklist";
import CostTrendChart from "@/components/CostTrendChart";
import EscalationLadder from "@/components/EscalationLadder";
import TokenBreakdown from "@/components/TokenBreakdown";
import RunsTable from "@/components/RunsTable";
import Panel from "@/components/Panel";
import { SAMPLE_KPIS, SAMPLE_RUNS, SAMPLE_SKILLS, SAMPLE_TREND } from "@/lib/sample";
import { compact, pct, signed, usd } from "@/lib/format";

export const Route = createFileRoute("/_app/")({
  head: () => ({
    meta: [
      { title: "Overview · TokenEconomizer" },
      { name: "description", content: "Cache-aware token spend, loop interventions and pass-rate drift for your coding agent." },
    ],
  }),
  component: Overview,
});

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

function Overview() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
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
  }, []);

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Overview" title="Inspect runs. Verify savings." />
        <p role={loadError ? "alert" : undefined} className={loadError ? "text-[12px] text-destructive" : "text-[12px] text-muted-foreground"}>
          {loadError || "Loading telemetry…"}
        </p>
      </div>
    );
  }

  const baselineRuns = data.runs.filter((run) => run.mode === "baseline");
  const optimizedRuns = data.runs.filter((run) => run.mode === "optimized");
  const hasRuns = data.runs.length > 0;

  const baselineCost = sum(baselineRuns, (run) => run.cost_usd);
  const optimizedCost = sum(optimizedRuns, (run) => run.cost_usd);
  const baselineTokens = sum(baselineRuns, tokens);
  const optimizedTokens = sum(optimizedRuns, tokens);
  const reduction = baselineCost ? ((baselineCost - optimizedCost) / baselineCost) * 100 : 0;
  const tokenReduction = baselineTokens ? (1 - optimizedTokens / baselineTokens) * 100 : 0;

  const completeEval = data.evaluations.find((item) => item.status === "complete") || data.evaluations[0];
  const passDelta = completeEval?.pass_delta ?? 0;
  const redirects = data.turns.filter((turn) => turn.intervention === "redirect").length;
  const skillTurns = data.turns.filter((turn) => turn.intervention === "skill").length;
  const aborts = data.runs.filter((run) => run.abort_reason).length;

  const kpis = hasRuns
    ? [
        { label: "Cache-aware spend saved", value: usd(baselineCost - optimizedCost), delta: `${pct(reduction)} vs vanilla`, hint: `${data.runs.length} runs`, tone: "good" },
        { label: "Token reduction", value: pct(tokenReduction), delta: "target 15–30%", hint: `${compact(baselineTokens)} → ${compact(optimizedTokens)}`, tone: tokenReduction >= 15 ? "good" : "warn" },
        { label: "Pass@1 delta", value: `${signed(passDelta)} pt`, delta: passDelta >= -2 ? "within budget" : "over budget", hint: `${completeEval?.seeds || 0}/3 seeds`, tone: passDelta >= -2 ? "good" : "warn" },
        { label: "Loop interventions", value: String(redirects + skillTurns), delta: `${redirects} redirects`, hint: `${aborts} aborted`, tone: "warn" },
      ]
    : SAMPLE_KPIS;

  const trend = hasRuns ? buildTrend(baselineRuns, optimizedRuns) : SAMPLE_TREND;

  const ladder = hasRuns
    ? [
        { stage: "Responses intercepted", value: data.turns.length, note: "every turn" },
        { stage: "Masks applied", value: data.runs.filter((run) => run.tool_mask?.length).length, note: "fixed per task" },
        { stage: "Loop triggers", value: redirects + skillTurns, note: "rule-based" },
        { stage: "Redirects injected", value: redirects, note: "one per run" },
        { stage: "Runs aborted", value: aborts, note: "2.5× budget" },
      ]
    : [
        { stage: "Responses intercepted", value: 4182, note: "every turn" },
        { stage: "Masks applied", value: 412, note: "fixed per task" },
        { stage: "Loop triggers", value: 148, note: "rule-based" },
        { stage: "Redirects injected", value: 96, note: "one per run" },
        { stage: "Runs aborted", value: 23, note: "2.5× budget" },
      ];

  const composition = hasRuns
    ? {
        baseline: { cached: sum(baselineRuns, (run) => run.tokens_cached), fresh: sum(baselineRuns, (run) => run.tokens_fresh), output: sum(baselineRuns, (run) => run.tokens_output) },
        optimized: { cached: sum(optimizedRuns, (run) => run.tokens_cached), fresh: sum(optimizedRuns, (run) => run.tokens_fresh), output: sum(optimizedRuns, (run) => run.tokens_output) },
      }
    : { baseline: { cached: 0, fresh: 25800, output: 1800 }, optimized: { cached: 3200, fresh: 15200, output: 1700 } };

  const skills = data.skills.length
    ? data.skills.slice(0, 4).map((skill) => ({
        name: skill.name,
        detector: skill.detector,
        activations: skill.activations || 0,
        winRate: skill.activations ? (skill.successes || 0) / skill.activations : 0,
        status: skill.status,
      }))
    : SAMPLE_SKILLS;

  const recentRuns = hasRuns ? [...data.runs].reverse().slice(0, 6) : SAMPLE_RUNS;
  const doneCount = [data.configured, data.reports.length > 0, data.evaluations.some((item) => item.status === "complete")].filter(Boolean).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={hasRuns ? "Overview · live telemetry" : "Overview · sample data"}
        title="Inspect runs. Verify savings."
        description="A proxy in front of the model API. Prunes unused tool schemas, breaks failure loops, injects micro-skills, and bills every turn at cache-aware prices."
        actions={
          <>
            <Link to="/logs" className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-[12px] text-foreground transition-colors hover:bg-accent">
              Analyze logs
            </Link>
            <Link to="/evaluations" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-[12px] font-medium text-primary-foreground transition-opacity hover:opacity-90">
              Run 3-seed eval <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
            </Link>
          </>
        }
      />

      <SetupChecklist doneCount={doneCount} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <StatTile key={kpi.label} {...kpi} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2" label="Cumulative cache-aware spend" meta={`${data.runs.length || 412} runs`}>
          <CostTrendChart data={trend} />
          <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-border/50 pt-3">
            <span className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
              <span className="h-[2px] w-4 rounded-full bg-primary" /> Optimized
            </span>
            <span className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
              <span className="h-[2px] w-4 rounded-full bg-[hsl(210_16%_62%)]" /> Vanilla ReAct
            </span>
            <span className="num ml-auto text-[10px] text-primary">{signed(-reduction)}% total</span>
          </div>
        </Panel>

        <Panel label="Failure-loop escalation" meta="ladder">
          <EscalationLadder rows={ladder} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel label="Token composition" meta="per task set">
          <TokenBreakdown baseline={composition.baseline} optimized={composition.optimized} />
        </Panel>

        <Panel className="lg:col-span-2" label="Micro-skills" meta="retirement rule">
          <div className="space-y-2">
            {skills.map((skill) => (
              <div key={skill.name} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border/50 px-3 py-2">
                <span className="font-mono text-[11.5px] text-foreground/90">{skill.name}</span>
                <span className="hidden flex-1 truncate text-[11px] text-muted-foreground sm:block">{skill.detector}</span>
                <span className="num text-[10.5px] text-muted-foreground">{skill.activations}×</span>
                <span className={`num text-[10.5px] ${skill.winRate >= 0.5 ? "text-primary" : "text-[hsl(5_78%_62%)]"}`}>
                  {Math.round(skill.winRate * 100)}% win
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
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel label="Recent runs" meta={hasRuns ? "newest first" : "sample data"}>
        {hasRuns ? (
          <RunsTable runs={recentRuns} />
        ) : (
          <div className="space-y-1">
            {recentRuns.map((run) => (
              <div key={`${run.task}-${run.mode}`} className="flex items-center gap-3 border-b border-border/40 py-2 text-[11.5px] last:border-0">
                <span className="font-mono text-foreground/90">{run.task}</span>
                <span className="num text-[10px] text-muted-foreground">{run.mode}</span>
                <span className="num ml-auto text-muted-foreground">{compact(run.tokens)} tok</span>
                <span className="num text-foreground/85">{usd(run.cost)}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}