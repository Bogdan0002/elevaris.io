import { claimsIn } from '@/lib/previews/site/build'
import type { TradeKey } from '@/lib/previews/site/trades'

export interface OnlineFact { what: string; value: string; source: string }

export interface ShopFacts {
  trade: TradeKey | 'none'
  name: string
  city: string
  state: string
  phone: string
  address?: string
  email?: string
  hours?: string
  rating?: number
  reviewCount?: number
  placeId?: string
  profileUrl?: string
  mobile: boolean
  services: string[]
  notOffered: string[]
  mustShow: string[]
  towns: string[]
  different?: string
  brandColor?: string
  /** Lines that allow words like "family owned", each with where it was read. */
  verified: string[]
  /** Cleaners with light pages can have the playful page (v2). Chosen by the operator, never by the AI. */
  style?: 'playful'
  online: OnlineFact[]
  conflicts: string[]
  /** What the operator has to look at: a phone number that came from the web, a missing city. */
  notes: string[]
}

const digits = (value: unknown) => String(value ?? '').replace(/\D/g, '').slice(-10)
const line = (value: unknown, max: number) => (typeof value === 'string' && value.trim() ? value.replace(/\s+/g, ' ').trim().slice(0, max) : undefined)
const lines = (value: unknown, count: number, max: number) => Array.from(new Set((Array.isArray(value) ? value : []).flatMap((item) => line(item, max) || []))).slice(0, count)
const squash = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')

/**
 * The AI reads, this decides. A fact that has to be right (address, hours, stars) goes on the page only when the
 * operator pasted it. What was found online is shown next to it with a link, and the operator can take it over.
 */
export function settleFacts(raw: Record<string, unknown>, text: string): ShopFacts {
  const pasted = squash(text)
  const inText = (value?: string) => (value && pasted.includes(squash(value)) ? value : undefined)
  const notes: string[] = []
  const numbers = (text.match(/(?:\+?1[\s.-]*)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}/g) || []).map(digits)

  let phone = digits(raw.phone)
  if (numbers.length && !numbers.includes(phone)) phone = numbers[0]
  else if (!numbers.length && phone.length === 10) notes.push('The phone number was found online. Check it.')
  if (phone.length !== 10) { phone = ''; notes.push('No phone number yet.') }

  const online = (Array.isArray(raw.online) ? raw.online : []).flatMap((item): OnlineFact[] => {
    const entry = item as Partial<OnlineFact>
    const value = line(entry.value, 300)
    return value && entry.what && /^https?:\/\//.test(entry.source || '') && !(['address', 'phone', 'email'].includes(entry.what) && (inText(value) || numbers.includes(digits(value)))) ? [{ what: entry.what, value, source: entry.source!.slice(0, 400) }] : []
  }).slice(0, 20)

  const rating = typeof raw.rating === 'number' && raw.rating >= 1 && raw.rating <= 5 && text.includes(String(raw.rating)) ? raw.rating : undefined
  const count = typeof raw.reviewCount === 'number' && raw.reviewCount > 0 && text.replace(/,/g, '').includes(String(raw.reviewCount)) ? Math.round(raw.reviewCount) : undefined
  const address = line(raw.address, 120)
  const street = address?.split(',')[0]
  const state = line(raw.state, 2)?.toUpperCase() || ''
  const city = line(raw.city, 40) || ''
  if (!city || !/^[A-Z]{2}$/.test(state)) notes.push('City or state is missing.')
  else if (!inText(city)) notes.push('The city was found online. Check it.')

  // "Hours: call" is not opening hours, and hours nobody pasted don't go on the page.
  const hours = line(raw.hours, 300)
  const hoursPasted = hours && /\d|24/.test(hours) && (hours.match(/\d+/g) || []).every((number) => text.includes(number))

  const sentences = text.split(/[\n.!?;•]+/).map((item) => item.trim()).filter(Boolean)
  // A claim read online may belong to another business at that address, so only pasted ones count.
  const verified = sentences.filter((item) => claimsIn(item).some((word) => !/^(best|#1|number one|top.rated|5.star|five.star|cheapest|lowest price)$/i.test(word)) && !/\b(not?|don['’]?t|doesn['’]?t|isn['’]?t|never|without|avoid)\b/i.test(item)).map((item) => `Pasted: ${item.slice(0, 160)}`).slice(0, 12)

  return {
    trade: raw.trade as ShopFacts['trade'],
    name: line(raw.name, 60) || '',
    city, state,
    phone: phone && `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6)}`,
    address: inText(street) ? address : undefined,
    email: inText(line(raw.email, 80)),
    hours: hoursPasted ? hours : undefined,
    rating: rating && count ? rating : undefined,
    reviewCount: rating && count ? count : undefined,
    placeId: text.match(/ChIJ[\w-]{20,}/)?.[0],
    profileUrl: text.match(/https:\/\/www\.google\.com\/maps\/[^\s"'<>]+/)?.[0],
    mobile: raw.mobile === true,
    services: lines(raw.services, 20, 60),
    notOffered: lines(raw.notOffered, 12, 40),
    mustShow: lines(raw.mustShow, 4, 40).filter((item) => inText(item)),
    towns: lines(raw.towns, 8, 40).map((item) => item.replace(/,.*$/, '').trim()),
    different: line(raw.different, 300),
    brandColor: typeof raw.brandColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.brandColor) ? raw.brandColor : undefined,
    verified, online,
    conflicts: lines(raw.conflicts, 6, 240),
    notes,
  }
}
