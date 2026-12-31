import type { Block } from './route'

/**
 * The invented sample yard, in feet. East is x, north is y, and the house's back left corner is at (15, 0).
 * The aerial picture is rendered from the 3D model of this same yard, so a corner drawn on the picture stands on the
 * same grass in 3D. Nothing here is a parcel line.
 */
export const YARD = {
  house: { west: 15, east: 65, south: -34, north: 0 } satisfies Block,
  patio: { west: 25, east: 47, south: 0, north: 13 } satisfies Block,
  driveway: { west: 45, east: 62, south: -62, north: -34 } satisfies Block,
  street: { south: -82, north: -62 },
  /** Stepping stones from the front to the side gate, and into the yard at y=15. */
  path: { east: 6, gateNorth: 15 },
  tree: { eastFt: 62, northFt: 34, radius: 9 },
  neighbors: [
    { west: 118, east: 166, south: -36, north: 2 },
    { west: 8, east: 60, south: 92, north: 124 },
  ] satisfies Block[],
  /** What the aerial picture covers. Points can only be drawn inside it. */
  picture: { west: -70, east: 150, south: -80, north: 110 } satisfies Block,
  /** What Fit shows before anything is drawn. */
  view: { west: -15, east: 95, south: -48, north: 78 } satisfies Block,
}

export const SAMPLE_ROUTE = [[0, 0], [0, 60], [80, 60], [80, 0]] as const
export const SAMPLE_GATE_FT = 15
/** Pictures of the sample yard with the sample line, for the homepage. */
export const YARD_LINE = '/fence/yard/line.webp'
export const YARD_IMAGE = '/fence/yard/aerial.webp'
export const YARD_IMAGE_SMALL = '/fence/yard/aerial-s.webp'
