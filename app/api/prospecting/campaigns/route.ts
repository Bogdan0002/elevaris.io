import { NextRequest, NextResponse } from 'next/server'
import { createCampaign, listCampaigns } from '@/lib/prospecting/campaigns'
import { opsRoute } from '@/lib/prospecting/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  return opsRoute(async () => NextResponse.json(await listCampaigns()))
}

export async function POST(request: NextRequest) {
  return opsRoute(async () => {
    const body = await request.json()
    return NextResponse.json(await createCampaign(body))
  })
}
