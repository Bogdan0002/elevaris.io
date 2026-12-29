-- Prospecting: internal lead management, calling, follow-ups and sales analytics.
-- Additive and safe to re-run. Does not change preview, AI chat, or billing tables.
-- Apply in the Supabase SQL editor after the earlier migrations. Do not run this against a copy
-- that should stay unchanged unless you intend to add these tables.

create table if not exists prospecting_settings (
  id text primary key default 'workspace',
  operator_name text not null default 'Dan',
  operator_timezone text not null default 'Europe/Copenhagen',
  working_days integer[] not null default '{1,2,3,4,5,6}',
  daily_call_target integer,
  weekly_call_target integer,
  monthly_call_target integer,
  daily_conversation_target integer,
  weekly_demo_target integer,
  monthly_customer_target integer,
  monthly_mrr_target numeric(12, 2),
  default_copy_format text not null default 'e164' check (default_copy_format in ('e164', 'digits', 'original')),
  calling_window_start text not null default '09:00',
  calling_window_end text not null default '17:00',
  auto_advance boolean not null default true,
  exclude_contacted_days integer not null default 0,
  ghl_contact_base_url text,
  updated_at timestamptz not null default now()
);

insert into prospecting_settings (id, weekly_call_target)
values ('workspace', 1000)
on conflict (id) do nothing;

create table if not exists prospecting_products (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  description text not null default '',
  active boolean not null default true,
  default_monthly_price numeric(12, 2),
  setup_fee numeric(12, 2),
  currency text not null default 'USD',
  custom_price_allowed boolean not null default true,
  one_time_price numeric(12, 2),
  billing_frequency text not null default 'monthly' check (billing_frequency in ('monthly', 'yearly', 'one_time', 'custom')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into prospecting_products (key, name, description, default_monthly_price, setup_fee, billing_frequency)
values
  ('ai-website-assistant', 'AI Website Assistant', 'AI chatbot trained on the business information, for customer questions and lead capture.', 49, null, 'monthly'),
  ('ai-lead-recovery', 'AI Lead Recovery', 'AI website assistant, missed-call text-back, two-way SMS and lead qualification.', 99, null, 'monthly'),
  ('smart-website', 'Smart Website', 'Website design, hosting, maintenance and additional digital features.', 99, null, 'monthly'),
  ('smart-website-upgrade', 'Smart Website Upgrade', 'Modernization of an existing website, conversion improvements and AI integration.', 149, null, 'monthly'),
  ('ai-voice-receptionist', 'AI Voice Receptionist', 'Future voice receptionist product. Price is set per opportunity.', null, null, 'custom'),
  ('custom-software', 'Custom software and sales tools', 'One-time or recurring custom software and interactive sales tools.', null, null, 'custom')
on conflict (key) do nothing;

create table if not exists prospecting_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  industry text,
  country text not null default 'US',
  region text,
  city text,
  target_product_ids uuid[] not null default '{}',
  strategy text not null default 'mixed' check (strategy in ('website_redesign', 'new_website', 'ai_website_assistant', 'missed_call_recovery', 'ai_voice_receptionist', 'mixed', 'custom')),
  lead_source text,
  default_opener text,
  default_script_id uuid,
  color text,
  daily_call_goal integer,
  weekly_call_goal integer,
  timezone text,
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'completed', 'archived')),
  created_by text not null default 'Dan',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_prospecting_campaigns_status on prospecting_campaigns (status, updated_at desc);

