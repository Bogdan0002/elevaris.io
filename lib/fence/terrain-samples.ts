import type { Terrain } from './property'

/**
 * Two invented grounds around the sample yard, for tests and for showing how a fence follows a slope. They belong to no
 * real place, and any page that shows them has to say so.
 */
const STEP = 10
const [WEST, SOUTH, COLUMNS, ROWS] = [-20, -70, 13, 15]

function invented(name: string, height: (eastFt: number, northFt: number) => number): Terrain {
  const raw = Array.from({ length: COLUMNS * ROWS }, (_, i) => height(WEST + (i % COLUMNS) * STEP, SOUTH + Math.floor(i / COLUMNS) * STEP))
  const low = Math.min(...raw)
  return {
    west: WEST, south: SOUTH, stepFt: STEP, columns: COLUMNS, rows: ROWS, heightsFt: raw.map((value) => Math.round((value - low) * 1000) / 1000),
    source: { name, note: 'Made up to show a slope. Not a real yard.', datum: 'None. Feet above the lowest spot', resolution: `Invented, every ${STEP} ft` },
  }
}

/** Rises 4 ft per 100 ft towards the back of the yard, evenly. */
export const INVENTED_SLOPE = invented('Invented gentle slope', (_, north) => north * 0.04)

const bump = (east: number, north: number, x: number, y: number, size: number) => Math.exp(-((east - x) ** 2 + (north - y) ** 2) / (2 * size * size))
/** Falls to the right, with a dip of about 2.5 ft across the back line and a small rise on the left. */
export const INVENTED_UNEVEN = invented('Invented uneven ground', (east, north) => 3 - east * 0.015 - 2.5 * bump(east, north, 45, 55, 16) + 1.2 * bump(east, north, 0, 30, 14))
