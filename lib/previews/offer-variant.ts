export type OfferVariant = 'a' | 'b'

export const OFFER_VARIANT_UI: Record<OfferVariant, 'v2' | 'v3'> = {
  a: 'v2',
  b: 'v3',
}

/** Stable 32-bit hash so the same preview always lands in the same experience. */
export function hashAttribution(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function offerVariantFor(attributionId?: string | null, override?: string | null, assigned?: string | null): OfferVariant {
  if (override === 'a' || override === 'b') return override
  if (assigned === 'a' || assigned === 'b') return assigned
  if (!attributionId) return 'a'
  return hashAttribution(attributionId) % 2 === 0 ? 'a' : 'b'
}

export function offerUiVersion(variant: OfferVariant): 'v2' | 'v3' {
  return OFFER_VARIANT_UI[variant]
}

export function variantFromUiVersion(version?: string | null): OfferVariant | null {
  if (version === 'v3') return 'b'
  if (version === 'v2' || version === 'v1') return 'a'
  return null
}

export function readOfferOverride(search: string): OfferVariant | null {
  const value = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('offer')
  return value === 'a' || value === 'b' ? value : null
}
