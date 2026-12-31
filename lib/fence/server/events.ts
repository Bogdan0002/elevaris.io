import { z } from 'zod'
import { isInternal } from '@/lib/ai-chat/events'
import { isLikelyBot } from '@/lib/previews/events'
import { FENCE_EVENTS, REPEATING_EVENTS, SERVER_EVENTS, type FenceDetails, type FenceEvent } from '../events'
import { cleanDetails } from '../track'
import { db } from './db'
import type { Company } from './store'
import { countProvider } from './usage'

const id = z.string().regex(/^[A-Za-z0-9-]{8,64}$/)
const report = z.object({
  slug: z.string().max(80), event: z.enum(FENCE_EVENTS), id, session: id, visitor: id.optional(),
  device: z.enum(['phone', 'tablet', 'desktop']).optional(), automated: z.boolean().optional(), details: z.unknown(),
})
export type EventReport = z.infer<typeof report>
export const readReport = (raw: unknown) => { const read = report.safeParse(raw); return read.success ? read.data : null }

export const visitSchema = z.object({ session: id, visitor: id.optional(), from: z.unknown() }).optional()

/** The visitor asked not to be counted. The browser checks this too, but an old page may not. */
export const optedOut = (request: Request) => request.headers.get('sec-gpc') === '1' || request.headers.get('dnt') === '1'

/** Our own browsers, tests and test deployments never mix with a prospect on a demo or a homeowner on a live page. */
export const trafficOf = async (company: Pick<Company, 'mode'>, request: Request, automated = false) => ((await isInternal(request, automated)) ? 'internal' as const : company.mode)

const build = () => process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null

async function insert(row: Record<string, unknown>): Promise<boolean> {
  const { error } = await db.from('fence_events').upsert(row, { onConflict: 'event_key', ignoreDuplicates: true })
  if (error) console.error('[fence] event not stored', error.code ?? 'no code')
  return !error
}

/** A demo request never reaches the server, so for a demo the browser is the only one who can say that it was sent. */
const fromBrowser = (event: FenceEvent, company: Pick<Company, 'mode'>) => !SERVER_EVENTS.includes(event) || (event === 'submit_succeeded' && company.mode === 'demo')

export async function storeReport(company: Company, input: EventReport, traffic: 'internal' | 'demo' | 'live'): Promise<boolean> {
  if (!fromBrowser(input.event, company)) return false
  const details = cleanDetails(input.details)
  if (input.event === 'provider_used' && details.provider) await countProvider(company.id, details.provider)
  return insert({
    configurator_id: company.id, event: input.event, event_key: `${company.id}:${input.event}:${REPEATING_EVENTS.includes(input.event) ? input.id : input.session}`,
    session_id: input.session, visitor_id: input.visitor ?? null, traffic, device: input.device ?? null, build: build(), details,
  })
}

export async function recordEvent(companyId: string, event: FenceEvent, key: string, traffic: 'internal' | 'demo' | 'live', more: { session?: string; visitor?: string; details?: FenceDetails } = {}): Promise<void> {
  await insert({
    configurator_id: companyId, event, event_key: `${companyId}:${event}:${key}`, session_id: more.session ?? null, visitor_id: more.visitor ?? null,
    traffic, build: build(), details: cleanDetails(more.details),
  })
}

export const isBot = (request: Request) => isLikelyBot(request.headers.get('user-agent'))
