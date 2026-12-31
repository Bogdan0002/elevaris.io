import { readFile, stat } from 'node:fs/promises'
import { z } from 'zod'
import { localPlane, type GeoPoint } from '../../geo'
import type { House, Roof, Source } from '../../property'
import { signedArea, type XY } from '../../route'
import { insideRing, ringDistance, simplifyRing } from '../../suggest'
import { LOT_FIXTURES } from '../lots/fixtures'

/** Heights are above the ground beside the building, in meters. They never mix with the height of the ground itself. */
export interface Footprint {
  ring: GeoPoint[]
  heightM: number | null
  roofHeightM: number | null
  roof: Roof | null
}
export interface BuildingProvider { id: 'file' | 'fixture'; near(at: GeoPoint, reachFt: number): Promise<{ footprints: Footprint[]; source: Source }> }

const FT = 0.3048
/** Smaller footprints are sheds, not homes. */
const HOUSE_SQFT = 450
const SHED_SQFT = 40

/** Turns footprints into the house and the rest. Unknown heights stay unknown: the drawing says when it guesses. */
export function sortBuildings(footprints: Footprint[], at: GeoPoint, lot: readonly XY[] | null, source: Source): { house: House | null; others: House[] } {
  const plane = localPlane(at)
  const here: XY = { eastFt: 0, northFt: 0 }
  const found = footprints.map((item) => {
    const ring = simplifyRing(item.ring.map(plane.toFeet), 0.3).map((p) => ({ eastFt: Math.round(p.eastFt * 100) / 100 + 0, northFt: Math.round(p.northFt * 100) / 100 + 0 }))
    const tall = item.heightM !== null && item.heightM >= 2 && item.heightM <= 60 ? item.heightM / FT : null
    // Only a flat roof has its eaves at the top. Any other roof needs its own height for that.
    const roofFt = item.roof === 'flat' ? 0 : item.roofHeightM !== null && item.roofHeightM >= 0 ? item.roofHeightM / FT : null
    const wallFt = tall !== null && roofFt !== null && tall - roofFt >= 5 ? tall - roofFt : null
    return { sqft: ring.length > 2 ? Math.abs(signedArea(ring)) : 0, building: { ring, wallFt, ridgeFt: tall, roof: item.roof, source } satisfies House }
  }).filter(({ sqft, building: { ring } }) => {
    if (sqft < SHED_SQFT) return false
    if (!lot) return insideRing(ring, here) || ringDistance(ring, here) < 5
    const middle = ring.reduce((sum, p) => ({ eastFt: sum.eastFt + p.eastFt / ring.length, northFt: sum.northFt + p.northFt / ring.length }), here)
    return insideRing(lot, middle) || ring.some((p) => insideRing(lot, p) && ringDistance(lot, p) > 1)
  }).sort((a, b) => b.sqft - a.sqft)

  const homes = found.filter(({ sqft, building }) => {
    const { ring } = building
    const middle = ring.reduce((sum, p) => ({ eastFt: sum.eastFt + p.eastFt / ring.length, northFt: sum.northFt + p.northFt / ring.length }), here)
    return sqft >= HOUSE_SQFT && (!lot || insideRing(lot, middle))
  })
  // Two big buildings on one lot: the asked spot decides, otherwise nobody knows which one is the home.
  const clear = homes.length === 1 || (homes.length > 1 && homes[1].sqft < homes[0].sqft * 0.6)
  const home = clear ? homes[0] : homes.find(({ building }) => insideRing(building.ring, here))
  return { house: home?.building ?? null, others: found.filter((item) => item !== home).slice(0, 12).map((item) => item.building) }
}

// ---- A small file made from Overture Maps ----------------------------------------------------

const clip = z.object({
  release: z.string().max(40),
  made: z.string().max(40),
  buildings: z.array(z.object({ ring: z.array(z.tuple([z.number(), z.number()])).min(3).max(2000), height: z.number().nullable(), roofHeight: z.number().nullable(), roofShape: z.string().max(40).nullable() })),
})
const ROOFS: Record<string, Roof> = { flat: 'flat', gabled: 'gable', hipped: 'hip' }
const MAX_FILE_BYTES = 40_000_000

interface Loaded { path: string; changed: number; release: string; items: (Footprint & { west: number; east: number; south: number; north: number })[] }
let loaded: Loaded | null = null

async function load(path: string): Promise<Loaded> {
  const { mtimeMs, size } = await stat(path)
  if (loaded?.path === path && loaded.changed === mtimeMs) return loaded
  if (size > MAX_FILE_BYTES) throw new Error('buildings file too big')
  const { release, buildings } = clip.parse(JSON.parse(await readFile(path, 'utf8')))
  const items = buildings.map(({ ring, height, roofHeight, roofShape }) => {
    const [x, y] = [ring.map((p) => p[0]), ring.map((p) => p[1])]
    return { ring: ring.map(([longitude, latitude]) => ({ longitude, latitude })), heightM: height, roofHeightM: roofHeight, roof: roofShape ? ROOFS[roofShape] ?? null : null, west: Math.min(...x), east: Math.max(...x), south: Math.min(...y), north: Math.max(...y) }
  })
  loaded = { path, changed: mtimeMs, release, items }
  return loaded
}

export const overtureFile = (path: string): BuildingProvider => ({
  id: 'file',
  async near(at, reachFt) {
    const { release, items } = await load(path)
    const plane = localPlane(at)
    const [low, high] = [plane.toGeo({ eastFt: -reachFt, northFt: -reachFt }), plane.toGeo({ eastFt: reachFt, northFt: reachFt })]
    return {
      footprints: items.filter((item) => item.east >= low.longitude && item.west <= high.longitude && item.north >= low.latitude && item.south <= high.latitude),
      source: { name: 'Overture Maps Foundation', note: '© OpenStreetMap contributors, Overture Maps Foundation. Open Database License. Outlines can be out of date.', url: 'https://docs.overturemaps.org/attribution/', date: release.slice(0, 10) },
    }
  },
})

/** Made-up buildings on the made-up lots. The lot with the hole has none, to test a missing house. */
export const buildingFixture = (): BuildingProvider => ({
  id: 'fixture',
  async near(at) {
    const lot = LOT_FIXTURES.find((item) => Math.abs(item.at.longitude - at.longitude) < 0.002 && Math.abs(item.at.latitude - at.latitude) < 0.002)
    const plane = lot && localPlane(lot.at)
    const turn = lot?.name === 'rotated' ? (27 * Math.PI) / 180 : 0
    const ring = (west: number, south: number, east: number, north: number) => [[west, south], [east, south], [east, north], [west, north]].map(([x, y]) => plane!.toGeo({ eastFt: x * Math.cos(turn) - y * Math.sin(turn), northFt: x * Math.sin(turn) + y * Math.cos(turn) }))
    const footprints: Footprint[] = !lot || ['hole', 'street', 'nothing around'].includes(lot.name) ? [] : [
      { ring: ring(-25, -33, 25, 1), heightM: 5.4, roofHeightM: 2.4, roof: 'gable' },
      { ring: ring(24, 34, 34, 42), heightM: null, roofHeightM: null, roof: null },
    ]
    return { footprints, source: { name: 'Invented test house', note: 'Made up. No real address.' } }
  },
})
