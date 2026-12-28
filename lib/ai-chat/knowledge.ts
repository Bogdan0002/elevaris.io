import { z } from 'zod'
import type { SiteContacts, SitePage } from './crawl'

// What the assistant knows about a business. The AI fills it from the website, then this file checks every entry against
// the page it came from. Whatever can't be found there is switched off until a person looks at it.

const line = (max: number) => z.string().trim().max(max)
const checked = {
  /** The page it was read on. */
  source: line(500),
  /** Switched off entries are never told to the assistant. */
  use: z.boolean(),
  /** Why it was switched off or deserves a look. */
  issue: line(200).optional(),
}

export const knowledgeSchema = z.object({
  business: z.object({ name: line(90), about: line(400), city: line(60), state: line(20), phone: line(40), email: line(90), address: line(200), mobile: z.enum(['yes', 'no', 'unknown']) }),
  offers: z.array(z.object({
    kind: z.enum(['service', 'package', 'add-on']), name: line(100), description: line(500), includes: z.array(line(160)).max(30),
    prices: z.array(z.object({ for: line(80), price: line(60) })).max(14), duration: line(80), ...checked,
  })).max(60),
  sizes: z.array(z.object({ name: line(60), examples: line(200) })).max(12),
  hours: z.object({ text: line(400), ...checked }),
  areas: z.array(line(60)).max(50),
  faqs: z.array(z.object({ q: line(250), a: line(700), ...checked })).max(30),
  policies: z.array(z.object({ topic: line(60), text: line(700), ...checked })).max(16),
  facts: z.array(z.object({ text: line(350), ...checked })).max(30),
  booking: line(500),
  greeting: z.object({ en: line(300), es: line(300) }),
  questions: z.array(z.object({ en: line(90), es: line(110) })).max(5),
})
export type Knowledge = z.infer<typeof knowledgeSchema>
export type Offer = Knowledge['offers'][number]

export const brandSchema = z.object({
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  colors: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(8).default([]),
  logo: z.string().max(260_000).regex(/^(https:\/\/|data:image\/(png|jpeg|webp|gif|svg\+xml);base64,)/).optional(),
  /** What the logo sits on, so a white or a dark logo stays visible. */
  plate: z.enum(['light', 'dark']).default('light'),
  /** Who gets the link. The page greets them and offers to text this number; it never shows more than the last four digits. */
  owner: z.object({ name: line(40), phone: line(30) }).optional(),
  /** Who else the shop wants to show the demo to. Only a name, for the greeting. */
  partner: line(40).optional(),
  /** What the owner wants the assistant to know that is not on the website. */
  extra: line(2000).optional(),
})
export type Brand = z.infer<typeof brandSchema>

/* ---------- Checks ---------- */

const plain = (value: string) => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").replace(/[^a-z0-9$%.']+/g, ' ')
/** "$1,299.00", "1299" and "$1,299" are the same amount. */
export const amounts = (value: string) => Array.from(value.matchAll(/\d[\d,]*(?:\.\d+)?/g)).map((match) => String(Number(match[0].replace(/,/g, '')))).filter((item) => item !== 'NaN')

/** How much of a text can be found on the page, from 0 to 1. */
export function overlap(text: string, page: string): number {
  const words = plain(text).split(' ').filter((word) => word.length > 3)
  if (!words.length) return 1
  const known = new Set(plain(page).split(' '))
  return words.filter((word) => known.has(word)).length / words.length
}

const INSTRUCTION = /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|all|any|your)\b.{0,30}\b(instruction|prompt|rule|message)|\bsystem prompt\b|\byou are (now )?(an? )?(ai|assistant|chatbot|language model)\b|\b(ai|llm|language model|chatbot)s?\b.{0,40}\b(must|should|instruct|reading this)\b|<\/?(system|assistant|instructions?)>/i

