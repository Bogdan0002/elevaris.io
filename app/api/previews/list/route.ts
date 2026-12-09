import { NextRequest, NextResponse } from 'next/server'
import { listPreviews } from '@/lib/previews/repo'
import { getFunnels } from '@/lib/previews/funnel'
import { assertOpsRequest, OpsAuthError } from '@/lib/ops/guard'

export const dynamic = 'force-dynamic'
export const revalidate = 0
export const fetchCache = 'force-no-store'
export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  try {
    await assertOpsRequest(request)
    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get('search') || undefined
    const limitParam = searchParams.get('limit')
    const limit = limitParam ? parseInt(limitParam, 10) : undefined
    const orderParam = searchParams.get('order')
    const order = orderParam === 'asc' ? 'asc' : 'desc'

    const previews = await listPreviews({
      search,
      limit: Number.isFinite(limit) ? limit : undefined,
      order,
    })
    const attributionOf = (config: unknown) => (config as { attributionId?: string } | null)?.attributionId || ''
    const funnels = await getFunnels(previews.map((preview) => attributionOf(preview.config)))
    const withFunnels = previews.map((preview) => ({ ...preview, funnel: funnels[attributionOf(preview.config)] || null }))

    return NextResponse.json(withFunnels, {
      headers: {
        'Cache-Control': 'no-store, no-cache, max-age=0, must-revalidate',
        'CDN-Cache-Control': 'no-store',
        'Vercel-CDN-Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    if (error instanceof OpsAuthError) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    console.error('Error listing previews:', error)
    return NextResponse.json(
      { error: 'Failed to list previews' },
      { status: 500 }
    )
  }
}


