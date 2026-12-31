import type { GeoPoint } from '../../geo'
import type { Surroundings } from '../../property'
import type { XY } from '../../route'
import { Busy, kindOf } from '../ask'
import { guard, Refused, type Guard } from '../guard'
import { buildingFixture, overtureFile, sortBuildings, type BuildingProvider } from './buildings'
import { gridOver, usgs, type TerrainProvider } from './terrain'

type Env = Record<string, string | undefined>
export const chosenTerrain = (env: Env = process.env): TerrainProvider | null => (env.FENCE_TERRAIN === 'usgs' ? usgs() : null)
export function chosenBuildings(env: Env = process.env): BuildingProvider | null {
  if (env.FENCE_BUILDINGS === 'file') return env.FENCE_BUILDINGS_FILE ? overtureFile(env.FENCE_BUILDINGS_FILE) : null
  return env.FENCE_BUILDINGS === 'fixture' && env.NODE_ENV !== 'production' ? buildingFixture() : null
}

const shared = guard({ again: (error) => error instanceof Busy })

/** House and ground around a spot. Either can be missing without the other, and nothing here is needed to draw a fence. */
export async function findSurroundings(at: GeoPoint, lot: readonly XY[] | null, options: { terrain: TerrainProvider | null; buildings: BuildingProvider | null; guard?: Guard; signal?: AbortSignal }): Promise<Surroundings> {
  const quiet = async <T>(name: string, work: Promise<T>, otherwise: T): Promise<T> => {
    try { return await work } catch (error) {
      if (!(error instanceof Refused) && !options.signal?.aborted) console.error('[fence] lookup failed', name, kindOf(error))
      return otherwise
    }
  }
  const { terrain, buildings } = options
  const grid = terrain && gridOver(lot)
  const reach = Math.min(1500, Math.max(150, ...(lot ?? []).map((p) => Math.hypot(p.eastFt, p.northFt) + 20)))
  const [ground, built] = await Promise.all([
    terrain && grid ? quiet('terrain', (options.guard ?? shared).run((signal) => terrain.read(at, grid, signal), options.signal), null) : null,
    buildings ? quiet('buildings', buildings.near(at, reach).then(({ footprints, source }) => sortBuildings(footprints, at, lot, source)), { house: null, others: [] }) : { house: null, others: [] },
  ])
  return { ...built, terrain: ground }
}
