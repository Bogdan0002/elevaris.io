import { dayBounds, todayInZone, zonedTimeToUtc } from './timezone'

export type RangeKey = 'today' | 'yesterday' | 'last_7' | 'this_week' | 'last_week' | 'last_30' | 'this_month' | 'last_month' | 'custom'

function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

function weekday(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay() || 7
}

export function rangeBounds(key: RangeKey, timeZone: string, customFrom?: string, customTo?: string, now = new Date()): { from: string; to: string; previousFrom: string; previousTo: string } {
  const today = todayInZone(timeZone, now)
  let start = today
  let end = addDays(today, 1)
  if (key === 'yesterday') {
    start = addDays(today, -1)
    end = today
  } else if (key === 'last_7') start = addDays(today, -6)
  else if (key === 'this_week') start = addDays(today, 1 - weekday(today))
  else if (key === 'last_week') {
    const thisMonday = addDays(today, 1 - weekday(today))
    start = addDays(thisMonday, -7)
    end = thisMonday
  } else if (key === 'last_30') start = addDays(today, -29)
  else if (key === 'this_month') start = `${today.slice(0, 8)}01`
  else if (key === 'last_month') {
    const first = `${today.slice(0, 8)}01`
    end = first
    const previous = new Date(`${first}T00:00:00Z`)
    previous.setUTCMonth(previous.getUTCMonth() - 1)
    start = previous.toISOString().slice(0, 10)
  } else if (key === 'custom' && customFrom && customTo) {
    start = customFrom
    end = addDays(customTo, 1)
  }
  const from = dayBounds(start, timeZone).start.toISOString()
  const to = (key === 'today' || key === 'yesterday' || key === 'last_week' || key === 'last_month' || key === 'custom'
    ? dayBounds(end, timeZone).start
    : dayBounds(end, timeZone).start).toISOString()
  const span = Date.parse(to) - Date.parse(from)
  return {
    from,
    to,
    previousFrom: new Date(Date.parse(from) - span).toISOString(),
    previousTo: from,
  }
}

export function workingDaysLeft(timeZone: string, workingDays: number[], now = new Date()): number {
  const today = todayInZone(timeZone, now)
  const day = weekday(today)
  let left = 0
  for (let offset = 0; offset < 7; offset += 1) {
    const current = ((day - 1 + offset) % 7) + 1
    if (workingDays.includes(current)) left += 1
  }
  return left
}

export { zonedTimeToUtc }
