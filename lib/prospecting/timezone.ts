const SINGLE_ZONE: Record<string, string> = {
  AL: 'America/Chicago', AK: 'America/Anchorage', AZ: 'America/Phoenix', AR: 'America/Chicago',
  CA: 'America/Los_Angeles', CO: 'America/Denver', CT: 'America/New_York', DE: 'America/New_York',
  DC: 'America/New_York', GA: 'America/New_York', HI: 'Pacific/Honolulu', IL: 'America/Chicago',
  IA: 'America/Chicago', LA: 'America/Chicago', ME: 'America/New_York', MD: 'America/New_York',
  MA: 'America/New_York', MN: 'America/Chicago', MS: 'America/Chicago', MO: 'America/Chicago',
  MT: 'America/Denver', NV: 'America/Los_Angeles', NH: 'America/New_York', NJ: 'America/New_York',
  NM: 'America/Denver', NY: 'America/New_York', NC: 'America/New_York', OH: 'America/New_York',
  OK: 'America/Chicago', PA: 'America/New_York', RI: 'America/New_York', SC: 'America/New_York',
  UT: 'America/Denver', VT: 'America/New_York', VA: 'America/New_York', WA: 'America/Los_Angeles',
  WV: 'America/New_York', WI: 'America/Chicago', WY: 'America/Denver',
}

const AREA_HINTS: Record<string, string> = {
  '212': 'America/New_York', '305': 'America/New_York', '404': 'America/New_York', '617': 'America/New_York',
  '202': 'America/New_York', '704': 'America/New_York', '813': 'America/New_York', '407': 'America/New_York',
  '312': 'America/Chicago', '214': 'America/Chicago', '713': 'America/Chicago', '615': 'America/Chicago',
  '405': 'America/Chicago', '918': 'America/Chicago', '504': 'America/Chicago',
  '303': 'America/Denver', '801': 'America/Denver', '505': 'America/Denver',
  '602': 'America/Phoenix', '480': 'America/Phoenix', '623': 'America/Phoenix',
  '213': 'America/Los_Angeles', '310': 'America/Los_Angeles', '415': 'America/Los_Angeles', '206': 'America/Los_Angeles',
  '702': 'America/Los_Angeles', '916': 'America/Los_Angeles',
}

export interface TimezoneGuess {
  timezone: string | null
  source: string | null
  confidence: 'high' | 'medium' | 'low' | null
}

export function isIanaTimezone(value: string | null | undefined): boolean {
  if (!value) return false
  try {
    Intl.DateTimeFormat('en-US', { timeZone: value }).format(new Date())
    return true
  } catch {
    return false
  }
}

/** Coordinates give a usable US zone. Split states are not guessed from the state code alone. */
export function timezoneFromCoordinates(latitude: number, longitude: number): string | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  if (latitude > 51 && longitude < -129) return 'America/Anchorage'
  if (latitude < 23 && longitude < -154) return 'Pacific/Honolulu'
  if (longitude > -87 && latitude < 31.5 && longitude < -80) return 'America/New_York'
  if (longitude <= -115) return latitude > 42 && longitude > -117.2 ? 'America/Los_Angeles' : 'America/Los_Angeles'
  if (longitude <= -102) {
    if (latitude < 37 && longitude > -115 && longitude < -109) return 'America/Phoenix'
    return 'America/Denver'
  }
  if (longitude <= -87) return 'America/Chicago'
  return 'America/New_York'
}

export function resolveTimezone(input: {
  timezone?: string | null
  latitude?: number | null
  longitude?: number | null
  stateCode?: string | null
  phoneE164?: string | null
}): TimezoneGuess {
  if (isIanaTimezone(input.timezone || '')) return { timezone: input.timezone!, source: 'import', confidence: 'high' }
  if (input.latitude != null && input.longitude != null) {
    const zone = timezoneFromCoordinates(input.latitude, input.longitude)
    if (zone) return { timezone: zone, source: 'coordinates', confidence: 'medium' }
  }
  const state = (input.stateCode || '').toUpperCase()
  if (SINGLE_ZONE[state]) return { timezone: SINGLE_ZONE[state], source: 'state', confidence: 'medium' }
  const digits = String(input.phoneE164 || '').replace(/\D/g, '')
  const area = digits.length === 11 && digits.startsWith('1') ? digits.slice(1, 4) : digits.slice(0, 3)
  if (AREA_HINTS[area]) return { timezone: AREA_HINTS[area], source: 'area_code', confidence: 'low' }
  return { timezone: null, source: null, confidence: null }
}

export function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short',
  }).formatToParts(date)
  const read = (type: string) => parts.find((part) => part.type === type)?.value || ''
  return {
    weekday: read('weekday'),
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: Number(read('hour')),
    minute: Number(read('minute')),
    abbreviation: read('timeZoneName'),
  }
}

export function formatInZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short',
  }).format(date)
}

export function localMinutes(date: Date, timeZone: string): number {
  const parts = zonedParts(date, timeZone)
  return parts.hour * 60 + parts.minute
}

/** Convert a wall time in a zone to a UTC Date, including daylight saving. */
export function zonedTimeToUtc(day: string, time: string, timeZone: string): Date {
  const [year, month, date] = day.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  const guess = new Date(Date.UTC(year, month - 1, date, hour, minute, 0))
  const shown = zonedParts(guess, timeZone)
  const shownUtc = Date.UTC(Number(shown.year), Number(shown.month) - 1, Number(shown.day), shown.hour, shown.minute)
  const wanted = Date.UTC(year, month - 1, date, hour, minute)
  return new Date(guess.getTime() + (wanted - shownUtc))
}

export function dayBounds(day: string, timeZone: string): { start: Date; end: Date } {
  const start = zonedTimeToUtc(day, '00:00', timeZone)
  const next = new Date(`${day}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  const nextDay = next.toISOString().slice(0, 10)
  return { start, end: zonedTimeToUtc(nextDay, '00:00', timeZone) }
}

export function todayInZone(timeZone: string, now = new Date()): string {
  const parts = zonedParts(now, timeZone)
  return `${parts.year}-${parts.month}-${parts.day}`
}
