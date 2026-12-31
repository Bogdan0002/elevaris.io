-- Undoes supabase/migrations/009_fence_configurators.sql. It deletes every request, note and event of the fence
-- configurators for good, so export fence_leads first if any of them are real. No other table is touched.
-- The public demo page keeps working without these tables.

begin;
drop table if exists fence_usage, fence_events, fence_tokens, fence_deliveries, fence_leads cascade;
alter table if exists fence_configurators drop constraint if exists fence_configurators_draft_fk, drop constraint if exists fence_configurators_published_fk;
drop table if exists fence_versions, fence_configurators cascade;
drop function if exists fence_submit(uuid, uuid, text, boolean, text, text, jsonb, jsonb, jsonb, jsonb, text[], text, text, integer);
drop function if exists fence_save_version(uuid, jsonb, text, integer);
drop function if exists fence_publish(uuid, uuid);
drop function if exists fence_use(uuid, text, integer, integer);
drop function if exists fence_keep_version();
drop function if exists fence_keep_request();
commit;
