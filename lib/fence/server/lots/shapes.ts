import { localPlane, type GeoPoint } from '../../geo'
import type { Lot, LotAnswer, Source } from '../../property'
import { distanceFt, signedArea, type XY } from '../../route'
import { insideRing, ringDistance, simplifyRing } from '../../suggest'
import { BadAnswer } from '../ask'

/**
 * Turns what a map service answers into lots in feet around the asked point. Every shape is checked first: a service
 * can answer in the wrong order, in other units or with an error inside a normal reply.
 */

type Ring = GeoPoint[]
/** One record: one or more pieces of land, each with its holes. */
export type Shape = { outer: Ring; holes: Ring[] }[]

/** At the line itself nobody can say which side was meant. */
const EDGE_FT = 1
const MAX_CORNERS = 3000
/** A lot further away than this can't be the answer to our question, so the numbers must be in another order or unit. */
const MAX_REACH_FT = 15_000
const MIN_SQFT = 150
const MAX_SQFT = 100 * 43_560

const record = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {})

function ringOf(value: unknown): Ring {
  if (!Array.isArray(value) || value.length < 4 || value.length > MAX_CORNERS) throw new BadAnswer('ring size')
  return value.map((at) => {
    if (!Array.isArray(at) || !Number.isFinite(at[0]) || !Number.isFinite(at[1])) throw new BadAnswer('coordinate')
    return { longitude: at[0], latitude: at[1] }
  })
}

const flat = (ring: Ring): XY[] => ring.map((at) => ({ eastFt: at.longitude, northFt: at.latitude }))

/** Esri lists all rings together: clockwise ones are land, the others are holes in it. */
function piecesOf(value: unknown): Shape {
  if (!Array.isArray(value) || !value.length) throw new BadAnswer('rings')
  const rings = value.map(ringOf)
  const land = rings.filter((ring) => signedArea(flat(ring)) < 0)
  // Some services don't keep to the order. A single ring is always land.
  const pieces: Shape = (land.length ? land : rings.slice(0, 1)).map((outer) => ({ outer, holes: [] }))
  for (const ring of rings) {
    if (pieces.some((piece) => piece.outer === ring)) continue
    const home = pieces.find((piece) => insideRing(flat(piece.outer), flat(ring)[0]))
    if (!home) throw new BadAnswer('hole without land')
    home.holes.push(ring)
  }
  return pieces
}

/** Reads GeoJSON and Esri JSON. Only geometry is looked at; whatever else a record holds is dropped right here. */
export function readShapes(body: unknown): Shape[] {
  const answer = record(body)
  if (answer.error) throw new BadAnswer('service error')
  const { features } = answer
  if (!Array.isArray(features)) throw new BadAnswer('no features')
  return features.map((feature) => {
    const geometry = record(record(feature).geometry)
    if (geometry.rings) return piecesOf(geometry.rings)
    const { type, coordinates } = geometry
    const polygons = type === 'Polygon' ? [coordinates] : type === 'MultiPolygon' ? coordinates : null
    if (!Array.isArray(polygons) || !polygons.length) throw new BadAnswer('geometry type')
    return polygons.map((rings) => {
      if (!Array.isArray(rings) || !rings.length) throw new BadAnswer('rings')
      const [outer, ...holes] = rings.map(ringOf)
      return { outer, holes }
    })
  })
}

const hundredths = (p: XY): XY => ({ eastFt: Math.round(p.eastFt * 100) / 100 + 0, northFt: Math.round(p.northFt * 100) / 100 + 0 })
const areaOf = (ring: readonly XY[]) => Math.abs(signedArea(ring))

/** Two records with the same outline, like the units of a condominium on their shared land. */
function sameOutline(a: Lot, b: Lot) {
  return Math.abs(areaOf(a.ring) - areaOf(b.ring)) < 0.02 * areaOf(a.ring) && a.ring.every((p) => ringDistance(b.ring, p) < 1) && b.ring.every((p) => ringDistance(a.ring, p) < 1)
}

/**
 * Decides what the records around a point mean. `null` means that no record is there at all, and the caller finds out
 * whether that is a street. The nearest lot is never taken instead.
 */
export function readLots(shapes: Shape[], at: GeoPoint, source: Source): LotAnswer | null {
  const plane = localPlane(at)
  const here: XY = { eastFt: 0, northFt: 0 }
  const found: { lot: Lot; edgeFt: number; inside: boolean; odd: boolean }[] = []
  for (const shape of shapes) {
    const pieces = shape.map(({ outer, holes }) => {
      const [ring, ...inner] = [outer, ...holes].map((corners) => corners.map(plane.toFeet))
      return { ring: simplifyRing(ring, 0.1), holes: inner.map((points) => simplifyRing(points, 0.1)).filter((points) => points.length > 2 && areaOf(points) > 4) }
    }).filter((piece) => piece.ring.length > 2)
    if (!pieces.length) throw new BadAnswer('no area')
    const near = pieces.find((piece) => insideRing(piece.ring, here) || ringDistance(piece.ring, here) <= EDGE_FT)
    if (!near) {
      if (pieces.every((piece) => piece.ring.every((p) => distanceFt(p, here) > MAX_REACH_FT))) throw new BadAnswer('far away')
      continue
    }
    const inHole = near.holes.some((hole) => insideRing(hole, here))
    const edgeFt = Math.min(ringDistance(near.ring, here), ...near.holes.map((hole) => ringDistance(hole, here)))
    if (inHole && edgeFt > EDGE_FT) continue
    const rest = pieces.filter((piece) => piece !== near).reduce((sum, piece) => sum + areaOf(piece.ring), 0)
    const size = areaOf(near.ring)
    found.push({ lot: { ring: near.ring.map(hundredths), holes: near.holes.map((hole) => hole.map(hundredths)), source }, edgeFt, inside: insideRing(near.ring, here) && !inHole, odd: rest > Math.max(100, size * 0.02) || size < MIN_SQFT || size > MAX_SQFT })
  }
  if (!found.length) return null
  if (found.length > 1) {
    const lots = found.reduce<Lot[]>((list, { lot }) => (list.some((item) => sameOutline(item, lot)) ? list : [...list, lot]), [])
    return { status: 'several', lots: lots.slice(0, 6) }
  }
  const [only] = found
  if (!only.inside || only.edgeFt <= EDGE_FT) return { status: 'road' }
  return only.odd ? { status: 'unusual' } : { status: 'found', lot: only.lot }
}
