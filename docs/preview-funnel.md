# Preview funnel hooks outside this repository

Apply `supabase/migrations/002_preview_events.sql`, `003_funnel_events.sql` and `004_offer_impressions.sql` before using attribution.
Until 004 runs, `offer_impression` rows are rejected by the old check constraint and `source` metadata is dropped; everything else keeps working.

## Funnel events

Each event is stored once per attribution id and browser (`elevaris_vid` in localStorage), so counts are unique visitors. The ops preview list shows them in the Funnel column.

| Event | Fired when |
| --- | --- |
| `preview_viewed` | The preview stayed visible for 3 seconds (filters link-unfurl bots) |
| `preview_engaged` | 30 seconds visible or scrolled halfway |
| `offer_impression` | The sticky sales bar (mobile) or offer card (desktop) was ≥60% on screen for 1.5s with the tab visible (offer UI v2+) |
| `offer_opened` | The visitor opened the detailed offer panel (not a purchase click) |
| `offer_engaged` | 15 seconds with the offer panel open |
| `offer_scroll` | v4: progress through the Smart Website demo. Depth 25 = customer request, 50 = missed call, 75 = inbox, 100 = recap. Before v4: scroll depth of the panel |
| `pricing_viewed` | v4: the visitor tapped "See what it costs" after the recap. Before v4: the price block scrolled into view |
| `cta_clicked` | The checkout button inside the offer panel (purchase CTA) |
| `sales_page_viewed` | `/cleaning` pricing loaded with the attribution id |
| `sales_inquiry` | GoHighLevel booking or form completed on `/schedule-a-call` or `/contact-us` (relies on GHL's undocumented `postMessage`) |
| `checkout_started` | `/api/checkout` redirect |
| `payment_succeeded` | Stripe webhook |

## Offer UI version and source

Events from the preview carry `metadata.offer_ui_version` (`SMART_WEBSITE_UI_VERSION` in `lib/previews/offer-variant.ts`, currently `v4`) and, for offer interactions, `metadata.source`: `mobile_bar`, `desktop_card`, `end_section` or `offer_panel`. Rows recorded before the v2 deploy have no metadata and are the v1 widget. `checkout_started` gets the same fields from the `ui`/`src` query params.

Versioned events use the key `attribution:event:visitor:v2`, so a visitor first seen under v1 is recorded again under v2. The ops funnel strips the suffix and still counts each visitor once.

### v4: Smart Website demo

No price on the sticky bar, desktop card or end section. "See how it works" plays a short demo of the prospect's own site, then a recap, then the price on tap. Compare it with v2 (price on the bar) using `offer_opened` / `offer_impression` first, then `pricing_viewed` / `offer_opened`, then `checkout_started`.

## Internal traffic

Previews opened on `localhost` send no browser events.

Opening the ops console (after logging in) sets a signed, HttpOnly `elevaris_internal` cookie on `.elevaris.app` for 180 days. Preview events and `/api/checkout` from that browser are not recorded, including on `/p/...`. The marker grants no ops access. To exclude a phone, open the ops console on it once.

The login cookie itself (`elevaris_session`) plays no part in the counting; only the marker does.

## Environment

- Ops login: `/preview/login`, one password kept (hashed) by Supabase Auth. No environment variable needed. To set or reset it, run `node scripts/ops-login-link.mjs` and open the link it prints. `NEXT_PUBLIC_OPS_KEY` is no longer used to log in and can be removed.
- `OPS_SESSION_SECRET`: optional separate secret for signing the login cookie. Falls back to the Supabase service key. Changing it logs everyone out.
- `STRIPE_WEBHOOK_SECRET`: Stripe endpoint signing secret.
- `ONBOARDING_CALLBACK_SECRET`: shared secret for the onboarding app.

## Stripe

Register a webhook endpoint at `https://elevaris.app/api/stripe/webhook` for `checkout.session.completed`.
Only live-mode events (`livemode: true`) are recorded, once per Checkout Session id.

Checkout buttons now go through `https://elevaris.app/api/checkout?plan=launch|growth|accelerator&ref=<attribution-id>`, which stores `checkout_started` and forwards `client_reference_id` to the existing Stripe payment link.

Set the Stripe payment-link success URL to:

`https://onboarding.elevaris.app/?ref={CHECKOUT_SESSION_ID}`

The onboarding app should read the Checkout Session, recover `client_reference_id`, and carry that opaque id through onboarding. This repository does not control that Stripe dashboard setting.

## Onboarding completion

When onboarding finishes, the onboarding app should POST:

`https://elevaris.app/api/onboarding/completed`

Headers: `x-onboarding-secret: <ONBOARDING_CALLBACK_SECRET>`

Body: `{ "attributionId": "<opaque id>" }`

That records one `onboarding_completed` event. Payment remains authoritative from the Stripe webhook, not from the browser.

Exclude internal tests by prefixing attribution ids with `test_` or sending `x-elevaris-test: 1` on public event posts.
