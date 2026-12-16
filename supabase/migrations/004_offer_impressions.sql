-- Offer UI v2: sticky sales bar impressions + per-event source / offer_ui_version.
-- Existing rows keep metadata = null, which means they were recorded by the v1 widget.

alter table preview_events add column if not exists metadata jsonb;

alter table preview_events drop constraint if exists preview_events_event_check;
alter table preview_events add constraint preview_events_event_check check (event in (
  'preview_generated',
  'preview_sent',
  'preview_viewed',
  'preview_engaged',
  'offer_impression',
  'offer_opened',
  'cta_clicked',
  'sales_page_viewed',
  'sales_inquiry',
  'checkout_started',
  'payment_succeeded',
  'onboarding_completed'
));

create index if not exists idx_preview_events_ui_version on preview_events ((metadata->>'offer_ui_version'), event);
