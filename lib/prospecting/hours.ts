const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

export interface DayHours {
  closed: boolean
  ranges: Array<{ start: number; end: number }>
}

function parseClock(value: string): number | null {
  const text = value.trim().toLowerCase().replace(/\./g, '')
  if (text === '24 hours' || text === 'open 24 hours') return 0
  const match = text.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/)
  if (!match) return null
  let hour = Number(match[1])
  const minute = Number(match[2] || 0)
  const suffix = match[3]
  if (suffix === 'pm' && hour < 12) hour += 12
  if (suffix === 'am' && hour === 12) hour = 0
  if (hour > 23 || minute > 59) return null
  return hour * 60 + minute
}

function parseRange(value: string): { start: number; end: number } | null {
  const text = value.trim().toLowerCase()
  if (!text || text === 'closed') return null
  if (text.includes('24')) return { start: 0, end: 24 * 60 }
  const parts = text.split(/\s*(?:-|–|to)\s*/)
  if (parts.length !== 2) return null
  const start = parseClock(parts[0])
  const end = parseClock(parts[1])
  if (start == null || end == null) return null
  return { start, end }
}

export function parseBusinessHours(raw: unknown): Record<string, DayHours> | null {
  if (!raw) return null
  let value = raw
  if (typeof raw === 'string') {
    const text = raw.trim()
    if (!text) return null
    try { value = JSON.parse(text) } catch { return null }
  }
  if (!value || typeof value !== 'object') return null
  const result: Record<string, DayHours> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const day = key.trim().toLowerCase()
    if (!DAYS.includes(day) && !DAYS.some((name) => name.startsWith(day.slice(0, 3)))) continue
    const normalized = DAYS.find((name) => name === day || name.startsWith(day.slice(0, 3))) || day
    const pieces = Array.isArray(entry) ? entry.map(String) : [String(entry ?? '')]
    if (pieces.every((piece) => /closed/i.test(piece) || !piece.trim())) {
      result[normalized] = { closed: true, ranges: [] }
      continue
    }
    const ranges = pieces.map(parseRange).filter((item): item is { start: number; end: number } => Boolean(item))
    result[normalized] = { closed: ranges.length === 0, ranges }
  }
  return Object.keys(result).length ? result : null
}

export type OpenState = 'open' | 'closed' | 'unknown'

export function openState(hours: unknown, timeZone: string | null, now = new Date()): OpenState {
  const parsed = parseBusinessHours(hours)
  if (!parsed || !timeZone) return 'unknown'
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'long' }).format(now).toLowerCase()
  const today = parsed[weekday]
  if (!today) return 'unknown'
  if (today.closed) return 'closed'
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now)
  const minutes = Number(parts.find((part) => part.type === 'hour')?.value || 0) * 60 + Number(parts.find((part) => part.type === 'minute')?.value || 0)
  const open = today.ranges.some((range) => range.end > range.start ? minutes >= range.start && minutes < range.end : minutes >= range.start || minutes < range.end)
  return open ? 'open' : 'closed'
}

export function closingWithinHour(hours: unknown, timeZone: string | null, now = new Date()): boolean {
  const parsed = parseBusinessHours(hours)
  if (!parsed || !timeZone || openState(hours, timeZone, now) !== 'open') return false
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'long' }).format(now).toLowerCase()
  const today = parsed[weekday]
  if (!today) return false
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now)
  const minutes = Number(parts.find((part) => part.type === 'hour')?.value || 0) * 60 + Number(parts.find((part) => part.type === 'minute')?.value || 0)
  return today.ranges.some((range) => {
    const end = range.end > range.start ? range.end : range.end + 24 * 60
    const current = minutes < range.start ? minutes + 24 * 60 : minutes
    return end - current <= 60 && end - current > 0
  })
}

export function inCallingWindow(timeZone: string | null, start: string, end: string, now = new Date()): boolean | null {
  if (!timeZone) return null
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now)
  const minutes = Number(parts.find((part) => part.type === 'hour')?.value || 0) * 60 + Number(parts.find((part) => part.type === 'minute')?.value || 0)
  const [startHour, startMinute] = start.split(':').map(Number)
  const [endHour, endMinute] = end.split(':').map(Number)
  const from = startHour * 60 + startMinute
  const to = endHour * 60 + endMinute
  return minutes >= from && minutes < to
}
