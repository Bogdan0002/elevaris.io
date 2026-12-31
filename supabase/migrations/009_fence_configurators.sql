-- Fence configurators: one row per company, unchangeable versions of its settings, requests from homeowners, their
-- delivery, private links, events and daily counters. Additive and safe to re-run. Touches no other table.
-- Undo: docs/fence-009-rollback.sql.

create table if not exists fence_configurators (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$'),
  name text not null,
  -- What is published right now. A demo takes no real contact details and sends nothing.
  mode text not null default 'demo' check (mode in ('demo', 'live')),
  status text not null default 'draft' check (status in ('draft', 'live', 'disabled')),
  draft_id uuid,
  published_id uuid,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Every save is a new row. Nothing in it changes later, except that it can be marked as published once.
create table if not exists fence_versions (
  id uuid primary key default gen_random_uuid(),
  configurator_id uuid not null references fence_configurators (id) on delete cascade,
  number integer not null,
  settings jsonb not null,
  note text not null default '',
  restored_from integer,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (configurator_id, number),
  unique (configurator_id, id)
);

-- A company can only point at versions of its own.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'fence_configurators_draft_fk') then
    alter table fence_configurators add constraint fence_configurators_draft_fk foreign key (id, draft_id) references fence_versions (configurator_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fence_configurators_published_fk') then
    alter table fence_configurators add constraint fence_configurators_published_fk foreign key (id, published_id) references fence_versions (configurator_id, id);
  end if;
end $$;

create table if not exists fence_leads (
  id uuid primary key default gen_random_uuid(),
  configurator_id uuid not null references fence_configurators (id) on delete restrict,
  version_id uuid,
  -- 'walkthrough' is a made-up record for showing the inbox. It is never delivered and never counted.
  kind text not null default 'live' check (kind in ('live', 'walkthrough')),
  -- Sent from one of our own browsers.
  internal boolean not null default false,
  idempotency_key text not null,
  reference text not null,
  -- The request as it was sent. The picture has its own column, so lists stay small.
  request jsonb not null,
  picture jsonb,
  estimate jsonb,
  warnings jsonb not null default '[]'::jsonb,
  -- The only fields people work with.
  stage text not null default 'new' check (stage in ('new', 'reviewed', 'contacted', 'site_visit', 'quoted', 'won', 'lost')),
  notes text not null default '',
  owner text not null default '',
  search text generated always as (lower(
    reference || ' ' || coalesce(request #>> '{contact,firstName}', '') || ' ' || coalesce(request #>> '{contact,lastName}', '') || ' ' ||
    coalesce(request #>> '{contact,email}', '') || ' ' || coalesce(request #>> '{contact,phone}', '') || ' ' ||
    coalesce(request #>> '{contact,zip}', '') || ' ' || coalesce(request #>> '{contact,address}', '')
  )) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (configurator_id, idempotency_key),
  unique (configurator_id, reference),
  unique (configurator_id, id),
  foreign key (configurator_id, version_id) references fence_versions (configurator_id, id)
);
create index if not exists idx_fence_leads_list on fence_leads (configurator_id, kind, created_at desc);

-- One row per lead and channel. Saved together with the lead, before anything is sent.
create table if not exists fence_deliveries (
  id uuid primary key default gen_random_uuid(),
  configurator_id uuid not null,
  lead_id uuid not null,
  channel text not null check (channel in ('email', 'webhook', 'leadconnector', 'estimate-email')),
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed', 'held')),
  attempts integer not null default 0,
  next_try_at timestamptz not null default now(),
  -- While someone is sending. After this moment another run may take over.
  locked_until timestamptz,
  -- A short code like 'timeout'. Never an answer from a provider, because that can repeat contact details.
  last_error text check (last_error ~ '^[a-z0-9-]{2,40}$'),
  provider_id text,
  provider_contact text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lead_id, channel),
  foreign key (configurator_id, lead_id) references fence_leads (configurator_id, id) on delete cascade
);
create index if not exists idx_fence_deliveries_due on fence_deliveries (next_try_at) where status in ('pending', 'sending');

-- Private links to one project. The link itself is only shown once, we keep its hash.
create table if not exists fence_tokens (
  id uuid primary key default gen_random_uuid(),
  configurator_id uuid not null,
  lead_id uuid not null,
  audience text not null check (audience in ('staff', 'customer')),
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (configurator_id, lead_id) references fence_leads (configurator_id, id) on delete cascade
);
create index if not exists idx_fence_tokens_lead on fence_tokens (lead_id);

create table if not exists fence_events (
  id uuid primary key default gen_random_uuid(),
  configurator_id uuid not null references fence_configurators (id) on delete cascade,
  event text not null check (event ~ '^[a-z][a-z0-9_]{2,40}$'),
  event_key text not null unique,
  session_id text,
  -- Random and gone when the tab closes. It joins two visits of someone who came back after a break.
  visitor_id text,
  traffic text not null check (traffic in ('internal', 'demo', 'live')),
  device text check (device in ('phone', 'tablet', 'desktop')),
  build text,
  details jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);
create index if not exists idx_fence_events_time on fence_events (configurator_id, occurred_at);

create table if not exists fence_usage (
  configurator_id uuid not null references fence_configurators (id) on delete cascade,
  day date not null default current_date,
  provider text not null check (provider ~ '^[a-z][a-z0-9-]{1,40}$'),
  used integer not null default 0,
  refused integer not null default 0,
  primary key (configurator_id, day, provider)
);

create or replace function fence_keep_version() returns trigger language plpgsql set search_path = public as $$
begin
  if to_jsonb(new) - 'published_at' <> to_jsonb(old) - 'published_at' or (old.published_at is not null and new.published_at is distinct from old.published_at) then
    raise exception 'A saved version cannot be changed';
  end if;
  return new;
end $$;

create or replace function fence_keep_request() returns trigger language plpgsql set search_path = public as $$
begin
  if to_jsonb(new) - array['stage', 'notes', 'owner', 'updated_at', 'search'] <> to_jsonb(old) - array['stage', 'notes', 'owner', 'updated_at', 'search'] then
    raise exception 'A sent request cannot be changed';
  end if;
  return new;
end $$;

drop trigger if exists keep_version on fence_versions;
create trigger keep_version before update on fence_versions for each row execute function fence_keep_version();
drop trigger if exists keep_request on fence_leads;
create trigger keep_request before update on fence_leads for each row execute function fence_keep_request();

-- Saves a version and moves the pointers in one step. Two saves at once get two numbers.
create or replace function fence_save_version(p_configurator uuid, p_settings jsonb, p_note text, p_restored_from integer) returns fence_versions
language plpgsql set search_path = public as $$
declare made fence_versions;
begin
  perform 1 from fence_configurators where id = p_configurator for update;
  if not found then raise exception 'This configurator does not exist'; end if;
  insert into fence_versions (configurator_id, number, settings, note, restored_from)
    values (p_configurator, (select coalesce(max(number), 0) + 1 from fence_versions where configurator_id = p_configurator), p_settings, p_note, p_restored_from)
    returning * into made;
  update fence_configurators set draft_id = made.id, name = coalesce(p_settings #>> '{site,name}', name) where id = p_configurator;
  return made;
end $$;

-- Publishes one version of this company. Takes the version that was checked, not whatever is the newest by now.
create or replace function fence_publish(p_configurator uuid, p_version uuid) returns void
language plpgsql set search_path = public as $$
declare chosen fence_versions;
begin
  perform 1 from fence_configurators where id = p_configurator for update;
  select * into chosen from fence_versions where id = p_version and configurator_id = p_configurator;
  if not found then raise exception 'This version does not exist'; end if;
  update fence_versions set published_at = now() where id = p_version and published_at is null;
  update fence_configurators set published_id = p_version, published_at = now(), status = 'live', mode = chosen.settings #>> '{site,mode}' where id = p_configurator;
end $$;

-- Saves a request and its delivery jobs together. The same key always gives back the same request.
create or replace function fence_submit(
  p_configurator uuid, p_version uuid, p_kind text, p_internal boolean, p_key text, p_reference text, p_request jsonb, p_picture jsonb,
  p_estimate jsonb, p_warnings jsonb, p_channels text[], p_status text, p_error text, p_day_limit integer
) returns jsonb language plpgsql set search_path = public as $$
declare company fence_configurators; saved fence_leads;
begin
  select * into company from fence_configurators where id = p_configurator for share;
  if not found or company.status = 'disabled' then return jsonb_build_object('state', 'closed'); end if;
  if p_kind = 'live' and (company.mode <> 'live' or company.status <> 'live') then return jsonb_build_object('state', 'closed'); end if;
  -- One at a time per key, so a double tap waits for the first and then finds it.
  perform pg_advisory_xact_lock(hashtextextended(p_configurator::text || p_key, 0));
  select * into saved from fence_leads where configurator_id = p_configurator and idempotency_key = p_key;
  if found then return jsonb_build_object('state', 'known', 'id', saved.id, 'reference', saved.reference); end if;
  if p_kind = 'live' and not fence_use(p_configurator, 'request', 1, p_day_limit) then return jsonb_build_object('state', 'limited'); end if;
  insert into fence_leads (configurator_id, version_id, kind, internal, idempotency_key, reference, request, picture, estimate, warnings)
    values (p_configurator, p_version, p_kind, p_internal, p_key, p_reference, p_request, p_picture, p_estimate, p_warnings) returning * into saved;
  if p_kind = 'live' then
    insert into fence_deliveries (configurator_id, lead_id, channel, status, last_error) select p_configurator, saved.id, channel, p_status, p_error from unnest(p_channels) as channel;
  end if;
  return jsonb_build_object('state', 'saved', 'id', saved.id, 'reference', saved.reference);
end $$;

-- Counts one use if there is room left today. Counting and checking happen together, so many calls at once can't slip past.
create or replace function fence_use(p_configurator uuid, p_provider text, p_amount integer, p_limit integer) returns boolean
language plpgsql set search_path = public as $$
begin
  insert into fence_usage (configurator_id, provider) values (p_configurator, p_provider) on conflict do nothing;
  update fence_usage set used = used + p_amount where configurator_id = p_configurator and day = current_date and provider = p_provider and used + p_amount <= p_limit;
  if found then return true; end if;
  update fence_usage set refused = refused + 1 where configurator_id = p_configurator and day = current_date and provider = p_provider;
  return false;
end $$;

do $$
declare t text; f text;
begin
  foreach t in array array['fence_configurators', 'fence_versions', 'fence_leads', 'fence_deliveries', 'fence_tokens', 'fence_events', 'fence_usage'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on table %I from anon, authenticated', t);
    execute format('grant all on table %I to service_role', t);
  end loop;
  foreach t in array array['fence_configurators', 'fence_leads', 'fence_deliveries'] loop
    execute format('drop trigger if exists touch_updated_at on %I', t);
    execute format('create trigger touch_updated_at before update on %I for each row execute function update_updated_at_column()', t);
  end loop;
  foreach f in array array[
    'fence_save_version(uuid, jsonb, text, integer)', 'fence_publish(uuid, uuid)', 'fence_use(uuid, text, integer, integer)',
    'fence_submit(uuid, uuid, text, boolean, text, text, jsonb, jsonb, jsonb, jsonb, text[], text, text, integer)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- The public demo. Its settings stay in lib/fence/business.ts until someone saves a version in Ops.
insert into fence_configurators (slug, name, mode, status) values ('mangrove-line-fence-tampa-demo', 'Mangrove Line Fence Co.', 'demo', 'live')
on conflict (slug) do nothing;
