import { NextResponse } from 'next/server'
import { opsRoute } from '@/lib/prospecting/db'
import { activityFeed } from '@/lib/prospecting/reports'

export const dynamic = 'force-dynamic'

export async function GET() {
  return opsRoute(async () => NextResponse.json(await activityFeed()))
}
