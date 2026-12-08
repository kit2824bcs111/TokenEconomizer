create table public.proxy_configs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  model text not null default 'gemini-3.8-flash',
  pruning_enabled boolean not null default true,
  tool_budget integer not null default 8 check (tool_budget between 1 and 64),
  meta_tool_enabled boolean not null default true,
  loop_guard_enabled boolean not null default true,
  turn_budget integer not null default 25 check (turn_budget between 1 and 500),
  judge_enabled boolean not null default true,
  judge_model text not null default 'gemini-3.8-flash',
  skills_enabled boolean not null default true,
  skill_retire_activations integer not null default 12 check (skill_retire_activations between 1 and 500),
  skill_min_win_rate double precision not null default 0.5 check (skill_min_win_rate between 0 and 1),
  price_cached double precision not null default 0 check (price_cached >= 0),
  price_fresh double precision not null default 0 check (price_fresh >= 0),
  price_output double precision not null default 0 check (price_output >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);

create table public.evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  dataset text not null,
  seeds integer not null default 0,
  tasks integer not null default 0,
  status text not null default 'collecting' check (status in ('collecting', 'complete')),
  baseline_cost double precision not null default 0,
  optimized_cost double precision not null default 0,
  reduction_pct double precision not null default 0,
  baseline_pass double precision not null default 0,
  optimized_pass double precision not null default 0,
  pass_delta double precision not null default 0,
  gate_pass boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.task_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id text not null,
  task_name text,
  dataset text,
  mode text not null check (mode in ('baseline', 'optimized')),
  seed double precision,
  tokens_cached double precision,
  tokens_fresh double precision,
  tokens_output double precision,
  cost_usd double precision,
  latency_ms double precision,
  turns double precision,
  outcome text check (outcome in ('pending', 'pass', 'fail')),
  interventions double precision,
  tool_mask text[],
  abort_reason text,
  eval_id uuid,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (eval_id, user_id)
    references public.evaluations (id, user_id) on delete set null (eval_id)
);

create table public.run_turns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  run_id uuid not null,
  "index" integer not null,
  tool_name text,
  ok boolean,
  error_signature text,
  tokens_in double precision,
  tokens_out double precision,
  cost_usd double precision,
  intervention text check (intervention in ('none', 'prune', 'redirect', 'skill', 'abort')),
  note text,
  created_at timestamptz not null default now(),
  foreign key (run_id, user_id)
    references public.task_runs (id, user_id) on delete cascade
);

create table public.micro_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  detector text not null,
  instruction text not null,
  activations integer not null default 0,
  successes integer not null default 0,
  billed_tokens double precision not null default 0,
  status text not null default 'probation' check (status in ('probation', 'active', 'retired')),
  retire_reason text,
  created_at timestamptz not null default now()
);

create table public.exposure_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  source text,
  tasks_parsed integer,
  turns_parsed integer,
  loops_detected integer,
  churn_events integer,
  prunable_tokens double precision,
  loop_burn_tokens double precision,
  baseline_tokens double precision,
  baseline_cost_usd double precision,
  est_savings_pct double precision,
  est_savings_usd double precision,
  top_tools jsonb not null default '[]'::jsonb,
  top_loops jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default now()
);

create table public.proxy_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  key_hash text not null unique,
  key_prefix text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table public.upstream_credentials (
  user_id uuid primary key references auth.users (id) on delete cascade,
  encrypted_key text not null,
  nonce text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index evaluations_user_created_idx on public.evaluations (user_id, created_at desc);
create index task_runs_user_created_idx on public.task_runs (user_id, created_at desc);
create index task_runs_user_eval_idx on public.task_runs (user_id, eval_id);
create index run_turns_user_run_index_idx on public.run_turns (user_id, run_id, "index");
create index micro_skills_user_created_idx on public.micro_skills (user_id, created_at desc);
create index exposure_reports_user_created_idx on public.exposure_reports (user_id, created_at desc);
create index proxy_api_keys_user_created_idx on public.proxy_api_keys (user_id, created_at desc);

alter table public.proxy_configs enable row level security;
alter table public.evaluations enable row level security;
alter table public.task_runs enable row level security;
alter table public.run_turns enable row level security;
alter table public.micro_skills enable row level security;
alter table public.exposure_reports enable row level security;
alter table public.proxy_api_keys enable row level security;
alter table public.upstream_credentials enable row level security;

create policy proxy_configs_owner_all on public.proxy_configs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy evaluations_owner_all on public.evaluations
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy task_runs_owner_all on public.task_runs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy run_turns_owner_all on public.run_turns
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy micro_skills_owner_all on public.micro_skills
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy exposure_reports_owner_all on public.exposure_reports
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy proxy_api_keys_owner_all on public.proxy_api_keys
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy upstream_credentials_owner_all on public.upstream_credentials
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on
  public.proxy_configs,
  public.evaluations,
  public.task_runs,
  public.run_turns,
  public.micro_skills,
  public.exposure_reports,
  public.proxy_api_keys,
  public.upstream_credentials
to authenticated;
