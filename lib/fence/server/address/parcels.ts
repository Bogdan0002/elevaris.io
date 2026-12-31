import { localPlane, type GeoPoint } from '../../geo'
import { signedArea, type XY } from '../../route'
import { insideRing, ringDistance, simplifyRing } from '../../suggest'
import { readShapes, type Shape } from '../lots/shapes'
import { addressGuard, askLayer, inBox, quoted, rank, startsWith, text, type AddressMatch, type AddressSource, type SearchOptions } from './county'
import { clean, readAddress, shorter, splitUnit, type Asked } from './normalize'

/**
 * Site addresses of the Property Appraiser's lots. They cover the City of Tampa, which the address points mostly leave
 * out. The layer also holds owners and values: never add a field here without reading its name twice.
 */
const LAYER = 'https://services.arcgis.com/apTfC6SUmnNfnxuF/arcgis/rest/services/HCPA_Parcels_Daily/FeatureServer/0/query'
export const PARCEL_SOURCE: AddressSource = { name: 'Hillsborough County Property Appraiser', license: 'Public records', url: 'https://www.hcpafl.org/' }
const FIELDS = 'SITE_ADDR,SITE_CITY,SITE_ZIP,FOLIO'
const parcels = addressGuard()

export function parcelWhere({ number, streets, moved, unit }: Asked, withUnit = true): string {
  const where = startsWith('SITE_ADDR', number, [...streets, ...streets.map(shorter)], [...moved, ...moved.map(shorter)])
  return unit && withUnit ? `${where} AND SITE_ADDR LIKE ${quoted(`%${unit}`)}` : where
}

const ROWS = 24
/** The spot with the most room around it, out of the middles of 24 cuts across the lot. A centroid can lie outside. */
export function insidePoint(shape: Shape): GeoPoint | null {
  const plane = localPlane(shape[0].outer[0])
  const feet = (corners: GeoPoint[]) => simplifyRing(corners.map(plane.toFeet), 0.1)
  const pieces = shape.map(({ outer, holes }) => ({ ring: feet(outer), holes: holes.map(feet).filter((hole) => hole.length > 2) }))
  const { ring, holes } = pieces.reduce((a, b) => (Math.abs(signedArea(b.ring)) > Math.abs(signedArea(a.ring)) ? b : a))
  const rings = [ring, ...holes]
  const norths = ring.map((p) => p.northFt)
  const [south, north] = [Math.min(...norths), Math.max(...norths)]
  let best: { at: XY; room: number } | null = null
  for (let row = 0; row < ROWS; row++) {
    const northFt = south + ((row + 0.5) / ROWS) * (north - south)
    const cuts = rings.flatMap((points) => points.flatMap((a, i) => {
      const b = points[(i + 1) % points.length]
      return a.northFt > northFt === b.northFt > northFt ? [] : [a.eastFt + ((northFt - a.northFt) / (b.northFt - a.northFt)) * (b.eastFt - a.eastFt)]
    })).sort((a, b) => a - b)
    for (let i = 1; i < cuts.length; i++) {
      const at = { eastFt: (cuts[i - 1] + cuts[i]) / 2, northFt }
      if (!insideRing(ring, at) || holes.some((hole) => insideRing(hole, at))) continue
      const room = Math.min(...rings.map((points) => ringDistance(points, at)))
      if (!best || room > best.room) best = { at, room }
    }
  }
  return best && plane.toGeo(best.at)
}

/** '601 E KENNEDY BLVD' reads like the address points: '601 E Kennedy Blvd'. */
const calm = (line: string) => line.split(' ').map((word) => (/^(?:[NSEW]|[NS][EW]|US|SR|CR)$/.test(word) ? word : /^\d+(?:ST|ND|RD|TH)$/.test(word) ? word.toLowerCase() : /^\d/.test(word) ? word : word[0] + word.slice(1).toLowerCase())).join(' ')

function readMatch(feature: unknown): AddressMatch | null {
  const { attributes: a } = (feature ?? {}) as { attributes?: Record<string, unknown> }
  const { line, unit } = splitUnit(clean(text(a?.SITE_ADDR)))
  if (!line) return null
  let at: GeoPoint | null
  try { at = insidePoint(readShapes({ features: [feature] })[0]) } catch { return null }
  if (!at || !inBox(at.longitude, at.latitude)) return null
  return { id: `p${text(a?.FOLIO)}`, line: calm(line), city: calm(clean(text(a?.SITE_CITY))), zip: /^\d{5}/.exec(text(a?.SITE_ZIP))?.[0] ?? '', ...(unit ? { unit: `Unit ${unit}` } : {}), ...at }
}

/** Same promise as `searchAddresses`. Only for servers that may use the Property Appraiser's lots. */
export async function searchParcels(query: string, { signal, send = fetch, gate = parcels }: SearchOptions = {}): Promise<AddressMatch[]> {
  const asked = readAddress(query)
  if (!asked) return []
  const ask = (where: string, inTime: AbortSignal) => askLayer(send, LAYER, { where, outFields: FIELDS, returnGeometry: 'true', geometryPrecision: '7', orderByFields: 'SITE_ADDR' }, inTime)
  const features = await gate.run(async (inTime) => {
    const found = await ask(parcelWhere(asked), inTime)
    return found.length || !asked.unit ? found : ask(parcelWhere(asked, false), inTime)
  }, signal)
  return rank(features.map(readMatch).filter((match): match is AddressMatch => match !== null), asked)
}