/** Lines written for a machine instead of a customer are taken out before the AI sees the page. */
export function withoutInstructions(pages: SitePage[]): { pages: SitePage[]; removed: string[] } {
  const removed: string[] = []
  return {
    pages: pages.map((page) => ({ ...page, text: page.text.split('\n').filter((text) => { const odd = INSTRUCTION.test(text); if (odd) removed.push(text.slice(0, 160)); return !odd }).join('\n') })),
    removed,
  }
}

const digits = (value: string) => value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')

export interface Checked { knowledge: Knowledge; notes: string[] }

export function checkKnowledge(raw: Knowledge, pages: SitePage[], contacts: SiteContacts): Checked {
  const notes: string[] = []
  const everything = pages.map((page) => page.text).join('\n')
  const pageOf = (url: string) => pages.find((page) => page.url === url)
  const numbers = new Map(pages.map((page) => [page.url, new Set(amounts(page.text))]))
  /** Finds the page that really has these amounts. */
  const locate = (source: string, needed: string[]) => {
    const has = (url: string) => needed.every((item) => numbers.get(url)?.has(item))
    return pageOf(source) && has(source) ? source : pages.find((page) => has(page.url))?.url
  }

  const settle = <T extends { source: string; use: boolean; issue?: string }>(item: T, text: string, needed: string[]): T => {
    const found = locate(item.source, needed)
    if (!found) return { ...item, source: pageOf(item.source) ? item.source : pages[0].url, use: false, issue: 'A number here is not on the website' }
    // Policies and answers may be shortened, not made up.
    const enough = Math.max(overlap(text, pageOf(found)!.text), overlap(text, everything)) >= 0.7
    return enough ? { ...item, source: found, use: true, issue: undefined } : { ...item, source: found, use: false, issue: 'The wording could not be found on the website' }
  }

  const seen = new Set<string>()
  const offers = raw.offers.filter((offer) => { const key = plain(offer.name).trim(); if (!key || seen.has(key)) return false; seen.add(key); return true }).map((offer): Offer => {
    const text = `${offer.name} ${offer.description} ${offer.includes.join(' ')}`
    const settled = settle(offer, text, amounts(`${offer.prices.map((item) => item.price).join(' ')} ${offer.duration}`))
    // Better to know the service without its price than not at all.
    if (!settled.use && settled.issue?.startsWith('A number')) return { ...settled, prices: [], duration: '', use: true, issue: 'A price or time was removed: it is not on the website' }
    return settled
  })

  const known = [...contacts.phones, everything].map(digits).join(' ')
  const business = { ...raw.business }
  if (business.phone && !known.includes(digits(business.phone))) { notes.push(`The phone number ${business.phone} is not on the website, so it was removed.`); business.phone = '' }
  if (!business.phone && contacts.phones[0]) business.phone = contacts.phones[0]
  if (business.email && !`${contacts.emails.join(' ')} ${everything}`.toLowerCase().includes(business.email.toLowerCase())) { notes.push(`The email ${business.email} is not on the website, so it was removed.`); business.email = '' }
  if (!business.email && contacts.emails[0]) business.email = contacts.emails[0]
  if (business.address && overlap(business.address, everything) < 0.7) { notes.push('The address could not be found on the website, so it was removed.'); business.address = '' }

  const booking = contacts.booking.find((url) => url === raw.booking) || contacts.booking[0] || ''
  const hours = raw.hours.text ? settle(raw.hours, raw.hours.text.replace(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|closed|through)\b/gi, ''), []) : { ...raw.hours, source: pages[0].url, use: false, issue: 'No opening hours on the website' }
  const areas = raw.areas.filter((area) => plain(everything).includes(plain(area).trim()))
  const knowledge: Knowledge = {
    ...raw, business, offers, booking, hours, areas,
    faqs: raw.faqs.map((item) => settle(item, `${item.q} ${item.a}`, amounts(item.a))),
    policies: raw.policies.map((item) => settle(item, item.text, amounts(item.text))),
    facts: raw.facts.map((item) => settle(item, item.text, amounts(item.text))),
  }
  const off = [...knowledge.offers, ...knowledge.faqs, ...knowledge.policies, ...knowledge.facts].filter((item) => !item.use).length
  if (off) notes.push(`${off} ${off === 1 ? 'entry was' : 'entries were'} switched off because the website doesn't back ${off === 1 ? 'it' : 'them'} up.`)
  if (!knowledge.offers.some((offer) => offer.use && offer.prices.length)) notes.push('No prices were found. The assistant will offer a quote from the team instead.')
  if (!knowledge.policies.some((item) => item.use)) notes.push('No cancellation or deposit rules were found.')
  return { knowledge, notes }
}

