export const LEAD_FIELDS = [
  'businessName', 'alternativeName', 'industry', 'category', 'additionalCategories', 'description',
  'placeId', 'googleId', 'googleMapsUrl', 'googleProfileUrl', 'phone', 'email', 'website', 'domain',
  'facebook', 'instagram', 'linkedin', 'address', 'street', 'city', 'state', 'stateCode', 'postalCode',
  'country', 'latitude', 'longitude', 'timezone', 'googleRating', 'googleReviewCount', 'operatingStatus',
  'businessHours', 'ownerName', 'ignore',
] as const

export type LeadField = typeof LEAD_FIELDS[number]

const ALIASES: Record<string, LeadField> = {
  name: 'businessName',
  business_name: 'businessName',
  business: 'businessName',
  title: 'businessName',
  company: 'businessName',
  phone: 'phone',
  phone_number: 'phone',
  phone_1: 'phone',
  telephone: 'phone',
  site: 'website',
  website: 'website',
  url: 'website',
  domain: 'domain',
  address: 'address',
  full_address: 'address',
  street: 'street',
  street_address: 'address',
  city: 'city',
  state: 'state',
  state_code: 'stateCode',
  region: 'state',
  postal_code: 'postalCode',
  zip: 'postalCode',
  zip_code: 'postalCode',
  country: 'country',
  country_code: 'country',
  rating: 'googleRating',
  reviews: 'googleReviewCount',
  reviews_count: 'googleReviewCount',
  review_count: 'googleReviewCount',
  type: 'category',
  category: 'category',
  subtypes: 'additionalCategories',
  categories: 'additionalCategories',
  place_id: 'placeId',
  google_id: 'googleId',
  location_link: 'googleMapsUrl',
  google_maps_url: 'googleMapsUrl',
  business_status: 'operatingStatus',
  email: 'email',
  email_1: 'email',
  facebook: 'facebook',
  instagram: 'instagram',
  linkedin: 'linkedin',
  latitude: 'latitude',
  longitude: 'longitude',
  lat: 'latitude',
  lng: 'longitude',
  time_zone: 'timezone',
  timezone: 'timezone',
  working_hours: 'businessHours',
  hours: 'businessHours',
  description: 'description',
  owner: 'ownerName',
  owner_name: 'ownerName',
}

export function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, '_')
}

export function autoMapHeaders(headers: string[]): Record<string, LeadField> {
  const mapping: Record<string, LeadField> = {}
  const used = new Set<LeadField>()
  for (const header of headers) {
    const field = ALIASES[normalizeHeader(header)]
    if (field && field !== 'ignore' && !used.has(field)) {
      mapping[header] = field
      used.add(field)
    } else mapping[header] = 'ignore'
  }
  return mapping
}

export function mappedValue(row: Record<string, string>, mapping: Record<string, string>, field: LeadField): string {
  const header = Object.keys(mapping).find((key) => mapping[key] === field)
  return header ? String(row[header] || '').trim() : ''
}
