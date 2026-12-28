import { z } from 'zod'
import { isInternal, recordServerEvent } from '@/lib/ai-chat/events'
import { demoByPath, demoPath } from '@/lib/ai-chat/store'
import { INSTALLERS, type Installer } from '@/lib/ai-chat/track-list'
import { supabaseServer } from '@/lib/db/supabaseServer'
import { consumeRateLimit } from '@/lib/ops/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const id = z.string().regex(/^[A-Za-z0-9-]{8,64}$/)
const body = z.object({
  demo: z.string().max(90), installer: z.enum(Object.keys(INSTALLERS) as [Installer, ...Installer[]]), name: z.string().trim().min(2).max(80),
  /** Left out when they agreed to the number we already have. */
  phone: z.string().trim().max(40).refine((value) => { const digits = value.replace(/\D/g, ''); return digits.length >= 10 && digits.length <= 15 }).optional(),
  helper: z.string().trim().max(200).optional(), visit: id.optional(), visitor: id.optional(), automated: z.boolean().optional(),
  /** Hidden from people. Only programs fill it in. */
  website: z.string().max(200).optional(),
})

/** Tells us right away, for example through a GoHighLevel workflow with an inbound webhook. Optional. */
async function notify(message: Record<string, string>) {
  const url = process.env.AI_CHAT_NOTIFY_URL
  if (!url?.startsWith('https://')) return
  await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(message), signal: AbortSignal.timeout(5000), cache: 'no-store' }).catch(() => console.error('[ai-chat] nobody was notified'))
}

export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: 'invalid' }, { status: 400 })
  const input = parsed.data
  if (input.website) return Response.json({ ok: true })
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  if (!(await consumeRateLimit(`ai-chat-activate:${ip}`, 5, 3_600_000))) return Response.json({ error: 'busy' }, { status: 429 })
  const demo = await demoByPath(input.demo).catch(() => undefined)
  if (!demo || demo.status !== 'approved') return Response.json({ error: 'gone' }, { status: 404 })
  const contact = input.phone || demo.brand.owner?.phone
  if (!contact) return Response.json({ error: 'invalid' }, { status: 400 })

  const internal = demo.is_test || await isInternal(request, input.automated)
  const note = `${INSTALLERS[input.installer]}${input.helper ? `: ${input.helper}` : ''}`
  const { error } = await supabaseServer.from('ai_chat_activations').insert({ demo_id: demo.id, kind: 'activate', name: input.name, contact, note, visitor_id: input.visitor || null, internal })
  if (error) { console.error('[ai-chat] request not saved', error.message); return Response.json({ error: 'error' }, { status: 503 }) }
  await recordServerEvent(demo.id, 'chat_request_sent', input.visit || crypto.randomUUID(), internal, { visitor: input.visitor, session: input.visit, metadata: { installer: input.installer } })
  await notify({ business: demo.knowledge?.business.name || demo.domain, website: demo.domain, name: input.name, phone: contact, installation: note, demo: `https://www.elevaris.app${demoPath(demo)}`, test: internal ? 'yes' : 'no' })
  return Response.json({ ok: true })
}