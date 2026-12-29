import { NextRequest, NextResponse } from 'next/server'
import { campaignDetail, duplicateCampaign, removeCampaignLead, updateCampaign } from '@/lib/prospecting/campaigns'
import { opsRoute } from '@/lib/prospecting/db'

export const dynamic = 'force-dynamic'

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  return opsRoute(async () => NextResponse.json(await campaignDetail(params.id)))
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  return opsRoute(async () => {
    const body = await request.json()
    if (body.action === 'duplicate') return NextResponse.json(await duplicateCampaign(params.id))
    if (body.action === 'remove_lead') {
      await removeCampaignLead(params.id, body.leadId)
      return NextResponse.json({ ok: true })
    }
    return NextResponse.json(await updateCampaign(params.id, body))
  })
}
