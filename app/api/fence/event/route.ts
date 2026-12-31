import { consumeRateLimit } from '@/lib/ops/rate-limit'
import { callerOf, readJson, sameSite } from '@/lib/fence/server/db'
import { isBot, optedOut, readReport, storeReport, trafficOf } from '@/lib/fence/server/events'
import { published } from '@/lib/fence/server/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Always the same empty answer, so the page never has to deal with it and nobody can probe for companies. */
const done = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request: Request) {
  if (!sameSite(request) || optedOut(request) || isBot(request)) return done()
  const report = readReport(await readJson(request, 4_000))
  if (!report || !(await consumeRateLimit(`fence-event:${callerOf(request)}`, 300, 60_000))) return done()
  const site = await published(report.slug)
  if (site.state !== 'open' || !site.company || !site.settings.office.privacy.analytics) return done()
  await storeReport(site.company, report, await trafficOf(site.company, request, report.automated)).catch(() => console.error('[fence] event not stored'))
  return done()
}