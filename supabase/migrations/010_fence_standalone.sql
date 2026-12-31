-- What the standalone fence designer needs on top of 009: checked recipients, what became of an email, web addresses of
-- the companies, and where a request came from. Additive and safe to re-run. Changes no existing row and no function of 009.
-- Undo: docs/fence-010-rollback.sql.

-- `sent` still means that the provider took the email. What happened to it afterwards comes later, from the provider.
alter table fence_deliveries add column if not exists outcome text;
alter table fence_deliveries add column if not exists outcome_at timestamptz;
-- The first real try. A provider only recognizes a repeat for 24 hours after it.
alter table fence_deliveries add column if not exists first_try_at timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'fence_deliveries_outcome_check') then
    alter table fence_deliveries add constraint fence_deliveries_outcome_check check (outcome in ('delayed', 'delivered', 'bounced', 'complained', 'failed'));
  end if;
end $$;
create index if not exists idx_fence_deliveries_provider on fence_deliveries (provider_id) where provider_id is not null;

-- Words from the approved list, like a campaign name. Never an address, a search text or a click id.
-- The trigger of 009 protects it like the rest of the request.
alter table fence_leads add column if not exists visit jsonb;

-- Who at the company gets the requests. An address only counts after someone there read a code from an email back to us.
create table if not exists fence_recipients (
  id uuid primary key default gen_random_uuid(),
  configurator_id uuid not null references fence_configurators (id) on delete cascade,
  email text not null check (email = lower(email) and length(email) between 5 and 160),
  code_hash text,
  code_sent_at timestamptz,
  tries integer not null default 0,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (configurator_id, email)
);

-- Messages from the email provider that were already read. The same one twice changes nothing.
create table if not exists fence_mail_events (
  id text primary key check (length(id) between 8 and 120),
  seen_at timestamptz not null default now()
);

create table if not exists fence_domains (
  id uuid primary key default gen_random_uuid(),
  configurator_id uuid not null references fence_configurators (id) on delete cascade,
  -- One address belongs to one company, whatever its state. That also stops a second claim.
  host text not null unique check (host = lower(host) and host ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?){1,8}$' and length(host) <= 253),
  status text not null default 'pending' check (status in ('pending', 'verified', 'tls-ready', 'active', 'failed', 'disabled')),
  -- The word that has to be in a TXT record.
  token text not null,
  -- Where the address has to point. Copied by hand from the hosting panel, because every project has its own.
  target text check (target = lower(target) and length(target) <= 253),
  last_error text check (last_error ~ '^[a-z0-9-]{2,40}$'),
  checked_at timestamptz,
  verified_at timestamptz,
  tls_at timestamptz,
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_fence_domains_company on fence_domains (configurator_id);

-- Like fence_submit, with a state for each delivery job of its own and with where the visit came from.
create or replace function fence_submit_jobs(
  p_configurator uuid, p_version uuid, p_kind text, p_internal boolean, p_key text, p_reference text, p_request jsonb, p_picture jsonb,
  p_estimate jsonb, p_warnings jsonb, p_jobs jsonb, p_visit jsonb, p_day_limit integer
) returns jsonb language plpgsql set search_path = public as $$
declare company fence_configurators; saved fence_leads;
begin
  select * into company from fence_configurators where id = p_configurator for share;
  if not found or company.status = 'disabled' then return jsonb_build_object('state', 'closed'); end if;
  if p_kind = 'live' and (company.mode <> 'live' or company.status <> 'live') then return jsonb_build_object('state', 'closed'); end if;
  perform pg_advisory_xact_lock(hashtextextended(p_configurator::text || p_key, 0));
  select * into saved from fence_leads where configurator_id = p_configurator and idempotency_key = p_key;
  if found then return jsonb_build_object('state', 'known', 'id', saved.id, 'reference', saved.reference); end if;
  if p_kind = 'live' and not fence_use(p_configurator, 'request', 1, p_day_limit) then return jsonb_build_object('state', 'limited'); end if;
  insert into fence_leads (configurator_id, version_id, kind, internal, idempotency_key, reference, request, picture, estimate, warnings, visit)
    values (p_configurator, p_version, p_kind, p_internal, p_key, p_reference, p_request, p_picture, p_estimate, p_warnings, p_visit) returning * into saved;
  if p_kind = 'live' then
    insert into fence_deliveries (configurator_id, lead_id, channel, status, last_error)
      select p_configurator, saved.id, job ->> 'channel', job ->> 'status', job ->> 'error' from jsonb_array_elements(p_jobs) as job;
  end if;
  return jsonb_build_object('state', 'saved', 'id', saved.id, 'reference', saved.reference);
end $$;

-- Writes down what the provider says about one email. Late or repeated messages never undo a worse or later one.
create or replace function fence_mail_event(p_event text, p_job uuid, p_provider text, p_outcome text, p_at timestamptz) returns text
language plpgsql set search_path = public as $$
declare job fence_deliveries; ranks constant jsonb := '{"delayed": 1, "delivered": 2, "failed": 3, "bounced": 4, "complained": 5}';
begin
  insert into fence_mail_events (id) values (p_event) on conflict do nothing;
  if not found then return 'repeat'; end if;
  select * into job from fence_deliveries
    where channel in ('email', 'estimate-email') and (provider_id = p_provider or (id = p_job and provider_id is null)) limit 1 for update;
  if not found then return 'unknown'; end if;
  -- The provider may be faster than our own note that it took the email. Then this message also settles the job.
  update fence_deliveries set
    provider_id = p_provider,
    status = case when status in ('pending', 'sending', 'failed', 'held') then 'sent' else status end,
    sent_at = coalesce(sent_at, p_at), locked_until = case when status = 'sending' then null else locked_until end, last_error = case when status = 'sent' then last_error else null end,
    outcome = case when coalesce((ranks ->> outcome)::int, 0) <= (ranks ->> p_outcome)::int then p_outcome else outcome end,
    outcome_at = case when coalesce((ranks ->> outcome)::int, 0) <= (ranks ->> p_outcome)::int then p_at else outcome_at end
  where id = job.id;
  return 'noted';
end $$;

do $$
declare t text; f text;
begin
  foreach t in array array['fence_recipients', 'fence_mail_events', 'fence_domains'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on table %I from anon, authenticated', t);
    execute format('grant all on table %I to service_role', t);
  end loop;
  foreach t in array array['fence_recipients', 'fence_domains'] loop
    execute format('drop trigger if exists touch_updated_at on %I', t);
    execute format('create trigger touch_updated_at before update on %I for each row execute function update_updated_at_column()', t);
  end loop;
  foreach f in array array[
    'fence_submit_jobs(uuid, uuid, text, boolean, text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb, integer)',
    'fence_mail_event(text, uuid, text, text, timestamptz)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
