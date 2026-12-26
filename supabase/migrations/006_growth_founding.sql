-- Elevaris Growth founding ledger. Do not apply until the owner authorizes activation.
-- Lifetime cap: 20 distinct qualifying paid businesses. Cancellations do not refill slots.

CREATE TABLE IF NOT EXISTS growth_founding_awards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign TEXT NOT NULL DEFAULT 'growth-founding-20',
  business_key TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('held', 'awarded', 'released', 'refunded', 'disputed')),
  stripe_session_id TEXT,
  provider_event_id TEXT,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  amount_cents INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campaign, business_key)
);

CREATE UNIQUE INDEX IF NOT EXISTS growth_founding_provider_event
  ON growth_founding_awards (provider_event_id)
  WHERE provider_event_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS growth_founding_stripe_session
  ON growth_founding_awards (stripe_session_id)
  WHERE stripe_session_id IS NOT NULL;
