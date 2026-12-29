import { NextRequest, NextResponse } from 'next/server'
import { listPreviews } from '@/lib/previews/repo'
import { getFunnels } from '@/lib/previews/funnel'
import { loadVisitTimes, looksInWindow, reachedStage } from '@/lib/previews/visits'
import { assertOpsAccess, OpsAuthError } from '@/lib/ops/guard'

export const dynamic = 'force-dynamic'
export const revalidate = 0
export const fetchCache = 'force-no-store'
export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  try {
    await assertOpsAccess()
    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get('search') || undefined
    const limitParam = searchParams.get('limit')
    const limit = limitParam ? parseInt(limitParam, 10) : undefined
    const orderParam = searchParams.get('order')
    const order = orderParam === 'asc' ? 'asc' : 'desc'
    const seenFrom = searchParams.get('seenFrom') || undefined
    const seenTo = searchParams.get('seenTo') || undefined
    const stage = searchParams.get('stage') || ''
    const minVisitors = Number(searchParams.get('minVisitors') || 0)

    const previews = await listPreviews({
      search,
      limit: Number.isFinite(limit) ? limit : undefined,
      order,
    })
    const attributionOf = (config: unknown) => (config as { attributionId?: string } | null)?.attributionId || ''
    const attributionIds = previews.map((preview) => attributionOf(preview.config))
    const [funnels, visits] = await Promise.all([getFunnels(attributionIds), loadVisitTimes(attributionIds)])
    const withFunnels = previews.flatMap((preview) => {
      const attributionId = attributionOf(preview.config)
      const funnel = funnels[attributionId] || null
      const times = visits[attributionId] || []
      const windowLooks = seenFrom || seenTo ? looksInWindow(times, seenFrom, seenTo) : times
      if ((seenFrom || seenTo) && !windowLooks.length) return []
      if (!reachedStage(funnel, stage)) return []
      if (minVisitors > 0 && (funnel?.visitors || 0) < minVisitors) return []
      const lastVisitAt = times[times.length - 1]
      const lookedAt = windowLooks[windowLooks.length - 1]
      return [{ ...preview, funnel, lastVisitAt, lookedAt }]
    })
    if (seenFrom || seenTo) {
      withFunnels.sort((left, right) => (right.lookedAt || '').localeCompare(left.lookedAt || ''))
    }

    return NextResponse.json(withFunnels, {
      headers: {
        'Cache-Control': 'no-store, no-cache, max-age=0, must-revalidate',
        'CDN-Cache-Control': 'no-store',
        'Vercel-CDN-Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    if (error instanceof OpsAuthError) return NextResponse.json({ error: 'Please log in again' }, { status: 401 })
    console.error('Error listing previews:', error)
    return NextResponse.json(
      { error: 'Failed to list previews' },
      { status: 500 }
    )
  }
}


