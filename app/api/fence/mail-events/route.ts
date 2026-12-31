import { noteMailEvent, signedByProvider } from '@/lib/fence/server/mail-events'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The email provider reports here: delivered, bounced, marked as spam. Only signed messages count, and each only once. */
export async function POST(request: Request) {
  if (Number(request.headers.get('content-length') ?? 0) > 100_000) return new Response(null, { status: 413 })
  // The signature is over the exact bytes, so the body is read as text and only parsed afterwards.
  const body = await request.text()
  if (body.length > 100_000 || !signedByProvider(body, request.headers, process.env.FENCE_EMAIL_WEBHOOK_SECRET)) return Response.json({ error: 'Not signed' }, { status: 401 })
  try {
    return Response.json({ result: await noteMailEvent(request.headers.get('svix-id')!, JSON.parse(body)) })
  } catch {
    console.error('[fence] mail event not stored')
    // Anything but a good answer makes the provider try again later.
    return Response.json({ error: 'Not stored' }, { status: 503 })
  }
}
