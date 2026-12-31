import { askJson, BadAnswer, Busy } from '../ask'
import { guard, type Guard } from '../guard'
import { clean, readAddress, shorter, type Asked } from './normalize'

export interface AddressMatch { id: string; line: string; city: string; zip: string; unit?: string; longitude: number; latitude: number }
export interface AddressSource { name: string; license: string; url: string }
export interface SearchOptions { signal?: AbortSignal; send?: typeof fetch; gate?: Guard }

/** Hillsborough County address points. The county wants to be named with them. Most of the City of Tampa is missing. */
const LAYER = 'https://services.arcgis.com/apTfC6SUmnNfnxuF/arcgis/rest/services/Site_Address_Point/FeatureServer/0/query'
export const COUNTY_SOURCE: AddressSource = { name: 'Hillsborough County, Florida', license: 'CC BY 4.0', url: 'https://www.arcgis.com/home/item.html?id=7ad3f1a08f634f859d649b59b3304d93' }

const MOST = 6
/** All current address points lie within this, read from the layer on December 31, 2026, plus about half a mile. */
const BOX = { west: -82.66, south: 27.63, east: -82.04, north: 28.18 }
export const inBox = (longitude: number, latitude: number) => longitude > BOX.west && longitude < BOX.east && latitude > BOX.south && latitude < BOX.north

export const addressGuard = () => guard({ timeoutMs: 6000, again: (error) => error instanceof Busy })
const county = addressGuard()

export const quoted = (text: string) => `'${text.replace(/'/g, "''")}'`

export function startsWith(field: string, number: string, streets: string[], moved: string[]): string {
  const starts = Array.from(new Set([...streets.flatMap((street) => (/^(?:[NSEW]|[NS][EW]) /.test(street)
    ? [`${number} ${street}`]
    // Many people leave out the direction. An underscore stands for any one character.
    : [`${number} ${street}`, `${number} _ ${street}`, `${number} __ ${street}`])),
  // Here a direction was typed, so another one would be a different house.
  ...moved.map((street) => `${number} ${street}`)]))
  return `(${starts.map((start) => `${field} LIKE ${quoted(`${start}%`)}`).join(' OR ')})`
}

export function whereFor({ number, streets, moved, unit }: Asked, withUnit = true): string {
  const where = `STATUS = 'Current' AND POINTTYPE <> 'Utility' AND ${startsWith('FULLADDR', number, streets, moved)}`
  return unit && withUnit ? `${where} AND (UNITID = ${quoted(unit)} OR UNITID IS NULL)` : where
}

export async function askLayer(send: typeof fetch, layer: string, query: Record<string, string>, signal: AbortSignal): Promise<unknown[]> {
  // In the body, so the address is in no URL and no access log.
  const answer = await askJson(send, layer, { method: 'POST', signal, body: new URLSearchParams({ f: 'json', outSR: '4326', resultRecordCount: '60', ...query }) }) as { features?: unknown; error?: { code?: number } } | null
  // ArcGIS reports its own errors with status 200.
  if (answer?.error) throw Number(answer.error.code) === 429 || Number(answer.error.code) >= 500 ? new Busy('answer') : new BadAnswer('answer')
  if (!Array.isArray(answer?.features)) throw new BadAnswer('no features')
  return answer.features
}

export const text = (value: unknown) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 150) : '')

function readMatch(feature: unknown): AddressMatch | null {
  const { attributes: a, geometry } = (feature ?? {}) as { attributes?: Record<string, unknown>; geometry?: { x?: unknown; y?: unknown } }
  const [longitude, latitude] = [geometry?.x, geometry?.y]
  const line = text(a?.FULLADDR)
  if (!line || typeof longitude !== 'number' || typeof latitude !== 'number' || !inBox(longitude, latitude)) return null
  const unit = text(a?.UNITID) && `${text(a?.UNITTYPE) || 'Unit'} ${text(a?.UNITID)}`
  return { id: String(a?.OBJECTID ?? `${longitude},${latitude}`), line, city: text(a?.POSTALCOMM), zip: text(a?.ZIP), ...(unit ? { unit } : {}), longitude, latitude }
}

const unitOf = (match: AddressMatch) => match.unit?.split(' ').pop()?.toUpperCase() ?? ''

/** The same street and number exists in several towns, so the ZIP or the place has to agree too. */
function sameAddress(a: AddressMatch, b: AddressMatch) {
  return shorter(clean(a.line)) === shorter(clean(b.line)) && unitOf(a) === unitOf(b)
    && (!a.zip || !b.zip || a.zip === b.zip || (Math.abs(a.longitude - b.longitude) < 0.003 && Math.abs(a.latitude - b.latitude) < 0.003))
}

/** Best match first: house number, then the ZIP, city and full street somebody typed, then the unit. */
export function rank(matches: AddressMatch[], asked: Asked): AddressMatch[] {
  const wanted = (match: AddressMatch) => {
    const line = shorter(clean(match.line))
    const full = (streets: string[]) => streets.some((street) => line === `${asked.number} ${shorter(street)}`)
    return [
      line.split(' ')[0] === asked.number,
      !asked.zip || match.zip === asked.zip,
      !asked.city || match.city.toUpperCase() === asked.city,
      full(asked.streets),
      full(asked.moved),
      asked.unit ? unitOf(match) === asked.unit : !match.unit,
    ]
  }
  const sorted = matches.map((match) => ({ match, good: wanted(match) })).sort((a, b) => {
    const i = a.good.findIndex((good, at) => good !== b.good[at])
    if (i >= 0) return a.good[i] ? -1 : 1
    return a.match.line.localeCompare(b.match.line, 'en', { numeric: true }) || (a.match.unit ?? '').localeCompare(b.match.unit ?? '', 'en', { numeric: true })
  })
  return sorted.reduce<AddressMatch[]>((list, { match }) => (list.length >= MOST || list.some((other) => sameAddress(other, match)) ? list : [...list, match]), [])
}

/** Throws when the county can't be asked. An empty list means it answered and knows no such address. */
export async function searchAddresses(query: string, { signal, send = fetch, gate = county }: SearchOptions = {}): Promise<AddressMatch[]> {
  const asked = readAddress(query)
  if (!asked) return []
  const ask = (where: string, inTime: AbortSignal) => askLayer(send, LAYER, { where, outFields: 'OBJECTID,FULLADDR,UNITTYPE,UNITID,POSTALCOMM,ZIP', geometryPrecision: '6', orderByFields: 'FULLADDR,UNITID' }, inTime)
  const features = await gate.run(async (inTime) => {
    const found = await ask(whereFor(asked), inTime)
    // The county may not know the unit, but still the building.
    return found.length || !asked.unit ? found : ask(whereFor(asked, false), inTime)
  }, signal)
  return rank(features.map(readMatch).filter((match): match is AddressMatch => match !== null), asked)
}
