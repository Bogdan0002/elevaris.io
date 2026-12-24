-- Value-first offer experiment (UI v3) and deeper funnel events.
-- Safe to re-run. Existing v2 events stay valid.

alter table preview_events drop constraint if exists preview_events_event_check;
alter table preview_events add constraint preview_events_event_check check (event in (
  'preview_generated',
  'preview_sent',
  'preview_viewed',
  'preview_engaged',
  'offer_impression',
  'offer_opened',
  'offer_engaged',
  'offer_scroll',
  'pricing_viewed',
  'contact_clicked',
  'cta_clicked',
  'sales_page_viewed',
  'sales_inquiry',
  'checkout_started',
  'payment_succeeded',
  'onboarding_completed'
));

create index if not exists idx_preview_events_variant on preview_events ((metadata->>'variant'), event);
