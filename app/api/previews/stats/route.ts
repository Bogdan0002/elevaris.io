import { NextRequest, NextResponse } from 'next/server'
import { offerImpressionsReady } from '@/lib/previews/funnel'
import { getPreviewStats } from '@/lib/previews/stats'
import { assertOpsRequest, OpsAuthError } from '@/lib/ops/guard'

export const dynamic = 'force-dynamic'
export const revalidate = 0
export const fetchCache = 'force-no-store'
export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  try {
    await assertOpsRequest(request)
    const params = request.nextUrl.searchParams
    if (params.get('probe') === '1') {
      return NextResponse.json({ impressionsReady: await offerImpressionsReady() }, { headers: { 'Cache-Control': 'no-store' } })
    }
    const stats = await getPreviewStats({
      from: params.get('from') || undefined,
      to: params.get('to') || undefined,
      niche: params.get('niche') || undefined,
      template: params.get('template') || undefined,
      status: params.get('status') || undefined,
      search: params.get('search') || undefined,
      stage: params.get('stage') || undefined,
    })
    return NextResponse.json(stats, {
      headers: {
        'Cache-Control': 'no-store, no-cache, max-age=0, must-revalidate',
      },
    })
  } catch (error) {
    if (error instanceof OpsAuthError) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    console.error('Error loading preview stats:', error)
    return NextResponse.json({ error: 'Failed to load stats' }, { status: 500 })
  }
}
