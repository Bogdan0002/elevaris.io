import { NextRequest, NextResponse } from 'next/server'
import { assertOpsRequest, OpsAuthError } from '@/lib/ops/guard'
import { getSmartReport } from '@/lib/previews/smart-report'

export const dynamic = 'force-dynamic'
export const revalidate = 0
export const fetchCache = 'force-no-store'
export const runtime = 'nodejs'

const pick = <T extends string>(value: string | null, allowed: readonly T[]): T | undefined => allowed.find((item) => item === value)

export async function GET(request: NextRequest) {
  try {
    await assertOpsRequest(request)
    const params = request.nextUrl.searchParams
    const day = (name: string) => { const value = params.get(name) || ''; return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined }
    const report = await getSmartReport({
      from: day('from'),
      to: day('to'),
      industry: params.get('industry') || undefined,
      preview: params.get('preview') || undefined,
      device: params.get('device') || undefined,
      ui: params.get('ui') || undefined,
      scenario: params.get('scenario') || undefined,
      entry: params.get('entry') || undefined,
      visitor: pick(params.get('visitor'), ['new', 'returning']),
      tool: pick(params.get('tool'), ['used', 'unused']),
      pricing: pick(params.get('pricing'), ['viewed', 'not_viewed']),
      paid: pick(params.get('paid'), ['paid', 'unpaid']),
    })
    return NextResponse.json(report, { headers: { 'Cache-Control': 'no-store, no-cache, max-age=0, must-revalidate' } })
  } catch (error) {
    if (error instanceof OpsAuthError) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    console.error('Error loading Smart Website analytics:', error)
    return NextResponse.json({ error: 'Failed to load the Smart Website analytics' }, { status: 500 })
  }
}
