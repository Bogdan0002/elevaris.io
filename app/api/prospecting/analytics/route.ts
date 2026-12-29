import { NextRequest, NextResponse } from 'next/server'
import { opsRoute } from '@/lib/prospecting/db'
import { analyticsReport } from '@/lib/prospecting/reports'
import { rangeBounds, type RangeKey } from '@/lib/prospecting/ranges'
import { settingsRow } from '@/lib/prospecting/db'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  return opsRoute(async () => {
    const settings = await settingsRow()
    const range = (request.nextUrl.searchParams.get('range') || 'last_30') as RangeKey
    const bounds = rangeBounds(range, settings?.operator_timezone || 'Europe/Copenhagen', request.nextUrl.searchParams.get('from') || undefined, request.nextUrl.searchParams.get('to') || undefined)
    const report = await analyticsReport({
      from: bounds.from,
      to: bounds.to,
      campaignId: request.nextUrl.searchParams.get('campaignId') || undefined,
      productId: request.nextUrl.searchParams.get('productId') || undefined,
      industry: request.nextUrl.searchParams.get('industry') || undefined,
      state: request.nextUrl.searchParams.get('state') || undefined,
    })
    return NextResponse.json({ ...report, bounds })
  })
}
