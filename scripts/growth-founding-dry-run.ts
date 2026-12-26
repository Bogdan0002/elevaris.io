import { publicRemaining, type FoundingLedgerRow } from '../lib/growth/founding'

// Dry run only. This script never writes to Stripe, Supabase, or HighLevel.
const fixture: FoundingLedgerRow[] = []

console.log(JSON.stringify({
  mode: 'dry-run',
  productionReads: false,
  productionWrites: false,
  verifiedAwards: 0,
  remainingPublicCount: publicRemaining(fixture),
  note: 'No live payments were reconciled. Do not publish a remaining-spots count until eligible paid businesses are verified by stable business identity.',
  activationRequired: [
    'Owner confirms founding price, $199 future price, and rate-lock wording.',
    'Apply supabase/migrations/006_growth_founding.sql in a non-production project first.',
    'Reconcile prior live payments with a separately authorized idempotent backfill.',
    'Keep checkout on the current $99 launch link until that review is complete.',
  ],
}, null, 2))