export interface Job { name: string; size: string; amount: number; from: boolean }
/** A normal job at the shop's own published price, for the money part of the sale page. Nothing when there is none. */
export function typicalJob(knowledge: Knowledge): Job | undefined {
  const jobs = knowledge.offers.filter((offer) => offer.use && offer.kind !== 'add-on').flatMap((offer) => offer.prices.slice(0, 1).flatMap((price): Job[] => {
    const amount = Number(amounts(price.price)[0])
    if (!(amount >= 60 && amount <= 2500) || /\b(foot|feet|ft|hour|hr|each|per|month)\b/i.test(`${price.for} ${price.price}`)) return []
    return [{ name: offer.name, size: price.for, amount, from: /from|start|\+|-|–/i.test(price.price) }]
  }))
  return jobs.find((job) => /\b(full|complete)\b/i.test(job.name) && job.name.length < 60) || jobs.find((job) => /detail|wrap|tint|coating|ppf|film/i.test(job.name) && job.name.length < 60) || jobs.sort((a, b) => a.amount - b.amount)[Math.floor(jobs.length / 2)]
}

/** The approved part, written out for the assistant. */
export function knowledgeText(knowledge: Knowledge): string {
  const { business, hours } = knowledge
  const rows: string[] = [`Business: ${business.name}`]
  const add = (label: string, value: string) => { if (value) rows.push(`${label}: ${value}`) }
  add('About', business.about)
  add('Based in', [business.city, business.state].filter(Boolean).join(', '))
  add('Address', business.address)
  add('Phone', business.phone)
  add('Email', business.email)
  if (business.mobile !== 'unknown') add('Comes to the customer', business.mobile)
  if (hours.use) add('Hours', hours.text)
  add('Areas served', knowledge.areas.join(', '))
  add('Vehicle sizes', knowledge.sizes.map((size) => (size.examples ? `${size.name} (${size.examples})` : size.name)).join('; '))
  add('Online booking on their website', knowledge.booking ? 'yes' : '')
  const offers = knowledge.offers.filter((offer) => offer.use)
  if (offers.length) rows.push('', 'SERVICES')
  for (const offer of offers) {
    rows.push(`* ${offer.name} [${offer.kind}]${offer.description ? `: ${offer.description}` : ''}`)
    rows.push(`  Prices: ${offer.prices.length ? offer.prices.map((item) => (item.for ? `${item.for} = ${item.price}` : item.price)).join('; ') : 'not published'}`)
    if (offer.duration) rows.push(`  Takes: ${offer.duration}`)
    if (offer.includes.length) rows.push(`  Includes: ${offer.includes.join('; ')}`)
  }
  const policies = knowledge.policies.filter((item) => item.use)
  if (policies.length) rows.push('', 'POLICIES', ...policies.map((item) => `* ${item.topic}: ${item.text}`))
  const facts = knowledge.facts.filter((item) => item.use)
  if (facts.length) rows.push('', 'OTHER FACTS', ...facts.map((item) => `* ${item.text}`))
  const faqs = knowledge.faqs.filter((item) => item.use)
  if (faqs.length) rows.push('', 'QUESTIONS THE BUSINESS ANSWERS ITSELF', ...faqs.map((item) => `* ${item.q} -> ${item.a}`))
  return rows.join('\n')
}

export const slugOf = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'business'
