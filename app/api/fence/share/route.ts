import { z } from 'zod'
import { consumeRateLimit } from '@/lib/ops/rate-limit'
import { designQuery, readDesignQuery } from '@/lib/fence/design'
import { callerOf, readJson, sameSite } from '@/lib/fence/server/db'
import { landingPath } from '@/lib/fence/server/site'
import { publicPath, published } from '@/lib/fence/server/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const body = z.object({ slug: z.string().max(80), query: z.string().max(600) })

/**
 * Turns a design into its full link. The choices are read and written again from the company's list, so nothing else that
 * was in the query comes out. Nothing is stored: a design is short enough to be its own link.
 */
export async function POST(request: Request) {
  const read = body.safeParse(await readJson(request, 2_000))
  if (!read.success || !sameSite(request)) return Response.json({ ok: false, code: 'invalid' }, { status: 400 })
  if (!(await consumeRateLimit(`fence-share:${callerOf(request)}`, 60, 3_600_000))) return Response.json({ ok: false, code: 'limited' }, { status: 429 })
  const site = await published(read.data.slug)
  if (site.state !== 'open' || !site.settings.site.features.sharing) return Response.json({ ok: false, code: 'closed' }, { status: 403 })
  const found = readDesignQuery(Object.fromEntries(new URLSearchParams(read.data.query)), site.settings.site)
  if (!found) return Response.json({ ok: false, code: 'invalid' }, { status: 400 })
  return Response.json({ ok: true, path: `${site.settings.site.pages === 'landing' ? landingPath(read.data.slug) : publicPath(read.data.slug)}?${designQuery(found.look)}`, adjusted: found.adjusted })
}