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
