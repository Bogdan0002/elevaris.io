/** Turns what somebody typed into the spelling the county uses. Only A-Z, 0-9, spaces and hyphens survive. */
export interface Asked {
  number: string
  /** Possible spellings of the street, without the house number. */
  streets: string[]
  /** The same with the direction on the other side or without it: 'E KENNEDY BLVD' and 'KENNEDY BLVD' for 'Kennedy Blvd E'. */
  moved: string[]
  unit: string
  city: string
  zip: string
}

const TYPES: Record<string, string> = {
  AVENUE: 'AVE', STREET: 'ST', DRIVE: 'DR', ROAD: 'RD', LANE: 'LN', COURT: 'CT', CIRCLE: 'CIR', BOULEVARD: 'BLVD', PLACE: 'PL', TERRACE: 'TER', TRAIL: 'TRL', PARKWAY: 'PKWY', PKY: 'PKWY', HIGHWAY: 'HWY',
  COVE: 'CV', POINT: 'PT', SQUARE: 'SQ', PLAZA: 'PLZ', TRACE: 'TRCE', ALLEY: 'ALY', BRANCH: 'BR', BRIDGE: 'BRG', BAYOU: 'BYU', CAUSEWAY: 'CSWY', CRESCENT: 'CRES', CREEK: 'CRK', EXPRESSWAY: 'EXPY', EXTENSION: 'EXT',
  GROVE: 'GRV', HEIGHTS: 'HTS', INLET: 'INLT', JUNCTION: 'JCT', LAKE: 'LK', MANOR: 'MNR', TURNPIKE: 'TPKE', VILLAGE: 'VLG', VIEW: 'VW',
}
const SHORT_TYPES = Object.values(TYPES)
const DIRECTIONS: Record<string, string> = { NORTH: 'N', SOUTH: 'S', EAST: 'E', WEST: 'W', NORTHEAST: 'NE', NORTHWEST: 'NW', SOUTHEAST: 'SE', SOUTHWEST: 'SW' }
const SHORT = Object.values(DIRECTIONS)
const ORDINALS = ['FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'SIXTH', 'SEVENTH', 'EIGHTH', 'NINTH', 'TENTH', 'ELEVENTH', 'TWELFTH']
/** The county writes these out, unlike the post office. */
const WRITTEN_OUT: Record<string, string> = { ST: 'SAINT', MT: 'MOUNT', FT: 'FORT', DOCTOR: 'DR' }

const NUMBER = /^(\d{1,6}(?:-?[A-Z])?(?:-\d{1,6})?) (.+)$/
const LEADING_DIRECTION = new RegExp(`^(?:${[...Object.keys(DIRECTIONS), ...SHORT].join('|')}) `)
const COUNTRY = /(?:^| )(USA|UNITED STATES)$/
const ZIP = /(?:^| )(\d{5})(?:[ -]\d{4})?$/
const STATE = /(?:^| )(FL|FLA|FLORIDA)$/
const CITY = /(?:^| )(APOLLO BEACH|BRANDON|DOVER|GIBSONTON|LAKELAND|LITHIA|LUTZ|MULBERRY|ODESSA|PLANT CITY|RIVERVIEW|RUSKIN|SEFFNER|SUN CITY CENTER|TAMPA|TEMPLE TERRACE|THONOTOSASSA|VALRICO|WESLEY CHAPEL|WIMAUMA|ZEPHYRHILLS)$/
const UNIT = /(?:^| )(?:(?:APT|APARTMENT|UNIT|STE|SUITE|LOT|BLDG|BUILDING|RM|ROOM|SLIP|OFC|OFFICE)(?: #)?(?: |(?=\d))|# )([A-Z0-9-]{1,10})$/
/** '100 SAMPLE ST 1204'. After a road like STATE RD the number belongs to the name. */
const BARE_UNIT = new RegExp(`(?<!(?:STATE|COUNTY) RD| HWY)(?<= (?:${SHORT_TYPES.join('|')})(?: [NS]?[EW]| [NS])?) ([A-Z]?\\d{1,5}[A-Z]?)$`)

const ordinal = (digits: string) => {
  const n = Number(digits)
  return digits + (n % 100 > 10 && n % 100 < 14 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] ?? 'TH')
}
const unique = (list: string[]) => Array.from(new Set(list))
const directionOf = (word: string) => DIRECTIONS[word] ?? (SHORT.includes(word) ? word : '')

export const clean = (raw: string) => raw.normalize('NFKD').toUpperCase().replace(/[\p{M}'’.]/gu, '').replace(/#/g, ' # ').replace(/[^A-Z0-9# -]/g, ' ')
  .replace(/(?<![A-Z0-9])-+|-+(?![A-Z0-9])/g, ' ').replace(/ +/g, ' ').trim()

/** The Property Appraiser shortens some names that the address points write out. Also makes lines of both comparable. */
export const shorter = (street: string) => street.replace(/\bUS HIGHWAY (?=\d)/, 'US HWY ').replace(/\bSTATE ROAD (?=\d)/, 'SR ').replace(/\bCOUNTY ROAD (?=\d)/, 'CR ').replace(/\bMOUNT (?=[A-Z])/, 'MT ')

/** A house number and two letters of a name. A direction alone is not a name. */
const enough = (text: string) => {
  const name = NUMBER.exec(text)?.[2].replace(LEADING_DIRECTION, '')
  return Boolean(name && /[A-Z].*[A-Z]/.test(name))
}

function spellings(name: string): string[] {
  const words = name
    .replace(/\b(?:US )?(?:HWY|HIGHWAY) (?=\d)|\bUS (?=\d)/, 'US HIGHWAY ')
    .replace(/\b(?:SR|STATE RD|STATE HWY) (?=\d)/, 'STATE ROAD ')
    .replace(/\b(?:CR|COUNTY RD) (?=\d)/, 'COUNTY ROAD ')
    .split(' ')

  const starts: string[][] = []
  const direction = words.length > 1 ? directionOf(words[0]) : ''
  for (const list of direction ? [words, [direction, ...words.slice(1)]] : [words]) {
    const at = direction && list[0] === direction ? 1 : 0
    const [first, next] = [list[at], list[at + 1]]
    const place = ORDINALS.indexOf(first)
    const put = (word: string) => starts.push([...list.slice(0, at), word, ...list.slice(at + 1)])
    put((next && WRITTEN_OUT[first]) || (/^\d+$/.test(first) && next && (TYPES[next] || SHORT_TYPES.includes(next)) ? ordinal(first) : first))
    if (place >= 0) put(ordinal(String(place + 1)))
  }

  return starts.flatMap((list) => {
    const end = [...list]
    const suffix = end.length > 2 ? directionOf(end[end.length - 1]) : ''
    if (suffix) end.pop()
    const last = end[end.length - 1]
    // 'BOULEV' while somebody is still typing means the same as 'BOULEVARD'.
    const type = end.length > 1 && last.length > 2 ? Object.keys(TYPES).find((long) => long.startsWith(last)) : undefined
    if (type) end[end.length - 1] = TYPES[type]
    return [[...end, ...(suffix ? [suffix] : [])].join(' '), list.join(' ')]
  })
}

function otherSide(street: string): string[] {
  const words = street.split(' ')
  const [first, last] = [directionOf(words[0]), directionOf(words[words.length - 1])]
  if (words.length < 2 || Boolean(first) === Boolean(last)) return []
  const name = first ? words.slice(1) : words.slice(0, -1)
  if (last) return [[last, ...name].join(' '), ...(name.length > 1 ? [name.join(' ')] : [])]
  return [...(name.length > 1 && SHORT_TYPES.includes(name[name.length - 1]) ? [[...name, first].join(' ')] : []), name.join(' ')]
}

/** Splits a unit off the end of a line that is already clean. */
export function splitUnit(line: string): { line: string; unit: string } {
  const found = UNIT.exec(line) ?? BARE_UNIT.exec(line)
  return found && enough(line.slice(0, found.index)) ? { line: line.slice(0, found.index), unit: found[1] } : { line: line.replace(/ ?#/g, ''), unit: '' }
}

/** Null when there is no house number with at least two letters of a street. */
export function readAddress(raw: string): Asked | null {
  const parts = raw.split(/[,\n]/).map(clean).filter(Boolean)
  let street = parts.shift() ?? ''
  while (!enough(street) && parts.length) street += ` ${parts.shift()}`
  if (!enough(street)) return null
  let rest = parts.join(' ')

  const take = (end: RegExp): string => {
    const after = end.exec(rest)
    if (after) { rest = rest.slice(0, after.index); return after[1] }
    const found = end.exec(street)
    // '100 N Florida' is a street, not a state.
    if (!found || !enough(street.slice(0, found.index))) return ''
    street = street.slice(0, found.index)
    return found[1]
  }
  take(COUNTRY)
  const zip = take(ZIP)
  take(STATE)
  const city = take(CITY)
  const unit = take(UNIT)

  const [, number, name] = NUMBER.exec(street.replace(/ ?#/g, ''))!
  const king = name.replace(/\b(?:(?:DR|DOCTOR) )?(?:MLK|MARTIN LUTHER KING)(?: JR)?\b/, 'DR MARTIN LUTHER KING JR')
  const streets = unique([...spellings(king), ...spellings(name)])
  return { number, streets, moved: unique(streets.flatMap(otherSide)), unit, city, zip }
}
