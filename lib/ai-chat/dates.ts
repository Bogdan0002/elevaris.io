// "Saturday, Dec 31" is worse than no date when Saturday is January 2. The AI gets a calendar, and this checks what it made of it.

const DAYS = [['sunday', 'domingo'], ['monday', 'lunes'], ['tuesday', 'martes'], ['wednesday', 'miercoles'], ['thursday', 'jueves'], ['friday', 'viernes'], ['saturday', 'sabado']]
const MONTHS = [['jan', 'ene'], ['feb'], ['mar'], ['apr', 'abr'], ['may'], ['jun'], ['jul'], ['aug', 'ago'], ['sep'], ['oct'], ['nov'], ['dec', 'dic']]
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|ene|abr|ago|dic)[a-z]*\\.?'
const DAY = `(${DAYS.flat().join('|')})`
const PATTERNS = [new RegExp(`\\b${DAY}\\b[^.!?\\d]{0,14}\\b${MONTH} (\\d{1,2})\\b`, 'g'), new RegExp(`\\b${DAY}\\b[^.!?\\d]{0,10}\\b(\\d{1,2}) de ${MONTH}`, 'g')]

const plain = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')

/** `soon`: the customer named no later day, so "Saturday" can only be the next one. */
export interface Today { year: number; month: number; day: number; soon?: boolean }
export function todayIn(timeZone: string, now = new Date()): Today {
  const [year, month, day] = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now).split('-').map(Number)
  return { year, month: month - 1, day }
}

const LATER = new RegExp(`\\b(next|weeks?|after|later|following|months?|proxim[oa]s?|semanas?|siguiente|que viene|despues|mes|${MONTH}|(the|el) \\d{1,2}|\\d{1,2}(st|nd|rd|th)|\\d{1,2}[/.]\\d{1,2})\\b`)
export const wantsSoon = (visitorSaid: string) => !LATER.test(plain(visitorSaid))

/** Today and the seven days a plain "Saturday" can mean, then the week after that. */
export function calendar(today: Today): string {
  const write = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric' })
  const list = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => write.format(Date.UTC(today.year, today.month, today.day + from + index))).join('; ')
  return `Today is ${list(0, 0)} ${today.year}. The coming days: ${list(1, 7)}. A weekday without a date always means one of these coming days. Only if the customer asks for a later week: ${list(8, 14)}`
}

/** False when a weekday and a date stand together that don't belong together, or it's the wrong week. */
export function datesFit(text: string, today: Today): boolean {
  const said = plain(text)
  return PATTERNS.every((pattern, kind) => Array.from(said.matchAll(pattern)).every((match) => {
    const weekday = DAYS.findIndex((names) => names.includes(match[1]))
    const month = MONTHS.findIndex((names) => names.includes(kind ? match[3] : match[2])), day = Number(kind ? match[2] : match[3])
    // A date that is already over this year means next year.
    const year = month < today.month || (month === today.month && day < today.day) ? today.year + 1 : today.year
    const date = Date.UTC(year, month, day)
    return new Date(date).getUTCDay() === weekday && !(today.soon && date - Date.UTC(today.year, today.month, today.day) > 7 * 86_400_000)
  }))
}

/** Keeps the weekday and drops the wrong date: "Saturday, Dec 31, 10 AM" becomes "Saturday, 10 AM". */
export const withoutWrongDate = (text: string, today: Today) => (datesFit(text, today) ? text : text.replace(new RegExp(`,? ?\\b${MONTH} \\d{1,2}\\b(, \\d{4})?`, 'gi'), '').replace(/^[, ]+/, '').trim())
