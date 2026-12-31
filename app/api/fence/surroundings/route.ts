import { z } from 'zod'
import type { Surroundings } from '@/lib/fence/property'
import { callerOf, readJson, sameSite } from '@/lib/fence/server/db'
import { callerLimit } from '@/lib/fence/server/guard'
import { published, usesExamples } from '@/lib/fence/server/store'
import { chosenBuildings, chosenTerrain, findSurroundings } from '@/lib/fence/server/surroundings'
import { buildingFixture } from '@/lib/fence/server/surroundings/buildings'
import { takeUse } from '@/lib/fence/server/usage'
import { consumeRateLimit } from '@/lib/ops/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 15

const feet = z.number().min(-5000).max(5000)
const body = z.object({ slug: z.string().max(80), longitude: z.number().min(-180).max(180), latitude: z.number().min(-90).max(90), lot: z.array(z.object({ eastFt: feet, northFt: feet })).min(3).max(400).optional() })
const mayAsk = callerLimit(10, 60_000)
const nothing: Surroundings = { house: null, others: [], terrain: null }
const say = (answer: Surroundings, status = 200) => Response.json(answer, { status, headers: { 'Cache-Control': 'no-store' } })

/** House and ground around a confirmed spot, in feet around it. An empty answer means unknown, never flat and empty land. */
export async function POST(request: Request) {
  if (!sameSite(request)) return Response.json({ error: 'not allowed' }, { status: 403 })
  const parsed = body.safeParse(await readJson(request, 40_000))
  if (!parsed.success) return Response.json({ error: 'invalid' }, { status: 400 })
  const { slug, lot, ...at } = parsed.data
  const caller = callerOf(request)
  if (!mayAsk(caller)) return say(nothing, 429)
  const site = await published(slug)
  if (site.state !== 'open') return Response.json({ error: 'gone' }, { status: 404 })
  const { features } = site.settings.site
  if (usesExamples(slug)) return say(await findSurroundings(at, lot ?? null, { terrain: null, buildings: buildingFixture(), signal: request.signal }))
  let terrain = features.terrain ? chosenTerrain() : null
  let buildings = features.lotLines || features.terrain ? chosenBuildings() : null
  if (!terrain && !buildings) return say(nothing)
  if (!(await consumeRateLimit(`fence-surroundings:${caller}`, 30, 3_600_000))) return say(nothing, 429)
  if (terrain && !(await takeUse(slug, 'terrain'))) terrain = null
  if (buildings && !(await takeUse(slug, 'building'))) buildings = null
  return say(await findSurroundings(at, lot ?? null, { terrain, buildings, signal: request.signal }))
}
