import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js'

export interface PhoneResult {
  original: string
  e164: string | null
  valid: boolean
  country: string | null
  national: string | null
}

/** Keep the typed value as text. Never coerce a phone number through Number(). */
export function normalizePhone(value: unknown, defaultCountry: CountryCode = 'US'): PhoneResult {
  const original = value == null ? '' : String(value).trim()
  if (!original) return { original: '', e164: null, valid: false, country: null, national: null }
  const parsed = parsePhoneNumberFromString(original, original.startsWith('+') ? undefined : defaultCountry)
  if (!parsed || !parsed.isValid()) {
    return { original, e164: null, valid: false, country: parsed?.country || null, national: null }
  }
  return {
    original,
    e164: parsed.number,
    valid: true,
    country: parsed.country || null,
    national: parsed.formatNational(),
  }
}

export function digitsOnly(value: string | null | undefined): string {
  return String(value || '').replace(/\D/g, '')
}

export function formatPhoneCopy(original: string | null | undefined, e164: string | null | undefined, format: 'e164' | 'digits' | 'original'): string {
  if (format === 'original') return original || e164 || ''
  if (format === 'digits') return digitsOnly(e164 || original)
  return e164 || original || ''
}
