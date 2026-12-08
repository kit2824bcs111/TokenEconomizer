alter table public.proxy_configs
  alter column model set default 'gemini-3.8-flash',
  alter column judge_model set default 'gemini-3.8-flash',
  alter column price_cached set default 0,
  alter column price_fresh set default 0,
  alter column price_output set default 0;

update public.proxy_configs
set
  model = case when model = 'gpt-5-mini' then 'gemini-3.8-flash' else model end,
  judge_model = case when judge_model = 'claude-sonnet-5' then 'gemini-3.8-flash' else judge_model end,
  price_cached = case when price_cached = 0.3 then 0 else price_cached end,
  price_fresh = case when price_fresh = 3 then 0 else price_fresh end,
  price_output = case when price_output = 15 then 0 else price_output end
where model = 'gpt-5-mini'
  or judge_model = 'claude-sonnet-5'
  or (price_cached = 0.3 and price_fresh = 3 and price_output = 15);
