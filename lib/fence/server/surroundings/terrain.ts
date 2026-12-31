import { localPlane, type GeoPoint } from '../../geo'
import type { Terrain } from '../../property'
import type { XY } from '../../route'
import { askJson, BadAnswer, type Fetch } from '../ask'

/** At most this many samples each way, in one request. */
const MOST = 12
const MARGIN_FT = 15
const MIN_STEP_FT = 5
/** A bigger area would need steps too coarse to say anything about a fence. */
const MAX_SPAN_FT = 1200
const FT = 0.3048
/** Less than this over the whole yard is below what the data can tell apart. */
export const FLAT_FT = 0.3

export interface Grid { west: number; south: number; stepFt: number; columns: number; rows: number }

/** A grid over the lot and a little around it, or 200 ft around the spot when there is no lot. */
export function gridOver(ring: readonly XY[] | null): Grid | null {
  const points = ring?.length ? ring : [{ eastFt: -85, northFt: -85 }, { eastFt: 85, northFt: 85 }]
  const range = (values: number[]) => [Math.min(...values) - MARGIN_FT, Math.max(...values) + MARGIN_FT]
  const [west, east] = range(points.map((p) => p.eastFt))
  const [south, north] = range(points.map((p) => p.northFt))
  const span = Math.max(east - west, north - south)
  if (!Number.isFinite(span) || span > MAX_SPAN_FT) return null
  const stepFt = Math.max(MIN_STEP_FT, Math.ceil(span / (MOST - 1)))
  return { west, south, stepFt, columns: Math.ceil((east - west) / stepFt) + 1, rows: Math.ceil((north - south) / stepFt) + 1 }
}

export interface TerrainProvider { id: 'usgs' | 'fixture'; read(at: GeoPoint, grid: Grid, signal: AbortSignal): Promise<Terrain | null> }

/** Meters or null per grid spot, row by row from the south-west, plus the coarsest source cell in meters. */
export function readSamples(body: unknown, count: number): { meters: (number | null)[]; cellM: number | null } {
  const { samples, error } = (body ?? {}) as { samples?: unknown; error?: unknown }
  if (error || !Array.isArray(samples)) throw new BadAnswer('no samples')
  const meters: (number | null)[] = Array(count).fill(null)
  let cellM: number | null = null
  for (const sample of samples as { locationId?: unknown; value?: unknown; resolution?: unknown }[]) {
    const id = Number(sample?.locationId)
    if (!Number.isInteger(id) || id < 0 || id >= count) throw new BadAnswer('sample number')
    // The service sends numbers as text, and "NoData" where it knows nothing.
    const value = typeof sample.value === 'number' ? sample.value : typeof sample.value === 'string' && /^\s*-?\d+(\.\d+)?(e[+-]?\d+)?\s*$/i.test(sample.value) ? Number(sample.value) : NaN
    meters[id] = value > -500 && value < 9000 ? value : null
    const cell = Number(sample.resolution)
    if (cell > 0) cellM = Math.max(cellM ?? 0, cell)
  }
  return { meters, cellM }
}

/** Feet above the lowest sample. A few gaps are filled from the samples beside them, more than that is no terrain. */
export function terrainFrom(grid: Grid, meters: (number | null)[], cellM: number | null, date: string): Terrain | null {
  const { columns, rows } = grid
  const gaps = meters.filter((value) => value === null).length
  if (gaps > meters.length * 0.1) return null
  const filled = [...meters]
  for (let round = 0; round < MOST && filled.includes(null); round++) {
    const before = [...filled]
    before.forEach((value, i) => {
      if (value !== null) return
      const [c, r] = [i % columns, Math.floor(i / columns)]
      const beside = [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].flatMap(([x, y]) => { const v = x >= 0 && y >= 0 && x < columns && y < rows ? before[y * columns + x] : null; return v === null ? [] : [v] })
      if (beside.length) filled[i] = beside.reduce((sum, v) => sum + v, 0) / beside.length
    })
  }
  if (filled.includes(null)) return null
  const known = filled as number[]
  const low = Math.min(...known)
  const heightsFt = known.map((value) => (value - low) / FT)
  const flat = Math.max(...heightsFt) <= FLAT_FT
  const notes = [
    'Bare ground without buildings or trees.',
    flat ? 'This yard is practically flat.' : 'Good for the general slope, not for the height of a single post.',
    gaps ? `${gaps} of ${meters.length} spots were missing and are filled from the spots beside them.` : '',
  ]
  return { ...grid, heightsFt, lowestM: Math.round(low * 10) / 10, source: { name: 'U.S. Geological Survey, 3D Elevation Program', note: notes.filter(Boolean).join(' '), url: 'https://www.usgs.gov/3d-elevation-program', date, datum: 'NAVD88', resolution: cellM ? `${cellM} m source grid, sampled every ${grid.stepFt} ft` : `Sampled every ${grid.stepFt} ft` } }
}

const USGS = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/getSamples'

export function usgs(send: Fetch = fetch): TerrainProvider {
  return {
    id: 'usgs',
    async read(at, grid, signal) {
      const plane = localPlane(at)
      const points = Array.from({ length: grid.rows * grid.columns }, (_, i) => {
        const geo = plane.toGeo({ eastFt: grid.west + (i % grid.columns) * grid.stepFt, northFt: grid.south + Math.floor(i / grid.columns) * grid.stepFt })
        return [geo.longitude, geo.latitude]
      })
      // Without the spatial reference inside the geometry this service quietly answers "NoData".
      const body = new URLSearchParams({ geometry: JSON.stringify({ points, spatialReference: { wkid: 4326 } }), geometryType: 'esriGeometryMultipoint', returnFirstValueOnly: 'true', interpolation: 'RSP_BilinearInterpolation', f: 'json' })
      const { meters, cellM } = readSamples(await askJson(send, USGS, { method: 'POST', body, signal }), points.length)
      return terrainFrom(grid, meters, cellM, new Date().toISOString().slice(0, 10))
    },
  }
}
