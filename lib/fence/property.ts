import type { Block, XY } from './route'
import { YARD } from './yard'

/**
 * What is known about a piece of land, in feet around a fixed spot: east and north, never longitude and latitude. Every
 * piece says where it comes from, so the page can show what is measured, sourced, suggested or only illustrative.
 */

export interface Source {
  /** "Hillsborough County Property Appraiser" */
  name: string
  /** Attribution or a caution that has to stay with the data. */
  note?: string
  url?: string
  /** ISO date of the data or the lookup. */
  date?: string
}

export interface Lot {
  /** Counterclockwise, without repeating the first corner. */
  ring: XY[]
  holes: XY[][]
  source: Source
}

export type Roof = 'flat' | 'gable' | 'hip'
export interface House {
  ring: XY[]
  /** To the eaves and to the ridge. Null when nobody knows, and then the drawing uses a guess and says so. */
  wallFt: number | null
  ridgeFt: number | null
  roof: Roof | null
  source: Source
  /** Placed or changed by the homeowner. */
  edited?: boolean
}

/** Bare ground on a grid, row by row from the south-west corner. It never contains roofs or trees. */
export interface Terrain {
  west: number
  south: number
  stepFt: number
  columns: number
  rows: number
  /** Feet above the lowest spot of this grid. */
  heightsFt: number[]
  /** The lowest spot itself, in meters above sea level. Only a map with its own ground needs it. */
  lowestM?: number
  source: Source & { datum: string; resolution: string }
}

export interface Property {
  kind: 'sample' | 'real'
  lot: Lot | null
  house: House | null
  /** Sheds, garages and the like. */
  others: House[]
  terrain: Terrain | null
  /** Which stretch of the lot line faces the street, counted from the first corner. Null until someone says so. */
  street: number | null
}

/** What the lot lookup answers. Everything but `found` needs a sentence of its own on the page. */
export type LotAnswer =
  | { status: 'found'; lot: Lot }
  /** More than one record at this spot, like a shared or stacked lot. The homeowner picks or draws. */
  | { status: 'several'; lots: Lot[] }
  | { status: 'none' | 'road' | 'outside' | 'unavailable' | 'limited' | 'unusual' }

export interface Surroundings { house: House | null; others: House[]; terrain: Terrain | null }

export const emptyProperty: Property = { kind: 'real', lot: null, house: null, others: [], terrain: null, street: null }

const ringOf = ({ west, east, south, north }: Block): XY[] => [
  { eastFt: west, northFt: south }, { eastFt: east, northFt: south }, { eastFt: east, northFt: north }, { eastFt: west, northFt: north },
]
const invented: Source = { name: 'Invented sample yard', note: 'Made up for this demo. No real address.' }

/** The invented lot around the sample house. Its back and sides are where the sample line runs. */
export const SAMPLE_PROPERTY: Property = {
  kind: 'sample',
  lot: { ring: ringOf({ west: 0, east: 80, south: YARD.street.north, north: 60 }), holes: [], source: invented },
  house: { ring: ringOf(YARD.house), wallFt: 9, ridgeFt: 17, roof: 'hip', source: invented },
  others: [],
  terrain: null,
  street: 0,
}

/** A plain rectangle the homeowner puts where the house stands. 	urn is in degrees, counterclockwise from east. */
export interface HouseBox { at: XY; wideFt: number; deepFt: number; turn: number }

export function houseFromBox({ at, wideFt, deepFt, turn }: HouseBox): House {
  const [c, d] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
  const corner = (x: number, y: number): XY => ({ eastFt: at.eastFt + x * c - y * d, northFt: at.northFt + x * d + y * c })
  const [w, h] = [wideFt / 2, deepFt / 2]
  return { ring: [corner(-w, -h), corner(w, -h), corner(w, h), corner(-w, h)], wallFt: null, ridgeFt: null, roof: null, source: { name: 'Placed by hand' }, edited: true }
}

/** The rectangle around a house, along its longest wall. Without a house, a common size in the middle of the lot. */
export function boxOfHouse({ house, lot, street }: Pick<Property, 'house' | 'lot' | 'street'>): HouseBox {
  const ring = house?.ring ?? lot?.ring
  if (!ring) return { at: { eastFt: 0, northFt: 0 }, wideFt: 50, deepFt: 34, turn: 0 }
  const walls = ring.map((a, i) => { const b = ring[(i + 1) % ring.length]; return { x: b.eastFt - a.eastFt, y: b.northFt - a.northFt } })
  const longest = walls.reduce((best, wall) => (Math.hypot(wall.x, wall.y) > Math.hypot(best.x, best.y) ? wall : best))
  // A house usually stands along its street. Its own first wall keeps the width the width when it is turned.
  const along = house?.edited ? walls[0] : !house && street !== null && walls[street] ? walls[street] : longest
  const angle = Math.atan2(along.y, along.x)
  const [c, d] = [Math.cos(angle), Math.sin(angle)]
  const [xs, ys] = [ring.map((at) => at.eastFt * c + at.northFt * d), ring.map((at) => at.northFt * c - at.eastFt * d)]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2]
  const round = (value: number) => Math.round(value * 2) / 2
  return {
    at: { eastFt: x * c - y * d, northFt: x * d + y * c },
    wideFt: house ? round(x1 - x0) : Math.max(20, Math.min(50, round((x1 - x0) * 0.65))), deepFt: house ? round(y1 - y0) : Math.max(16, Math.min(34, round((y1 - y0) * 0.35))),
    turn: Math.round((((angle * 180) / Math.PI) % 360 + 360) % 360 * 10) / 10,
  }
}

/** Height above the lowest spot, in feet. Flat ground when nothing is known. Outside the grid the edge carries on. */
export function groundFt(terrain: Terrain | null, at: XY): number {
  if (!terrain) return 0
  const { columns, rows, stepFt, heightsFt } = terrain
  const x = Math.min(columns - 1, Math.max(0, (at.eastFt - terrain.west) / stepFt))
  const y = Math.min(rows - 1, Math.max(0, (at.northFt - terrain.south) / stepFt))
  const [i, j] = [Math.min(columns - 2, Math.floor(x)), Math.min(rows - 2, Math.floor(y))]
  const [u, v] = [x - i, y - j]
  const h = (c: number, r: number) => heightsFt[r * columns + c]
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
}
