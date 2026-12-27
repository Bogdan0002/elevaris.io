-- Elevaris AI Chat: demos, limits, usage and its own events. Separate from the Smart Website tables on purpose,
-- so nothing here can change the numbers of the existing previews. Safe to re-run.

-- What we read from a website, kept for a day so the same site isn't read twice.
create table if not exists ai_chat_sites (
  domain text primary key,
  pages jsonb not null,
  brand jsonb not null,
  contacts jsonb not null,
  content_hash text not null,
  crawled_at timestamptz not null default now()
);

create table if not exists ai_chat_demos (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  token text not null unique,
  industry text not null,
  domain text not null,
  source_url text not null,
  status text not null default 'extracting' check (status in ('extracting', 'review', 'approved', 'failed', 'archived')),
  knowledge jsonb,
  brand jsonb not null default '{}'::jsonb,
  notes jsonb not null default '[]'::jsonb,
  pages_read integer not null default 0,
  content_hash text,
  job text,
  generation_cost_usd numeric(10, 6) not null default 0,
  messages_used integer not null default 0,
  max_messages integer not null default 200,
  spend_usd numeric(10, 6) not null default 0,
  budget_usd numeric(10, 6) not null default 0.50,
  is_test boolean not null default false,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_ai_chat_demos_domain on ai_chat_demos (domain, created_at desc);

-- One chat of one visitor. Holds counts only, never what was written.
create table if not exists ai_chat_sessions (
  id text primary key,
  demo_id uuid not null references ai_chat_demos (id) on delete cascade,
  visitor_id text,
  messages integer not null default 0,
  internal boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists ai_chat_usage (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid references ai_chat_demos (id) on delete cascade,
  session_id text,
  kind text not null check (kind in ('extract', 'chat')),
  model text not null,
  input_tokens integer not null default 0,
  cached_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd numeric(10, 6) not null default 0,
  latency_ms integer,
  first_text_ms integer,
  blocked integer not null default 0,
  internal boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_chat_usage_created on ai_chat_usage (created_at);
create index if not exists idx_ai_chat_usage_demo on ai_chat_usage (demo_id);

create table if not exists ai_chat_events (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid not null references ai_chat_demos (id) on delete cascade,
  event text not null check (event ~ '^chat_[a-z_]{3,40}$'),
  event_key text not null unique,
  visitor_id text,
  session_id text,
  internal boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);
create index if not exists idx_ai_chat_events_demo on ai_chat_events (demo_id, occurred_at);

-- A business owner who wants the assistant. These are real contact details, given by the owner.
create table if not exists ai_chat_activations (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid not null references ai_chat_demos (id) on delete cascade,
  kind text not null check (kind in ('activate', 'assistance')),
  name text not null,
  contact text not null,
  note text,
  status text not null default 'new' check (status in ('new', 'done')),
  visitor_id text,
  internal boolean not null default false,
  created_at timestamptz not null default now()
);

-- Filled by Stripe once billing is switched on. Until then it stays empty.
create table if not exists ai_chat_subscriptions (
  id uuid primary key default gen_random_uuid(),
  demo_id uuid not null references ai_chat_demos (id) on delete cascade,
  stripe_customer text,
  stripe_subscription text unique,
  status text not null default 'pending' check (status in ('pending', 'trial', 'active', 'cancelled')),
  install_key text not null unique,
  install_domain text not null,
  installed_at timestamptz,
  first_paid_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['ai_chat_sites', 'ai_chat_demos', 'ai_chat_sessions', 'ai_chat_usage', 'ai_chat_events', 'ai_chat_activations', 'ai_chat_subscriptions'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on table %I from anon, authenticated', t);
  end loop;
  foreach t in array array['ai_chat_demos', 'ai_chat_subscriptions'] loop
    execute format('drop trigger if exists touch_updated_at on %I', t);
    execute format('create trigger touch_updated_at before update on %I for each row execute function update_updated_at_column()', t);
  end loop;
end $$;

-- Takes one message out of the allowance before the AI is called, together with the most it could cost.
-- Everything happens in one step in the database, so many requests at once can't get past a limit.
create or replace function ai_chat_reserve(
  p_demo uuid, p_session text, p_visitor text, p_internal boolean, p_session_max integer, p_day_budget numeric, p_reserve numeric
) returns text language plpgsql set search_path = public as $$
begin
  if (select coalesce(sum(cost_usd), 0) from ai_chat_usage where created_at >= date_trunc('day', now())) + p_reserve > p_day_budget then
    return 'day';
  end if;

  update ai_chat_demos set messages_used = messages_used + 1, spend_usd = spend_usd + p_reserve
    where id = p_demo and status = 'approved' and messages_used < max_messages and spend_usd + p_reserve <= budget_usd;
  if not found then return 'demo'; end if;

  insert into ai_chat_sessions (id, demo_id, visitor_id, internal) values (p_session, p_demo, p_visitor, p_internal) on conflict (id) do nothing;
  update ai_chat_sessions set messages = messages + 1 where id = p_session and demo_id = p_demo and messages < p_session_max;
  if not found then
    update ai_chat_demos set messages_used = messages_used - 1, spend_usd = spend_usd - p_reserve where id = p_demo;
    return 'session';
  end if;
  return 'ok';
end $$;

-- Swaps the reserved amount for what the answer really cost, and keeps the figures for the dashboard.
create or replace function ai_chat_settle(
  p_demo uuid, p_session text, p_reserve numeric, p_model text, p_input integer, p_cached integer, p_output integer,
  p_cost numeric, p_latency integer, p_first_text integer, p_blocked integer, p_internal boolean
) returns void language sql set search_path = public as $$
  update ai_chat_demos set spend_usd = greatest(0, spend_usd - p_reserve + p_cost) where id = p_demo;
  insert into ai_chat_usage (demo_id, session_id, kind, model, input_tokens, cached_tokens, output_tokens, cost_usd, latency_ms, first_text_ms, blocked, internal)
    values (p_demo, p_session, 'chat', p_model, p_input, p_cached, p_output, p_cost, p_latency, p_first_text, p_blocked, p_internal);
$$;

revoke all on function ai_chat_reserve(uuid, text, text, boolean, integer, numeric, numeric) from public, anon, authenticated;
revoke all on function ai_chat_settle(uuid, text, numeric, text, integer, integer, integer, numeric, integer, integer, integer, boolean) from public, anon, authenticated;
grant execute on function ai_chat_reserve(uuid, text, text, boolean, integer, numeric, numeric) to service_role;
grant execute on function ai_chat_settle(uuid, text, numeric, text, integer, integer, integer, numeric, integer, integer, integer, boolean) to service_role;
