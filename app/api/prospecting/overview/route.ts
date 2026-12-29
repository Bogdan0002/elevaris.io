import { NextRequest, NextResponse } from 'next/server'
import { opsRoute } from '@/lib/prospecting/db'
import { overviewReport } from '@/lib/prospecting/reports'
import type { RangeKey } from '@/lib/prospecting/ranges'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  return opsRoute(async () => {
    const range = (request.nextUrl.searchParams.get('range') || 'today') as RangeKey
    const report = await overviewReport(range, request.nextUrl.searchParams.get('from') || undefined, request.nextUrl.searchParams.get('to') || undefined)
    return NextResponse.json(report)
  })
}
