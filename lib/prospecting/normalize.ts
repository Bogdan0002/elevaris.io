import { classifyWebsite } from './classify'
import { mappedValue, type LeadField } from './mapping'
import { normalizePhone } from './phone'
import { resolveTimezone } from './timezone'
import type { LeadInput, NormalizedLead } from './types'
import { safeHttpUrl, websiteDomain } from './urls'

const STATE_CODES: Record<string, string> = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT',
  delaware: 'DE', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA',
  kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI',
  minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH',
  'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH',
  oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD',
  tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV',
  wisconsin: 'WI', wyoming: 'WY', 'district of columbia': 'DC',
}

export function stateCodeOf(state?: string | null, code?: string | null): string | null {
  const raw = (code || state || '').trim()
  if (!raw) return null
  if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase()
  return STATE_CODES[raw.toLowerCase()] || null
}

function numberOrNull(value: string): number | null {
  if (!value) return null
  const parsed = Number(value.replace(/,/g, ''))
  return Number.isFinite(parsed) ? parsed : null
}

export function leadFromMappedRow(row: Record<string, string>, mapping: Record<string, string>, source = 'csv'): { lead?: NormalizedLead; error?: string; unmapped: Record<string, string> } {
  const read = (field: LeadField) => mappedValue(row, mapping, field)
  const businessName = read('businessName')
  if (!businessName) return { error: 'Business name is missing', unmapped: {} }
  const phone = normalizePhone(read('phone'))
  const website = safeHttpUrl(read('website') || read('domain'))
  const domain = websiteDomain(website || read('domain'))
  const stateCode = stateCodeOf(read('state'), read('stateCode'))
  const latitude = numberOrNull(read('latitude'))
  const longitude = numberOrNull(read('longitude'))
  const zone = resolveTimezone({ timezone: read('timezone'), latitude, longitude, stateCode, phoneE164: phone.e164 })
  const googleId = read('googleId')
  const placeId = read('placeId')
  const unmapped: Record<string, string> = {}
  for (const [header, value] of Object.entries(row)) {
    if ((!mapping[header] || mapping[header] === 'ignore') && value) unmapped[header] = value
  }
  const lead: NormalizedLead = {
    businessName,
    industry: read('industry') || read('category') || null,
    category: read('category') || null,
    additionalCategories: read('additionalCategories') ? read('additionalCategories').split(/[|,]/).map((item) => item.trim()).filter(Boolean) : [],
    description: read('description') || null,
    placeId: placeId || null,
    googleMapsUrl: safeHttpUrl(read('googleMapsUrl')),
    externalIds: googleId ? { google_id: googleId } : {},
    source,
    phoneOriginal: phone.original || null,
    phoneE164: phone.e164,
    phoneValid: read('phone') ? phone.valid : null,
    email: read('email') || null,
    websiteUrl: website,
    websiteDomain: domain,
    websiteType: classifyWebsite(website, domain),
    facebookUrl: safeHttpUrl(read('facebook')),
    instagramUrl: safeHttpUrl(read('instagram')),
    linkedinUrl: safeHttpUrl(read('linkedin')),
    address: read('address') || read('street') || null,
    city: read('city') || null,
    state: read('state') || stateCode,
    stateCode,
    postalCode: read('postalCode') || null,
    country: read('country') || 'US',
    latitude,
    longitude,
    timezone: zone.timezone,
    timezoneSource: zone.source,
    timezoneConfidence: zone.confidence,
    googleRating: numberOrNull(read('googleRating')),
    googleReviewCount: numberOrNull(read('googleReviewCount')),
    operatingStatus: read('operatingStatus') || null,
    businessHours: read('businessHours') || null,
    ownerName: read('ownerName') || null,
    metadata: unmapped,
    invalidNumber: Boolean(read('phone') && !phone.valid),
  }
  return { lead, unmapped }
}

export function normalizeLeadInput(input: LeadInput): NormalizedLead {
  const phone = normalizePhone(input.phoneOriginal)
  const website = safeHttpUrl(input.websiteUrl)
  const domain = websiteDomain(website)
  const stateCode = stateCodeOf(input.state, input.stateCode)
  const zone = resolveTimezone({
    timezone: input.timezone, latitude: input.latitude, longitude: input.longitude, stateCode, phoneE164: phone.e164,
  })
  return {
    ...input,
    businessName: input.businessName.trim(),
    phoneOriginal: phone.original || input.phoneOriginal || null,
    phoneE164: phone.e164,
    phoneValid: input.phoneOriginal ? phone.valid : null,
    websiteUrl: website,
    websiteDomain: domain,
    websiteType: classifyWebsite(website, domain),
    googleMapsUrl: safeHttpUrl(input.googleMapsUrl),
    facebookUrl: safeHttpUrl(input.facebookUrl),
    instagramUrl: safeHttpUrl(input.instagramUrl),
    linkedinUrl: safeHttpUrl(input.linkedinUrl),
    stateCode,
    timezone: zone.timezone,
    timezoneSource: zone.source,
    timezoneConfidence: zone.confidence,
    invalidNumber: Boolean(input.phoneOriginal && !phone.valid),
  }
}
