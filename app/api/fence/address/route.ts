import { z } from 'zod'
import { findAddresses } from '@/lib/fence/server/address'
import { FIXTURE_SOURCE, searchFixture } from '@/lib/fence/server/address/fixture'
import { readAddress } from '@/lib/fence/server/address/normalize'
import { callerOf, readJson, sameSite } from '@/lib/fence/server/db'
import { callerLimit } from '@/lib/fence/server/guard'
import { published, usesExamples } from '@/lib/fence/server/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const STATUS = { short: 400, off: 404, limited: 429, unavailable: 503 }
const answer = (body: object, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const no = (code: keyof typeof STATUS) => answer({ ok: false, code }, STATUS[code])

const input = z.object({ slug: z.string().max(80), query: z.string().trim().max(120).refine((query) => readAddress(query) !== null) })
const perCaller = callerLimit(30, 60_000)
const everyone = callerLimit(300, 60_000)

/** Nothing here may be logged: what somebody types is where they live. */
export async function POST(request: Request) {
  if (!sameSite(request)) return no('off')
  if (!perCaller(callerOf(request)) || !everyone('all')) return no('limited')
  const read = input.safeParse(await readJson(request, 2000).catch(() => null))
  if (!read.success) return no('short')
  const { slug, query } = read.data
  const examples = usesExamples(slug)
  if (!examples && process.env.NODE_ENV === 'production' && process.env.FENCE_COUNTY_ADDRESS !== 'on') return no('off')
  const site = await published(slug)
  if (site.state !== 'open' || !site.settings.site.features.addressSearch) return no(site.state === 'unavailable' ? 'unavailable' : 'off')
  const fixtures = examples || process.env.FENCE_FIXTURES === 'on'
  try {
    const { matches, sources } = fixtures ? { matches: await searchFixture(query), sources: [FIXTURE_SOURCE] } : await findAddresses(query, { signal: request.signal })
    const [source, ...also] = sources
    return answer({ ok: true, matches, source, ...(also.length ? { also } : {}) })
  } catch { return no('unavailable') }
}
