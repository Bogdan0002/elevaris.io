import { NextRequest, NextResponse } from 'next/server'
import { opsRoute } from '@/lib/prospecting/db'
import { createFollowup, listFollowups, updateFollowup } from '@/lib/prospecting/followup-service'

export const dynamic = 'force-dynamic'

export async function GET() {
  return opsRoute(async () => NextResponse.json(await listFollowups()))
}

export async function POST(request: NextRequest) {
  return opsRoute(async () => NextResponse.json(await createFollowup(await request.json())))
}

export async function PATCH(request: NextRequest) {
  return opsRoute(async () => {
    const body = await request.json()
    return NextResponse.json(await updateFollowup(body.id, body))
  })
}
