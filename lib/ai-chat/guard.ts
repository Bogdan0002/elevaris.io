import { datesFit, type Today } from './dates'
import { amounts, knowledgeText, type Knowledge } from './knowledge'

// The last check before a visitor sees a sentence. The AI is told not to make things up; this makes sure of it for
// everything that costs a business money or trust: prices, percentages, warranties, times, phone numbers, links and bookings.

export type Language = 'en' | 'es'

const FALLBACK: Record<Language, { price: string; other: string }> = {
  en: { price: 'The team will confirm the exact price for you.', other: 'The team will confirm that for you.' },
  es: { price: 'El equipo le confirmará el precio exacto.', other: 'El equipo se lo confirmará.' },
}

/** Counts everyday Spanish words, because short sentences often come without an accent. */
export const soundsSpanish = (text: string) => /[¿¡ñ]/.test(text) || (text.toLowerCase().match(/\b(?:el|la|los|las|que|para|su|una?|con|por|es|está|puede|equipo|precio|gracias|hola|cuánto|cuanto|quiero|mi)\b/g) || []).length >= 2

const MONEY = /(?:\$|usd\s?|us\$\s?)\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:dollars?|bucks|usd|d[oó]lares)/gi
const PERCENT = /\d+(?:\.\d+)?\s?(?:%|percent|por ?ciento)/gi
const SPAN = /(\d+(?:\.\d+)?)\s?(?:-|–|to|a|or|o)?\s?(\d+(?:\.\d+)?)?[\s-]?(years?|yrs?|a[ñn]os?|months?|mes(?:es)?|weeks?|semanas?|days?|d[ií]as?|hours?|hrs?|horas?|minutes?|mins?|minutos?|miles?|millas?)\b/gi
const PHONE = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}|\b\d{10}\b/g
const LINK = /https?:\/\/\S+|\bwww\.\S+|\b[a-z0-9-]+\.(?:com|net|org|io|app|biz|co|us|site)\b\S*/gi
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/gi
const BOOKED = /\b(?:you(?:'re| are)|you(?:'ve| have) been|it(?:'s| is)|that(?:'s| is)|appointment is|we(?:'ve| have)|i(?:'ve| have))\s(?:now |all |just )?(?:booked|confirmed|scheduled|reserved|all set for)\b|\bwe(?:'ve| have| do have)\s(?:an? |some )?(?:opening|availability|slot|spot)s?\b|\bis (?:available|open) (?:on|at|this|next)\b|\b(?:su cita|ya) (?:está|queda|quedó) (?:confirmada|agendada|reservada)|\bhe (?:reservado|agendado)|\btenemos (?:disponibilidad|un espacio|cupo)/i
const PROMISE = /\bguarante[ed]|\bgarantiz|\bgarantía|\bwarrant/i
const UNSURE = /\b(?:not|no|n't|can't|cannot|isn't|don't|doesn't|once|confirm\b|check\b|whether|if|ask|si|sin|confirmar|confirme)\b|n't\b/i

const REFUSING = /\b(?:can't|cannot|can not|don't|doesn't|isn't|not|unable|no (?:puedo|podemos|ofrecemos|tenemos|es|figura|aparece))\b/i
const AGREEING = /\b(?:problem|problema|fine|works|deal|sure|yes|okay|ok|sí|claro|bien)\b/i

const unit = (value: string) => {
  const word = value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  return /^(y|an)/.test(word) ? 'year' : /^(month|mes)/.test(word) ? 'month' : /^(w|s)/.test(word) ? 'week' : /^d/.test(word) ? 'day' : /^h/.test(word) ? 'hour' : /^min/.test(word) ? 'minute' : 'mile'
}
const spans = (value: string) => Array.from(value.matchAll(SPAN)).flatMap((match) => [match[1], match[2]].filter(Boolean).map((number) => `${Number(number)} ${unit(match[3])}`))
const found = (pattern: RegExp, value: string) => Array.from(value.matchAll(pattern)).map((match) => match[0])
const digits = (value: string) => value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')
const simple = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export interface Guard {
  /** Undefined when the sentence is fine, otherwise what is wrong with it. */
  problem(sentence: string): string | undefined
}

export function makeGuard(knowledge: Knowledge, visitorSaid: string, today?: Today): Guard {
  const known = knowledgeText(knowledge)
  const offers = knowledge.offers.filter((offer) => offer.use)
  const money = new Set(amounts([...offers.map((offer) => offer.prices.map((item) => item.price).join(' ')), ...found(MONEY, known)].join(' ')))
  const asked = new Set(amounts(visitorSaid))
  const percent = new Set(found(PERCENT, known).flatMap(amounts))
  const time = new Set([...spans(known), ...spans(visitorSaid)])
  const phones = new Set([known, visitorSaid].flatMap((text) => found(PHONE, text)).map(digits))
  const promises = PROMISE.test(known)
  // Amounts that aren't tied to one offer, like a deposit or a travel fee.
  // Add-ons count too: they are often named next to the main service, and in Spanish by another name.
  const general = new Set(amounts([...found(MONEY, known.split('\n').filter((row) => !row.startsWith('  Prices:')).join('\n')), ...offers.filter((offer) => offer.kind === 'add-on').flatMap((offer) => offer.prices.map((item) => item.price))].join(' ')))
  const named = offers.filter((offer) => offer.kind !== 'add-on' && offer.prices.length).map((offer) => ({ name: simple(offer.name), money: new Set(amounts(offer.prices.map((item) => item.price).join(' '))) })).filter((offer) => offer.name.length > 5).sort((a, b) => b.name.length - a.name.length)

  return {
    problem(written) {
      const sentence = written.replace(/[’‘]/g, "'")
      // Turning down the customer's own number is fine. Agreeing to it isn't.
      const refusing = REFUSING.test(sentence) && !AGREEING.test(sentence)
      const said = found(MONEY, sentence).flatMap(amounts).filter((amount) => !(refusing && asked.has(amount) && !money.has(amount)))
      if (said.some((amount) => !money.has(amount))) return 'price'
      if (said.length) {
        // A real price next to the wrong service is just as wrong.
        let rest = ` ${simple(sentence)} `
        const here = named.filter((offer) => { const hit = rest.includes(` ${offer.name} `); if (hit) rest = rest.replace(` ${offer.name} `, ' '); return hit })
        if (here.length && said.some((amount) => !general.has(amount) && !here.some((offer) => offer.money.has(amount)))) return 'price of another service'
      }
      if (today && !datesFit(sentence, today)) return 'date'
      if (found(PERCENT, sentence).flatMap(amounts).some((amount) => !percent.has(amount))) return 'percentage'
      if (spans(sentence).some((item) => !time.has(item))) return 'time'
      if (found(PHONE, sentence).some((phone) => !phones.has(digits(phone)))) return 'phone'
      if (found(EMAIL, sentence).some((mail) => !known.toLowerCase().includes(mail.toLowerCase().replace(/[.,]$/, '')))) return 'email'
      if (found(LINK, sentence.replace(EMAIL, '')).length) return 'link'
      if (BOOKED.test(sentence) && !UNSURE.test(sentence)) return 'booking'
      if (PROMISE.test(sentence) && !promises && !UNSURE.test(sentence)) return 'guarantee'
      return undefined
    },
  }
}

/** Takes the reply as it is being written and hands out whole sentences that passed. */
export class SentenceGate {
  private rest = ''
  private replaced = false
  blocked: string[] = []

  constructor(private guard: Guard, private language: () => Language) {}

  private pass(sentence: string): string {
    if (!sentence.trim()) return sentence
    const problem = this.guard.problem(sentence)
    if (!problem) return sentence
    this.blocked.push(problem)
    if (this.replaced) return ''
    this.replaced = true
    return `${FALLBACK[this.language()][problem.startsWith('price') ? 'price' : 'other']} `
  }

  push(text: string): string {
    this.rest += text
    let out = ''
    for (let match = /[.!?](?=\s)\s+|\n+/.exec(this.rest); match; match = /[.!?](?=\s)\s+|\n+/.exec(this.rest)) {
      const end = match.index + match[0].length
      out += this.pass(this.rest.slice(0, end))
      this.rest = this.rest.slice(end)
    }
    return out
  }

  end(): string {
    const last = this.pass(this.rest)
    this.rest = ''
    return last
  }
}

/** Reads the "reply" text out of JSON that is still arriving. */
export function partialReply(json: string): string {
  const start = /^\s*\{\s*"reply"\s*:\s*"/.exec(json)
  if (!start) return ''
  let end = start[0].length
  while (end < json.length && json[end] !== '"') end += json[end] === '\\' ? (json[end + 1] === 'u' ? 6 : 2) : 1
  let part = json.slice(start[0].length, Math.min(end, json.length))
  // Never cut an escape such as \n or \u00f1 in half.
  part = part.replace(/\\(?:u[0-9a-f]{0,3})?$/i, (tail, at: number) => ((/\\*$/.exec(part.slice(0, at))![0].length % 2) ? tail : ''))
  try { return JSON.parse(`"${part}"`) as string } catch { return '' }
}
