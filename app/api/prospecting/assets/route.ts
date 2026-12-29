import { NextRequest, NextResponse } from 'next/server'
import { demoPrefillUrl, markAsset, previewPrefillUrl, recordAsset } from '@/lib/prospecting/assets'
import { opsRoute } from '@/lib/prospecting/db'
import { getLead } from '@/lib/prospecting/leads'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  return opsRoute(async () => {
    const body = await request.json()
    if (body.action === 'prefill') {
      const detail = await getLead(body.leadId)
      return NextResponse.json({ preview: previewPrefillUrl(detail.lead), demo: demoPrefillUrl(detail.lead) })
    }
    if (body.action === 'record') return NextResponse.json(await recordAsset(body))
    if (body.action === 'mark') return NextResponse.json(await markAsset(body.id, body.status))
    throw new Error('Unknown asset action')
  })
}
