export const SAMPLE_TREND = [
  { step: "0", baseline: 0, optimized: 0 },
  { step: "40", baseline: 4.9, optimized: 3.6 },
  { step: "80", baseline: 10.4, optimized: 7.3 },
  { step: "120", baseline: 16.2, optimized: 11.4 },
  { step: "160", baseline: 22.8, optimized: 15.9 },
  { step: "200", baseline: 29.1, optimized: 20.4 },
  { step: "240", baseline: 36.4, optimized: 25.6 },
  { step: "280", baseline: 43.0, optimized: 30.2 },
  { step: "320", baseline: 49.8, optimized: 35.1 },
  { step: "360", baseline: 56.9, optimized: 40.3 },
  { step: "400", baseline: 64.2, optimized: 45.8 },
  { step: "412", baseline: 66.4, optimized: 47.4 },
];

export const SAMPLE_RUNS = [
  { task: "django__django-11099", mode: "optimized", tokens: 18420, cost: 0.58, passed: true, interventions: 2 },
  { task: "django__django-11099", mode: "baseline", tokens: 26310, cost: 0.84, passed: true, interventions: 0 },
  { task: "sympy__sympy-20590", mode: "optimized", tokens: 21780, cost: 0.66, passed: true, interventions: 3 },
  { task: "matplotlib__matplotlib-25332", mode: "optimized", tokens: 30940, cost: 0.97, passed: false, interventions: 5 },
  { task: "astropy__astropy-14182", mode: "baseline", tokens: 41120, cost: 1.32, passed: true, interventions: 0 },
  { task: "scikit-learn__scikit-learn-10297", mode: "optimized", tokens: 14260, cost: 0.44, passed: true, interventions: 1 },
];

export const SAMPLE_SKILLS = [
  { name: "pytest-collection-first", detector: "ModuleNotFoundError on test import", activations: 34, winRate: 0.71, status: "active" },
  { name: "edit-single-hunk", detector: "3+ edits to one file, no test run", activations: 21, winRate: 0.62, status: "active" },
  { name: "read-before-rewrite", detector: "write_file without prior read_file", activations: 18, winRate: 0.33, status: "probation" },
  { name: "pin-dependency-version", detector: "resolution conflict signature", activations: 9, winRate: 0.22, status: "retired" },
];

export const SAMPLE_KPIS = [
  { label: "Cache-aware spend saved", value: "$19.00", delta: "28.6% vs vanilla", hint: "sample dataset", tone: "good" },
  { label: "Token reduction", value: "27.4%", delta: "target 15–30%", hint: "input + output", tone: "good" },
  { label: "Pass@1 delta", value: "−0.8 pt", delta: "within 2 pt budget", hint: "3 seeds", tone: "good" },
  { label: "Loops aborted", value: "23", delta: "96 redirects", hint: "2.5× budget guard", tone: "warn" },
];