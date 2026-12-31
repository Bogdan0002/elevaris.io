import type { XY } from '../route'
import { insideRing, ringDistance } from '../suggest'

/**
 * Estimates how high the eaves and the ridge of a house are from classified laser points. An experiment: nothing here
 * downloads anything, and nothing on the site uses it yet. It says null whenever the points don't agree with each other.
 */
export interface LaserPoint extends XY {
  heightFt: number
  /** ASPRS classes: 2 is ground, 6 is a building, 3 to 5 are plants. */
  kind: number
}
export interface RoofEstimate {
  /** Above the ground beside the house, in feet. */
  eaveFt: number
  ridgeFt: number
  /** Share of the footprint that has roof points. */
  covered: number
  points: number
}

const GROUND = 2
const BUILDING = 6
const CELL_FT = 4
const share = (sorted: number[], at: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * at)))]
const sort = (values: number[]) => [...values].sort((a, b) => a - b)

export function estimateRoof(points: readonly LaserPoint[], footprint: readonly XY[]): RoofEstimate | null {
  if (footprint.length < 3) return null
  const ground = sort(points.filter((p) => p.kind === GROUND && !insideRing(footprint, p) && ringDistance(footprint, p) < 20).map((p) => p.heightFt))
  // On a steep lot one ground height for the whole house would be a guess.
  if (ground.length < 12 || share(ground, 0.9) - share(ground, 0.1) > 4) return null
  const level = share(ground, 0.5)

  const cells = new Map<string, LaserPoint[]>()
  const cellOf = (p: XY) => [Math.floor(p.eastFt / CELL_FT), Math.floor(p.northFt / CELL_FT)]
  const roof = points.filter((p) => p.kind === BUILDING && insideRing(footprint, p))
  for (const p of roof) { const key = cellOf(p).join(); cells.set(key, [...(cells.get(key) ?? []), p]) }
  // A roof is a surface: a point far off everything around it is a bird, a branch or a chimney.
  const smooth = roof.filter((p) => {
    const [x, y] = cellOf(p)
    const around: number[] = []
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of cells.get(`${x + i},${y + j}`) ?? []) if (q !== p) around.push(q.heightFt)
    return around.length >= 4 && Math.abs(p.heightFt - share(sort(around), 0.5)) < 4
  })
  if (smooth.length < 60 || smooth.length < roof.length * 0.8) return null

  let [all, hit] = [0, 0]
  const taken = new Set(smooth.map((p) => cellOf(p).join()))
  const [west, east, south, north] = [Math.min(...footprint.map((p) => p.eastFt)), Math.max(...footprint.map((p) => p.eastFt)), Math.min(...footprint.map((p) => p.northFt)), Math.max(...footprint.map((p) => p.northFt))]
  for (let x = Math.floor(west / CELL_FT); x * CELL_FT < east; x++) for (let y = Math.floor(south / CELL_FT); y * CELL_FT < north; y++) {
    if (!insideRing(footprint, { eastFt: (x + 0.5) * CELL_FT, northFt: (y + 0.5) * CELL_FT })) continue
    all++
    if (taken.has(`${x},${y}`)) hit++
  }
  const covered = all ? hit / all : 0
  if (covered < 0.75) return null

  const edge = sort(smooth.filter((p) => ringDistance(footprint, p) < 2.5).map((p) => p.heightFt - level))
  if (edge.length < 12) return null
  // Low points along the edge are the eaves, also under a gable, where the rest of the edge climbs to the ridge.
  const eaveFt = share(edge, 0.15)
  const ridgeFt = share(sort(smooth.map((p) => p.heightFt - level)), 0.99)
  if (eaveFt < 6 || eaveFt > 40 || ridgeFt - eaveFt < -0.5 || ridgeFt - eaveFt > 25) return null
  const tenths = (value: number) => Math.round(value * 10) / 10
  return { eaveFt: tenths(eaveFt), ridgeFt: tenths(Math.max(eaveFt, ridgeFt)), covered: Math.round(covered * 100) / 100, points: smooth.length }
}
