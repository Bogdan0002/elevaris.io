import { z } from 'zod'
import { billingEnabled, createTrialCheckout } from '@/lib/ai-chat/billing'
import { isInternal, recordServerEvent } from '@/lib/ai-chat/events'
import { demoByPath } from '@/lib/ai-chat/store'
import { supabaseServer } from '@/lib/db/supabaseServer'
import { consumeRateLimit } from '@/lib/ops/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const body = z.object({
  demo: z.string().max(90), kind: z.enum(['activate', 'assistance']), name: z.string().trim().min(2).max(80), note: z.string().trim().max(500).optional(),
  contact: z.string().trim().max(120).refine((value) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value) || value.replace(/\D/g, '').length >= 10),
  visitor: z.string().regex(/^[A-Za-z0-9-]{8,64}$/).optional(), automated: z.boolean().optional(),
  /** Hidden from people. Only programs fill it in. */
  website: z.string().max(200).optional(),
})

export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: 'invalid' }, { status: 400 })
  const input = parsed.data
  if (input.website) return Response.json({ ok: true })
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  if (!(await consumeRateLimit(`ai-chat-activate:${ip}`, 5, 3_600_000))) return Response.json({ error: 'busy' }, { status: 429 })
  const demo = await demoByPath(input.demo).catch(() => undefined)
  if (!demo || demo.status !== 'approved') return Response.json({ error: 'gone' }, { status: 404 })

  const internal = demo.is_test || await isInternal(request, input.automated)
  const { error } = await supabaseServer.from('ai_chat_activations').insert({ demo_id: demo.id, kind: input.kind, name: input.name, contact: input.contact, note: input.note || null, visitor_id: input.visitor || null, internal })
  if (error) { console.error('[ai-chat] request not saved', error.message); return Response.json({ error: 'error' }, { status: 503 }) }
  await recordServerEvent(demo.id, 'chat_request_sent', input.visitor || crypto.randomUUID(), internal, input.visitor)

  if (input.kind === 'activate' && billingEnabled()) {
    try { return Response.json({ ok: true, checkout: await createTrialCheckout(demo, new URL(request.url).origin, internal) }) } catch (failed) { console.error('[ai-chat] checkout failed', failed instanceof Error ? failed.message : 'unknown') }
  }
  return Response.json({ ok: true })
}
