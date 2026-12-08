# Preview funnel hooks outside this repository

Apply `supabase/migrations/002_preview_events.sql` and `003_funnel_events.sql` before using attribution.

## Funnel events

Each event is stored once per attribution id and browser (`elevaris_vid` in localStorage), so counts are unique visitors. The ops preview list shows them in the Funnel column.

| Event | Fired when |
| --- | --- |
| `preview_viewed` | The preview stayed visible for 3 seconds (filters link-unfurl bots) |
| `preview_engaged` | 30 seconds visible or scrolled halfway |
| `offer_opened` | The visitor opened the $99 offer panel (mobile sheet or desktop pill) |
| `cta_clicked` | "Get my website live" clicked |
| `sales_page_viewed` | `/cleaning` pricing loaded with the attribution id |
| `sales_inquiry` | GoHighLevel booking or form completed on `/schedule-a-call` or `/contact-us` (relies on GHL's undocumented `postMessage`) |
| `checkout_started` | `/api/checkout` redirect |
| `payment_succeeded` | Stripe webhook |

Visits from a browser holding a valid `elevaris_ops` cookie are not recorded for non-preview paths.
Prospect preview pages (`/p/...`) are always counted so ops testing does not zero out funnel stats.
The ops session cookie is scoped to `/preview` only (not `/`), so it is not sent to `/api/preview-events`.

## Environment

- `OPS_ACCESS_KEY` or `NEXT_PUBLIC_OPS_KEY`: shared ops login. Visiting `/preview?key=...` sets an HttpOnly `elevaris_ops` cookie.
- `OPS_SESSION_SECRET`: optional separate signing secret. Falls back to the ops key.
- `STRIPE_WEBHOOK_SECRET`: Stripe endpoint signing secret.
- `ONBOARDING_CALLBACK_SECRET`: shared secret for the onboarding app.

## Stripe

Register a webhook endpoint at `https://elevaris.app/api/stripe/webhook` for `checkout.session.completed`.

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
