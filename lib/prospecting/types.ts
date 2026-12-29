export type TriState = 'yes' | 'no' | 'unknown' | null

export type CallOutcome =
  | 'no_answer'
  | 'voicemail'
  | 'busy'
  | 'answered'
  | 'gatekeeper'
  | 'wrong_number'
  | 'disconnected'
  | 'invalid_number'
  | 'callback_requested'
  | 'not_interested'
  | 'interested'
  | 'do_not_contact'

export interface CallFacts {
  attempted: boolean
  connectedHuman: boolean
  decisionMaker: boolean
  conversationStarted: boolean
  pitchDelivered: boolean
  priceDiscussed: boolean
  demoOffered: boolean
  demoAccepted: boolean
  demoCreated: boolean
  demoSent: boolean
  smsSent: boolean
  followUpScheduled: boolean
  positiveInterest: boolean
  negativeResponse: boolean
  objectionReceived: boolean
  customerWon: boolean
}

export interface LeadInput {
  businessName: string
  alternativeName?: string | null
  industry?: string | null
  category?: string | null
  additionalCategories?: string[]
  description?: string | null
  placeId?: string | null
  googleMapsUrl?: string | null
  googleProfileUrl?: string | null
  externalIds?: Record<string, string>
  source?: string | null
  importReference?: string | null
  phoneOriginal?: string | null
  email?: string | null
  websiteUrl?: string | null
  facebookUrl?: string | null
  instagramUrl?: string | null
  linkedinUrl?: string | null
  address?: string | null
  city?: string | null
  state?: string | null
  stateCode?: string | null
  postalCode?: string | null
  country?: string | null
  latitude?: number | null
  longitude?: number | null
  timezone?: string | null
  googleRating?: number | null
  googleReviewCount?: number | null
  operatingStatus?: string | null
  businessHours?: unknown
  ownerName?: string | null
  notes?: string | null
  metadata?: Record<string, unknown>
}

export interface NormalizedLead extends LeadInput {
  phoneE164: string | null
  phoneValid: boolean | null
  websiteDomain: string | null
  websiteType: string | null
  timezone: string | null
  timezoneSource: string | null
  timezoneConfidence: string | null
  invalidNumber: boolean
}

export interface MatchCandidate {
  id: string
  businessName: string
  placeId?: string | null
  phoneE164?: string | null
  websiteDomain?: string | null
  city?: string | null
  stateCode?: string | null
  address?: string | null
  source?: string | null
  externalIds?: Record<string, string> | null
}

export type MatchKind = 'place_id' | 'external_id' | 'phone' | 'domain' | 'name_address' | 'ambiguous' | 'none'

export interface MatchResult {
  kind: MatchKind
  leadId?: string
  reason: string
}

export interface AnalyticsInteraction {
  id: string
  leadId: string
  campaignId?: string | null
  sessionId?: string | null
  opportunityId?: string | null
  occurredAt: string
  interactionType: string
  direction?: string | null
  outcome?: string | null
  attempted: boolean
  connectedHuman: boolean
  decisionMaker: boolean
  conversationStarted: boolean
  pitchDelivered: boolean
  demoOffered: boolean
  demoAccepted: boolean
  demoCreated: boolean
  demoSent: boolean
  smsSent: boolean
  positiveInterest: boolean
  negativeResponse: boolean
  customerWon: boolean
  productId?: string | null
  scriptId?: string | null
  voided?: boolean
  durationSeconds?: number | null
}

export interface AnalyticsOpportunity {
  id: string
  leadId: string
  productId?: string | null
  status: string
  payingMrr?: number | null
  committedMrr?: number | null
  currency?: string | null
  saleAt?: string | null
  firstPaidAt?: string | null
}

export interface QueueLead {
  id: string
  doNotContact: boolean
  invalidNumber: boolean
  existingCustomer: boolean
  archived: boolean
  phoneE164: string | null
  callAttempts: number
  lastContactedAt: string | null
  nextFollowUpAt: string | null
  timezone: string | null
  businessHours: unknown
  priority: string
  googleReviewCount: number | null
  googleRating: number | null
  estimatedMonthlyTraffic: number | null
  city: string | null
  stateCode: string | null
}
