import { timingSafeEqual } from 'crypto'
import { attention, runDeliveries } from '@/lib/fence/server/delivery'
import { deleteOldRequests } from '@/lib/fence/server/leads'
import { companies, versionSettings } from '@/lib/fence/server/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

function allowed(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  const [given, wanted] = [Buffer.from(request.headers.get('authorization') ?? ''), Buffer.from(`Bearer ${secret}`)]
  return Boolean(secret) && given.length === wanted.length && timingSafeEqual(given, wanted)
}

/** For a timer. Vercel sends CRON_SECRET by itself. Tries waiting deliveries again and deletes requests that are past their time. */
export async function GET(request: Request) {
  if (!allowed(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const deliveries = await runDeliveries({ most: 10 })
    let deleted = 0
    for (const company of await companies()) {
      const settings = company.published_id ? await versionSettings(company, company.published_id) : null
      if (settings) deleted += await deleteOldRequests(company, settings.office.privacy.keepRequestsDays)
    }
    // Whatever calls this can raise an alarm when `attention` is not empty.
    return Response.json({ ...deliveries, deleted, attention: await attention() })
  } catch {
    console.error('[fence] delivery run failed')
    return Response.json({ error: 'The run did not finish' }, { status: 503 })
  }
}