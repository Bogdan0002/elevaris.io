import type { MatchCandidate, MatchResult, NormalizedLead } from './types'

const same = (left?: string | null, right?: string | null) => Boolean(left && right && left.trim().toLowerCase() === right.trim().toLowerCase())

function nameClose(left: string, right: string): boolean {
  const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  return clean(left) === clean(right)
}

/** Prefer exact identifiers. Ambiguous shared phones or domains are never auto-merged. */
export function matchLead(incoming: NormalizedLead, existing: MatchCandidate[]): MatchResult {
  if (incoming.placeId) {
    const hit = existing.find((row) => row.placeId && row.placeId === incoming.placeId)
    if (hit) return { kind: 'place_id', leadId: hit.id, reason: 'Same Google Place ID' }
  }

  const source = incoming.source || ''
  const external = incoming.externalIds || {}
  for (const [namespace, value] of Object.entries(external)) {
    if (!value) continue
    const hit = existing.find((row) => row.source === source && row.externalIds?.[namespace] === value)
    if (hit) return { kind: 'external_id', leadId: hit.id, reason: `Same ${namespace} in ${source || 'this source'}` }
  }

  if (incoming.phoneE164) {
    const phoneHits = existing.filter((row) => row.phoneE164 === incoming.phoneE164)
    if (phoneHits.length === 1) {
      const hit = phoneHits[0]
      const locationConflict = (incoming.city && hit.city && !same(incoming.city, hit.city)) || (incoming.stateCode && hit.stateCode && !same(incoming.stateCode, hit.stateCode))
      const nameConflict = hit.businessName && incoming.businessName && !nameClose(hit.businessName, incoming.businessName)
      if (locationConflict && nameConflict) {
        return { kind: 'ambiguous', leadId: hit.id, reason: 'Same phone, different business name and location' }
      }
      if (nameConflict && !same(incoming.city, hit.city)) {
        return { kind: 'ambiguous', leadId: hit.id, reason: 'Same phone, different business name' }
      }
      return { kind: 'phone', leadId: hit.id, reason: 'Same normalized phone number' }
    }
    if (phoneHits.length > 1) return { kind: 'ambiguous', reason: 'Several existing leads share this phone number' }
  }

  if (incoming.websiteDomain) {
    const domainHits = existing.filter((row) => row.websiteDomain === incoming.websiteDomain)
    const located = domainHits.filter((row) => same(row.businessName, incoming.businessName) || (same(row.city, incoming.city) && same(row.stateCode, incoming.stateCode)))
    if (located.length === 1 && nameClose(located[0].businessName, incoming.businessName)) {
      return { kind: 'domain', leadId: located[0].id, reason: 'Same website domain and business' }
    }
    if (domainHits.length) return { kind: 'ambiguous', leadId: domainHits[0].id, reason: 'Website domain is shared or the business does not clearly match' }
  }

  if (incoming.businessName && incoming.address) {
    const hits = existing.filter((row) => nameClose(row.businessName, incoming.businessName) && same(row.address, incoming.address))
    if (hits.length === 1) return { kind: 'name_address', leadId: hits[0].id, reason: 'Same business name and address' }
    if (hits.length > 1) return { kind: 'ambiguous', reason: 'Several leads share this name and address' }
  }

  return { kind: 'none', reason: 'No existing lead matched' }
}
