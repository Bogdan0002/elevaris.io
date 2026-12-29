import { NextRequest, NextResponse } from 'next/server'
import { activeSession, logCall, logManual, moveSession, sessionState, sessionSummary, setSessionStatus, skipLead, startSession, undoLast } from '@/lib/prospecting/calling'
import { opsRoute, supabaseServer, dbError } from '@/lib/prospecting/db'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  return opsRoute(async () => {
    const id = request.nextUrl.searchParams.get('id')
    if (id && request.nextUrl.searchParams.get('summary') === '1') return NextResponse.json(await sessionSummary(id))
    if (id) return NextResponse.json(await sessionState(id))
    return NextResponse.json(await activeSession())
  })
}

export async function POST(request: NextRequest) {
  return opsRoute(async () => {
    const body = await request.json()
    if (body.action === 'start') return NextResponse.json(await startSession(body))
    if (body.action === 'log') return NextResponse.json(await logCall(body))
    if (body.action === 'manual') return NextResponse.json(await logManual(body))
    if (body.action === 'skip') return NextResponse.json(await skipLead(body.sessionId, body.leadId, body.mode || 'skip', body.lockToken))
    if (body.action === 'move') return NextResponse.json(await moveSession(body.sessionId, body.direction, body.lockToken))
    if (body.action === 'status') return NextResponse.json(await setSessionStatus(body.sessionId, body.status))
    if (body.action === 'undo') return NextResponse.json(await undoLast(body.sessionId))
    if (body.action === 'review') {
      const { error } = await supabaseServer.from('prospecting_session_reviews').insert({ session_id: body.sessionId, worked: body.worked, did_not_work: body.didNotWork, improve: body.improve, test_next: body.testNext })
      dbError(error)
      return NextResponse.json({ ok: true })
    }
    throw new Error('Unknown session action')
  })
}
