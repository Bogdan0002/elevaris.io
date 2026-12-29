import { NextRequest, NextResponse } from 'next/server'
import { linkedAssets } from '@/lib/prospecting/assets'
import { opsRoute } from '@/lib/prospecting/db'
import { getLead, updateLead } from '@/lib/prospecting/leads'

export const dynamic = 'force-dynamic'

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  return opsRoute(async () => {
    const detail = await getLead(params.id)
    const links = await linkedAssets(detail.lead)
    return NextResponse.json({ ...detail, links })
  })
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  return opsRoute(async () => NextResponse.json(await updateLead(params.id, await request.json())))
}
