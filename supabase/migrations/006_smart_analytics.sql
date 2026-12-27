-- Smart Website analytics: detailed demo, tool and checkout events in the existing preview_events table.
-- Safe to re-run. Nothing already stored is changed: older rows keep tracking_version = null.

alter table preview_events add column if not exists session_id text;
alter table preview_events add column if not exists run_id text;
alter table preview_events add column if not exists occurred_at timestamptz;
alter table preview_events add column if not exists tracking_version smallint;

alter table preview_events drop constraint if exists preview_events_event_check;
alter table preview_events add constraint preview_events_event_check check (
  event in (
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
  )
  or event ~ '^(smart|tool)_[a-z_]{3,40}$'
);

create index if not exists idx_preview_events_tracked on preview_events (occurred_at, id) where tracking_version is not null;
create index if not exists idx_preview_events_tracked_preview on preview_events (attribution_id, occurred_at) where tracking_version is not null;
