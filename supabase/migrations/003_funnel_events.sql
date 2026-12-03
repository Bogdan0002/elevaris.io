alter table preview_events add column if not exists visitor_id text;

alter table preview_events drop constraint if exists preview_events_event_check;
alter table preview_events add constraint preview_events_event_check check (event in (
  'preview_generated',
  'preview_sent',
  'preview_viewed',
  'preview_engaged',
  'offer_opened',
  'cta_clicked',
  'sales_page_viewed',
  'sales_inquiry',
  'checkout_started',
  'payment_succeeded',
  'onboarding_completed'
));

create index if not exists idx_preview_events_event on preview_events (event, created_at desc);
