import { z } from 'zod'
import { answerChat, CHAT_MODEL, mostItCosts, type ChatChunk, type ChatResult } from '@/lib/ai-chat/chat'
import { isInternal, recordServerEvent } from '@/lib/ai-chat/events'
import { demoByPath, reserveMessage, settleMessage } from '@/lib/ai-chat/store'
import { consumeRateLimit } from '@/lib/ops/rate-limit'
import { isLikelyBot } from '@/lib/previews/events'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 45

const id = z.string().regex(/^[A-Za-z0-9-]{8,64}$/)
const body = z.object({
  demo: z.string().max(90), session: id, visit: id.optional(), visitor: id.optional(), language: z.enum(['en', 'es']), automated: z.boolean().optional(),
  turns: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(1200) })).min(1).max(60),
  lead: z.object({ fields: z.record(z.string().max(30), z.string().max(200)), summary: z.string().max(300), question: z.string().max(300), person: z.boolean() }),
})
const MAX_BODY = 60_000
const MAX_VISITOR_TEXT = 600
/** The AI sees the end of a long conversation. What was said earlier stays in the lead. */
const REMEMBERED = 16

const no = (reason: string, status: number) => Response.json({ error: reason }, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request: Request) {
  const site = request.headers.get('sec-fetch-site')
  if ((site && site !== 'same-origin') || isLikelyBot(request.headers.get('user-agent'))) return no('refused', 403)
  const raw = await request.text()
  if (raw.length > MAX_BODY) return no('invalid', 413)
  let json: unknown
  try { json = JSON.parse(raw) } catch { return no('invalid', 400) }
  const parsed = body.safeParse(json)
  if (!parsed.success) return no('invalid', 400)
  const input = parsed.data
  const turns = input.turns.slice(-REMEMBERED)
  const last = turns[turns.length - 1]
  if (last.role !== 'user' || turns.some((turn) => turn.role === 'user' && turn.text.length > MAX_VISITOR_TEXT)) return no('invalid', 400)

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  if (!(await consumeRateLimit(`ai-chat:${ip}`, 40, 600_000))) return no('busy', 429)
  const demo = await demoByPath(input.demo).catch(() => undefined)
  if (!demo?.knowledge || demo.status !== 'approved') return no('gone', 404)
  const { knowledge } = demo

  const internal = demo.is_test || await isInternal(request, input.automated)
  const extra = demo.brand.extra || ''
  const most = mostItCosts(knowledge, demo.industry, turns, extra)
  const reserved = await reserveMessage({ demoId: demo.id, session: input.session, visitor: input.visitor, internal, most })
  if (reserved !== 'ok') return no(reserved, reserved === 'error' ? 503 : 429)

  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const started = Date.now()
      // The visitor may be gone already. The answer is still counted.
      let said = ''
      const send = (chunk: ChatChunk) => { if (chunk.type === 'text') said += chunk.text; try { controller.enqueue(encoder.encode(`${JSON.stringify(chunk)}\n`)) } catch { /* closed */ } }
      let result: ChatResult | undefined
      try {
        result = await answerChat({ demoId: demo.id, knowledge, industry: demo.industry, turns, lead: input.lead, language: input.language, extra }, send)
      } catch (error) {
        console.error('[ai-chat] answer failed', error instanceof Error ? error.message : 'unknown')
        send({ type: 'failed' })
      }
      await settleMessage({
        demoId: demo.id, session: input.session, internal, most, model: CHAT_MODEL, usage: result?.usage, latency: result?.latency ?? Date.now() - started, firstText: result?.firstText, blocked: result?.blocked.length || 0,
      }).catch(() => undefined)
      // Kept so that we can see what a shop asked. Browsers that ask not to be followed send no visitor and are left out.
      if (input.visitor) await recordServerEvent(demo.id, 'chat_said', crypto.randomUUID(), internal, {
        visitor: input.visitor, session: input.visit || input.session, metadata: { index: input.turns.filter((turn) => turn.role === 'user').length, asked: last.text, answered: said.trim().slice(0, 1200) },
      }).catch(() => undefined)
      try { controller.close() } catch { /* closed */ }
    },
  })
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' } })
}
