import { z } from 'zod'
import type { LotAnswer } from '@/lib/fence/property'
import { callerOf, readJson, sameSite } from '@/lib/fence/server/db'
import { callerLimit } from '@/lib/fence/server/guard'
import { findLot } from '@/lib/fence/server/lots'
import { chosenProvider, fixture } from '@/lib/fence/server/lots/providers'
import { published, usesExamples } from '@/lib/fence/server/store'
import { takeUse } from '@/lib/fence/server/usage'
import { consumeRateLimit } from '@/lib/ops/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 15

const body = z.object({ slug: z.string().max(80), longitude: z.number().min(-180).max(180), latitude: z.number().min(-90).max(90) })
const mayAsk = callerLimit(10, 60_000)
const say = (answer: LotAnswer, status = 200) => Response.json(answer, { status, headers: { 'Cache-Control': 'no-store' } })

/** The lot at a confirmed spot, in feet around that spot. The answer has no place on earth in it, and nothing is kept. */
export async function POST(request: Request) {
  if (!sameSite(request)) return Response.json({ error: 'not allowed' }, { status: 403 })
  const parsed = body.safeParse(await readJson(request, 1000))
  if (!parsed.success) return Response.json({ error: 'invalid' }, { status: 400 })
  const { slug, ...at } = parsed.data
  const caller = callerOf(request)
  if (!mayAsk(caller)) return say({ status: 'limited' }, 429)
  const site = await published(slug)
  if (site.state !== 'open') return Response.json({ error: 'gone' }, { status: 404 })
  const examples = usesExamples(slug)
  const provider = site.settings.site.features.lotLines ? (examples ? fixture() : chosenProvider()) : null
  if (!provider) return say({ status: 'unavailable' })
  if (provider.covers(at) === 'no') return say({ status: 'outside' })
  // Made-up lots ask nobody and cost nothing, so they don't use up a daily limit.
  if (!examples && (!(await consumeRateLimit(`fence-lot:${caller}`, 30, 3_600_000)) || !(await takeUse(slug, 'lot')))) return say({ status: 'limited' }, 429)
  return say(await findLot(at, { provider, signal: request.signal }))
}