create table if not exists prospecting_leads (
  id uuid primary key default gen_random_uuid(),
  business_name text not null,
  alternative_name text,
  industry text,
  category text,
  additional_categories text[] not null default '{}',
  description text,
  place_id text,
  google_maps_url text,
  google_profile_url text,
  external_ids jsonb not null default '{}'::jsonb,
  source text,
  import_reference text,
  phone_original text,
  phone_e164 text,
  phone_valid boolean,
  additional_phones jsonb not null default '[]'::jsonb,
  email text,
  website_url text,
  website_domain text,
  facebook_url text,
  instagram_url text,
  linkedin_url text,
  social_links jsonb not null default '{}'::jsonb,
  preferred_contact text,
  address text,
  city text,
  state text,
  state_code text,
  postal_code text,
  country text,
  latitude double precision,
  longitude double precision,
  timezone text,
  timezone_source text,
  timezone_confidence text,
  google_rating numeric(3, 2),
  google_review_count integer,
  latest_review_at date,
  operating_status text,
  business_hours jsonb,
  owner_name text,
  contact_person text,
  contact_role text,
  direct_phone text,
  direct_email text,
  contact_source text,
  contact_confidence text,
  contact_verified boolean,
  website_type text,
  website_quality text,
  website_status text,
  website_platform text,
  ai_chatbot text check (ai_chatbot is null or ai_chatbot in ('yes', 'no', 'unknown')),
  live_chat text check (live_chat is null or live_chat in ('yes', 'no', 'unknown')),
  online_booking text check (online_booking is null or online_booking in ('yes', 'no', 'unknown')),
  quote_form text check (quote_form is null or quote_form in ('yes', 'no', 'unknown')),
  contact_form text check (contact_form is null or contact_form in ('yes', 'no', 'unknown')),
  clear_cta text check (clear_cta is null or clear_cta in ('yes', 'no', 'unknown')),
  mobile_friendly text check (mobile_friendly is null or mobile_friendly in ('yes', 'no', 'unknown')),
  modern_design text check (modern_design is null or modern_design in ('yes', 'no', 'unknown')),
  online_payments text check (online_payments is null or online_payments in ('yes', 'no', 'unknown')),
  website_mobile_quality text,
  estimated_monthly_traffic integer,
  traffic_source text,
  traffic_period text,
  traffic_estimated_at date,
  traffic_confidence text,
  technical_notes text,
  visual_notes text,
  improvement_opportunity text,
  observation text,
  opportunity_tags text[] not null default '{}',
  lifecycle_stage text not null default 'new',
  opportunity_status text,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  assigned_operator text,
  primary_product_id uuid references prospecting_products (id),
  secondary_product_ids uuid[] not null default '{}',
  potential_monthly_revenue numeric(12, 2),
  quoted_monthly_price numeric(12, 2),
  quoted_setup_fee numeric(12, 2),
  last_contacted_at timestamptz,
  last_conversation_at timestamptz,
  next_follow_up_at timestamptz,
  last_call_outcome text,
  call_attempts integer not null default 0,
  answered_once boolean not null default false,
  pitched_once boolean not null default false,
  lost_reason text,
  sales_notes text,
  tags text[] not null default '{}',
  communication_restrictions text,
  do_not_contact boolean not null default false,
  invalid_number boolean not null default false,
  existing_customer boolean not null default false,
  archived boolean not null default false,
  elevaris_business_id text,
  preview_ids uuid[] not null default '{}',
  ai_demo_ids uuid[] not null default '{}',
  customer_id text,
  ghl_contact_id text,
  ghl_contact_url text,
  stripe_customer_id text,
  external_crm_ref text,
  first_attempt_outcome text,
  first_attempt_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_prospecting_leads_place on prospecting_leads (place_id) where place_id is not null and place_id <> '';
create index if not exists idx_prospecting_leads_phone on prospecting_leads (phone_e164) where phone_e164 is not null;
create index if not exists idx_prospecting_leads_domain on prospecting_leads (website_domain) where website_domain is not null;
create index if not exists idx_prospecting_leads_stage on prospecting_leads (lifecycle_stage, archived);
create index if not exists idx_prospecting_leads_geo on prospecting_leads (country, state_code, city);
create index if not exists idx_prospecting_leads_industry on prospecting_leads (industry);
create index if not exists idx_prospecting_leads_follow on prospecting_leads (next_follow_up_at) where next_follow_up_at is not null;
create index if not exists idx_prospecting_leads_contacted on prospecting_leads (last_contacted_at desc);
create index if not exists idx_prospecting_leads_name on prospecting_leads (business_name);

create table if not exists prospecting_campaign_leads (
  campaign_id uuid not null references prospecting_campaigns (id) on delete cascade,
  lead_id uuid not null references prospecting_leads (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (campaign_id, lead_id)
);
create index if not exists idx_prospecting_campaign_leads_lead on prospecting_campaign_leads (lead_id);

create table if not exists prospecting_suppressions (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references prospecting_leads (id) on delete set null,
  phone_e164 text,
  reason text,
  source text not null default 'operator',
  created_at timestamptz not null default now()
);
create index if not exists idx_prospecting_suppressions_phone on prospecting_suppressions (phone_e164) where phone_e164 is not null;

create table if not exists prospecting_scripts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  product_id uuid references prospecting_products (id),
  industry text,
  category text not null default 'opening' check (category in ('opening', 'discovery', 'website_redesign', 'ai_assistant', 'missed_call_recovery', 'pricing', 'objection_handling', 'follow_up', 'closing', 'voicemail', 'other')),
  body text not null,
  version integer not null default 1,
  active boolean not null default true,
  requires_traffic boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists prospecting_script_versions (
  id uuid primary key default gen_random_uuid(),
  script_id uuid not null references prospecting_scripts (id) on delete cascade,
  version integer not null,
  name text not null,
  body text not null,
  created_at timestamptz not null default now(),
  unique (script_id, version)
);

insert into prospecting_scripts (name, description, category, body, requires_traffic)
select * from (values
  ('Software Engineer', 'Opening line', 'opening', 'Hey, I''m Dan from Elevaris. I''m a software engineer, and I''m significantly better at building websites than I am at cold calling. Mind if I prove it?', false),
  ('Five Minutes', 'Opening line', 'opening', 'Hey, I''m Dan from Elevaris. I''ve spent years learning how to build software and approximately five minutes learning how to cold call. Can I borrow 20 seconds?', false),
  ('Reputation Gap', 'Opening line', 'opening', 'Hey, it''s Dan from Elevaris. I was looking at your business online earlier, and I think there''s a pretty big mismatch between the quality of your work and the quality of your website. Have you ever thought about upgrading it?', false),
  ('Website Traffic', 'Opening line. Use only when a traffic estimate exists.', 'opening', 'Hey, it''s Dan from Elevaris. I was looking at your website earlier and came across a traffic estimate of around {{estimated_visits}} visits last month. Do you know how many of those visits actually turned into customers?', true),
  ('AI Assistant', 'Opening line', 'opening', 'Hey, it''s Dan from Elevaris. I was checking out your website earlier, and you guys have a really nice setup. I had an idea for an AI assistant that could answer customer questions and capture inquiries even when you''re closed. Would you be open to trying a free personalized demo?', false),
  ('Interactive Redesign', 'Opening line', 'opening', 'Hey, it''s Dan from Elevaris. I was looking at your website earlier and had a few ideas for making it more interactive and easier for customers to request a quote. Would you be open to seeing a free redesign preview?', false)
) as seed(name, description, category, body, requires_traffic)
where not exists (select 1 from prospecting_scripts existing where existing.name = seed.name);

insert into prospecting_script_versions (script_id, version, name, body)
select id, version, name, body from prospecting_scripts
on conflict (script_id, version) do nothing;

create table if not exists prospecting_sessions (
  id uuid primary key default gen_random_uuid(),
  operator text not null default 'Dan',
  campaign_id uuid references prospecting_campaigns (id) on delete set null,
  source text not null default 'campaign',
  status text not null default 'active' check (status in ('active', 'paused', 'ended')),
  queue_settings jsonb not null default '{}'::jsonb,
  current_lead_id uuid references prospecting_leads (id) on delete set null,
  position integer not null default 0,
  lock_token text,
  lock_expires_at timestamptz,
  started_at timestamptz not null default now(),
  paused_at timestamptz,
  ended_at timestamptz,
  paused_ms integer not null default 0,
  undo_payload jsonb,
  script_id uuid references prospecting_scripts (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_prospecting_sessions_status on prospecting_sessions (status, updated_at desc);

create table if not exists prospecting_queue_items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references prospecting_sessions (id) on delete cascade,
  lead_id uuid not null references prospecting_leads (id) on delete cascade,
  position integer not null,
  status text not null default 'pending' check (status in ('pending', 'current', 'done', 'skipped', 'skipped_today', 'removed')),
  skip_reason text,
  unique (session_id, lead_id)
);
create index if not exists idx_prospecting_queue_session on prospecting_queue_items (session_id, position);

create table if not exists prospecting_opportunities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references prospecting_leads (id) on delete cascade,
  campaign_id uuid references prospecting_campaigns (id) on delete set null,
  product_id uuid references prospecting_products (id),
  stage text not null default 'new',
  status text not null default 'open' check (status in ('open', 'won', 'lost', 'nurture')),
  potential_mrr numeric(12, 2),
  quoted_mrr numeric(12, 2),
  quoted_setup_fee numeric(12, 2),
  committed_mrr numeric(12, 2),
  paying_mrr numeric(12, 2),
  setup_fee numeric(12, 2),
  discount numeric(12, 2),
  currency text not null default 'USD',
  billing_frequency text,
  lost_reason text,
  lost_notes text,
  sale_at timestamptz,
  activated_at timestamptz,
  first_paid_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  subscription_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_prospecting_opportunities_lead on prospecting_opportunities (lead_id, status);
create index if not exists idx_prospecting_opportunities_stage on prospecting_opportunities (stage, status);

create table if not exists prospecting_interactions (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references prospecting_leads (id) on delete cascade,
  campaign_id uuid references prospecting_campaigns (id) on delete set null,
  session_id uuid references prospecting_sessions (id) on delete set null,
  opportunity_id uuid references prospecting_opportunities (id) on delete set null,
  operator text not null default 'Dan',
  occurred_at timestamptz not null default now(),
  interaction_type text not null,
  channel text,
  direction text,
  outcome text,
  attempted boolean not null default false,
  connected_human boolean not null default false,
  decision_maker boolean not null default false,
  conversation_started boolean not null default false,
  pitch_delivered boolean not null default false,
  product_id uuid references prospecting_products (id),
  price_discussed boolean not null default false,
  demo_offered boolean not null default false,
  demo_accepted boolean not null default false,
  demo_created boolean not null default false,
  demo_sent boolean not null default false,
  sms_sent boolean not null default false,
  follow_up_scheduled boolean not null default false,
  positive_interest boolean not null default false,
  negative_response boolean not null default false,
  objection_received boolean not null default false,
  customer_won boolean not null default false,
  script_id uuid references prospecting_scripts (id),
  script_version integer,
  script_body text,
  duration_seconds integer,
  notes text,
  idempotency_key text not null unique,
  voided boolean not null default false,
  corrected_by uuid,
  correction_of uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_prospecting_interactions_lead on prospecting_interactions (lead_id, occurred_at desc);
create index if not exists idx_prospecting_interactions_time on prospecting_interactions (occurred_at desc);
create index if not exists idx_prospecting_interactions_type on prospecting_interactions (interaction_type, occurred_at desc);
create index if not exists idx_prospecting_interactions_session on prospecting_interactions (session_id, occurred_at);
create index if not exists idx_prospecting_interactions_campaign on prospecting_interactions (campaign_id, occurred_at desc);

create table if not exists prospecting_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references prospecting_leads (id) on delete cascade,
  campaign_id uuid references prospecting_campaigns (id) on delete set null,
  session_id uuid references prospecting_sessions (id) on delete set null,
  opportunity_id uuid references prospecting_opportunities (id) on delete set null,
  interaction_id uuid references prospecting_interactions (id) on delete set null,
  asset_id uuid,
  product_id uuid references prospecting_products (id),
  operator text not null default 'Dan',
  occurred_at timestamptz not null default now(),
  event_type text not null,
  channel text,
  direction text,
  notes text,
  idempotency_key text not null unique,
  correction_of uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_prospecting_events_time on prospecting_events (occurred_at desc);
create index if not exists idx_prospecting_events_lead on prospecting_events (lead_id, occurred_at desc);
create index if not exists idx_prospecting_events_type on prospecting_events (event_type, occurred_at desc);

create table if not exists prospecting_followups (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references prospecting_leads (id) on delete cascade,
  campaign_id uuid references prospecting_campaigns (id) on delete set null,
  interaction_id uuid references prospecting_interactions (id) on delete set null,
  opportunity_id uuid references prospecting_opportunities (id) on delete set null,
  product_id uuid references prospecting_products (id),
  operator text not null default 'Dan',
  due_at timestamptz not null,
  timezone text not null default 'Europe/Copenhagen',
  followup_type text not null default 'call_back',
  priority text not null default 'normal',
  notes text,
  status text not null default 'open' check (status in ('open', 'completed', 'snoozed', 'cancelled')),
  completed_at timestamptz,
  completion_outcome text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_prospecting_followups_due on prospecting_followups (status, due_at);
create index if not exists idx_prospecting_followups_lead on prospecting_followups (lead_id, due_at);

create table if not exists prospecting_objections (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references prospecting_leads (id) on delete cascade,
  interaction_id uuid references prospecting_interactions (id) on delete set null,
  campaign_id uuid references prospecting_campaigns (id) on delete set null,
  product_id uuid references prospecting_products (id),
  script_id uuid references prospecting_scripts (id),
  category text not null,
  wording text,
  response text,
  continued boolean,
  resolved boolean,
  improvement text,
  confidence integer,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists idx_prospecting_objections_category on prospecting_objections (category, created_at desc);

create table if not exists prospecting_assets (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references prospecting_leads (id) on delete cascade,
  opportunity_id uuid references prospecting_opportunities (id) on delete set null,
  campaign_id uuid references prospecting_campaigns (id) on delete set null,
  interaction_id uuid references prospecting_interactions (id) on delete set null,
  product_id uuid references prospecting_products (id),
  kind text not null check (kind in ('website_preview', 'website_redesign', 'ai_demo', 'missed_call_demo', 'custom_demo')),
  status text not null default 'generated' check (status in ('generated', 'ready', 'failed', 'copied', 'sent', 'opened', 'engaged', 'activated')),
  preview_id uuid,
  preview_slug text,
  ai_demo_id uuid,
  url text,
  generated_at timestamptz not null default now(),
  copied_at timestamptz,
  sent_at timestamptz,
  opened_at timestamptz,
  metadata jsonb not null default '{}'::jsonb
);
create index if not exists idx_prospecting_assets_lead on prospecting_assets (lead_id, generated_at desc);

create table if not exists prospecting_imports (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references prospecting_campaigns (id) on delete set null,
  destination text not null default 'campaign',
  filename text not null,
  file_size integer not null default 0,
  delimiter text,
  mapping jsonb not null default '{}'::jsonb,
  duplicate_mode text not null default 'skip',
  update_fields text[] not null default '{}',
  status text not null default 'uploaded' check (status in ('uploaded', 'mapped', 'importing', 'completed', 'failed')),
  total_rows integer not null default 0,
  processed_rows integer not null default 0,
  created_count integer not null default 0,
  updated_count integer not null default 0,
  added_to_campaign integer not null default 0,
  skipped_count integer not null default 0,
  duplicate_count integer not null default 0,
  invalid_count integer not null default 0,
  suppressed_count integer not null default 0,
  failed_count integer not null default 0,
  source_meta jsonb not null default '{}'::jsonb,
  created_by text not null default 'Dan',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists prospecting_import_rows (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null references prospecting_imports (id) on delete cascade,
  row_number integer not null,
  raw jsonb not null,
  status text not null default 'pending',
  reason text,
  lead_id uuid,
  unique (import_id, row_number)
);
create index if not exists idx_prospecting_import_rows_status on prospecting_import_rows (import_id, status, row_number);

create table if not exists prospecting_mapping_presets (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  mapping jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists prospecting_saved_views (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  filters jsonb not null default '{}'::jsonb,
  columns text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists prospecting_expenses (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references prospecting_campaigns (id) on delete set null,
  category text not null,
  amount numeric(12, 2) not null,
  currency text not null default 'USD',
  spent_on date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists prospecting_session_reviews (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references prospecting_sessions (id) on delete cascade,
  worked text,
  did_not_work text,
  improve text,
  test_next text,
  created_at timestamptz not null default now()
);

-- Future website intelligence. Snapshots are appended, never overwritten.
create table if not exists prospecting_website_analyses (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references prospecting_leads (id) on delete cascade,
  website_url text,
  resolved_url text,
  status text not null default 'pending' check (status in ('pending', 'queued', 'processing', 'completed', 'failed', 'cancelled', 'stale')),
  requested_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  provider text,
  model_name text,
  analysis_version text,
  desktop_screenshot text,
  mobile_screenshot text,
  fullpage_screenshot text,
  visual_quality_score numeric(5, 2),
  mobile_quality_score numeric(5, 2),
  conversion_score numeric(5, 2),
  technical_quality_score numeric(5, 2),
  overall_website_score numeric(5, 2),
  opportunity_score numeric(5, 2),
  detected_features jsonb not null default '{}'::jsonb,
  extracted_business jsonb not null default '{}'::jsonb,
  opportunities jsonb not null default '[]'::jsonb,
  suggested_product text,
  suggested_observation text,
  confidence text,
  estimated_cost numeric(12, 6),
  duration_ms integer,
  errors text,
  manual_override boolean not null default false
);
create index if not exists idx_prospecting_analyses_lead on prospecting_website_analyses (lead_id, requested_at desc);

do $$
declare t text;
begin
  foreach t in array array[
    'prospecting_settings', 'prospecting_products', 'prospecting_campaigns', 'prospecting_leads',
    'prospecting_campaign_leads', 'prospecting_suppressions', 'prospecting_scripts', 'prospecting_script_versions',
    'prospecting_sessions', 'prospecting_queue_items', 'prospecting_opportunities', 'prospecting_interactions',
    'prospecting_events', 'prospecting_followups', 'prospecting_objections', 'prospecting_assets',
    'prospecting_imports', 'prospecting_import_rows', 'prospecting_mapping_presets', 'prospecting_saved_views',
    'prospecting_expenses', 'prospecting_session_reviews', 'prospecting_website_analyses'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on table %I from anon, authenticated', t);
  end loop;
end $$;
