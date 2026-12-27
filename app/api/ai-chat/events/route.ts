import { isInternal, storeBrowserEvent, type BrowserReport } from '@/lib/ai-chat/events'
import { demoByPath } from '@/lib/ai-chat/store'
import { consumeRateLimit } from '@/lib/ops/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const raw = await request.text()
  if (raw.length > 2000) return Response.json({ ok: false }, { status: 413 })
  let body: (BrowserReport & { demo?: string; automated?: boolean }) | null
  try { body = JSON.parse(raw) } catch { body = null }
  if (!body || typeof body.demo !== 'string') return Response.json({ ok: false }, { status: 400 })
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  if (!(await consumeRateLimit(`ai-chat-events:${ip}`, 120, 60_000))) return Response.json({ ok: false }, { status: 429 })
  const demo = await demoByPath(body.demo).catch(() => undefined)
  if (!demo || demo.status !== 'approved') return Response.json({ ok: false }, { status: 404 })
  const ok = await storeBrowserEvent(demo.id, body, request, demo.is_test || await isInternal(request, body.automated === true))
  return Response.json({ ok }, { status: ok ? 200 : 400 })
}
