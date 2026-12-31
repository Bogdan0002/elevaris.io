import { consumeRateLimit } from '@/lib/ops/rate-limit'
import type { Look } from '@/lib/fence/design'
import { newReference, type ContactErrors } from '@/lib/fence/request'
import { readCameFrom } from '@/lib/fence/source'
import { afterwards, callerOf, readJson, sameSite } from '@/lib/fence/server/db'
import { runDeliveries } from '@/lib/fence/server/delivery'
import { recordEvent, trafficOf } from '@/lib/fence/server/events'
import { saveRequest } from '@/lib/fence/server/leads'
import { adsOn } from '@/lib/fence/server/site'
import { published, recentlyOffered } from '@/lib/fence/server/store'
import { envelopeSchema, MOST_BYTES, rebuild } from '@/lib/fence/server/submit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const STATUS = { invalid: 400, limited: 429, closed: 403, server: 503 } as const
const no = (code: keyof typeof STATUS, fields?: ContactErrors) => Response.json({ ok: false, code, ...(fields ? { fields } : {}) }, { status: STATUS[code] })

/** Takes a homeowner's request for a live company. A demo keeps its requests in the browser and is refused here. */
export async function POST(request: Request) {
  if (!sameSite(request)) return no('invalid')
  const envelope = envelopeSchema.safeParse(await readJson(request, MOST_BYTES))
  if (!envelope.success) return no('invalid')
  const { slug, key, website, visit } = envelope.data
  // A program that filled in the hidden field gets a friendly answer and learns nothing.
  if (website) return Response.json({ ok: true, reference: newReference('F'), delivery: 'saved' })
  if (!(await consumeRateLimit(`fence-submit:${callerOf(request)}`, 12, 3_600_000))) return no('limited')

  const site = await published(slug)
  if (site.state === 'unavailable') return no('server')
  // The published settings decide, never anything in the request or in the address.
  if (site.state !== 'open' || site.settings.site.mode !== 'live' || !site.company) return no('closed')
  const { company, settings, versionId } = site
  try {
    const built = await rebuild(envelope.data.request, settings.site, (look: Look) => recentlyOffered(company, look))
    if (!built.ok) return no('invalid', built.fields)
    const traffic = await trafficOf(company, request)
    const saved = await saveRequest(company, versionId, settings, { key, request: built.request, picture: built.picture, internal: traffic === 'internal', visit: readCameFrom(visit?.from, settings.site.campaigns?.map((item) => item.slug) ?? []) })
    if (saved.state === 'limited' || saved.state === 'closed') return no(saved.state)
    if (saved.state === 'saved') {
      if (settings.office.privacy.analytics) await recordEvent(company.id, 'submit_succeeded', visit?.session ?? key, traffic, { ...visit, details: { ...readCameFrom(visit?.from), path: built.request.design ? 'design' : 'quick', length: built.request.yard.lengthStatus } })
      if (saved.queued) afterwards(runDeliveries({ leadId: saved.id }))
    }
    // Only the two ends of the range. How it was worked out stays with the company.
    const range = saved.estimate?.status === 'ready' ? { lowCents: saved.estimate.lowCents, highCents: saved.estimate.highCents } : null
    return Response.json({ ok: true, reference: saved.reference, delivery: saved.queued ? 'queued' : 'saved',
      // Not for our own browsers. A repeat gets it too, because the first answer may have been lost, and the key stays the same.
      ...(adsOn(settings.site) && traffic === 'live' ? { measure: true } : {}), ...(settings.site.pricing === 'instant-range' ? { estimate: range } : {}) })
  } catch {
    console.error('[fence] request not saved', slug)
    return no('server')
  }
}