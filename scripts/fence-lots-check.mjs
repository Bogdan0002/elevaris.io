/**
 * Asks the live county and USGS services about a few public places in Tampa, through the same code the site uses.
 * Prints only counts and sizes, and saves nothing. Run it before switching FENCE_LOTS or FENCE_TERRAIN on:
 *
 *   npx -y tsx scripts/fence-lots-check.mjs
 */
import { findLot } from '../lib/fence/server/lots/index.ts'
import { hillsborough } from '../lib/fence/server/lots/providers.ts'
import { findSurroundings } from '../lib/fence/server/surroundings/index.ts'
import { usgs } from '../lib/fence/server/surroundings/terrain.ts'
import { signedArea } from '../lib/fence/route.ts'

const PLACES = [
  ['Old City Hall, Tampa', -82.4571, 27.9476],
  ['Curtis Hixon Waterfront Park', -82.462, 27.949],
  ['Franklin Street, on the road', -82.4584, 27.9475],
  ['Open water in Tampa Bay', -82.5, 27.8],
  ['City Hall, St. Petersburg', -82.6365, 27.7716],
]
const awake = setInterval(() => undefined, 1000)
for (const [name, longitude, latitude] of PLACES) {
  const at = { longitude, latitude }
  let began = Date.now()
  const answer = await findLot(at, { provider: hillsborough() })
  const lots = answer.status === 'found' ? [answer.lot] : answer.status === 'several' ? answer.lots : []
  console.log(`${name}: ${answer.status}${lots.map((lot) => `, ${lot.ring.length} corners, ${Math.round(signedArea(lot.ring)).toLocaleString('en-US')} sq ft, ${lot.holes.length} holes`).join('')} (${Date.now() - began} ms)`)
  if (answer.status !== 'found') continue
  began = Date.now()
  const { terrain } = await findSurroundings(at, answer.lot.ring, { terrain: usgs(), buildings: null })
  console.log(terrain ? `  ground: ${terrain.columns} x ${terrain.rows} samples, ${Math.max(...terrain.heightsFt).toFixed(1)} ft between lowest and highest, ${terrain.source.datum}, ${terrain.source.resolution} (${Date.now() - began} ms)` : '  ground: no answer')
}
clearInterval(awake)
