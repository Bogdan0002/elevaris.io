-- Takes back 010_fence_standalone.sql. Requests, versions and delivery jobs of 009 stay as they are.
-- What is lost: checked recipients, web addresses, what became of each email, and where requests came from.
-- Put the older code online first, because the newer one needs these columns to save a request.

drop function if exists fence_submit_jobs(uuid, uuid, text, boolean, text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb, integer);
drop function if exists fence_mail_event(text, uuid, text, text, timestamptz);
drop table if exists fence_domains;
drop table if exists fence_mail_events;
drop table if exists fence_recipients;
drop index if exists idx_fence_deliveries_provider;
alter table fence_deliveries drop column if exists first_try_at;
alter table fence_deliveries drop column if exists outcome_at;
alter table fence_deliveries drop column if exists outcome;
alter table fence_leads drop column if exists visit;
