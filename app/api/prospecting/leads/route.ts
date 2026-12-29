import { NextRequest, NextResponse } from 'next/server'
import { opsRoute } from '@/lib/prospecting/db'
import { bulkLeads, createLead, findDuplicate, listLeads, type LeadFilters } from '@/lib/prospecting/leads'

export const dynamic = 'force-dynamic'

function filtersFrom(request: NextRequest): LeadFilters {
  const q = request.nextUrl.searchParams
  const num = (key: string) => (q.get(key) ? Number(q.get(key)) : undefined)
  const flag = (key: string) => q.get(key) === '1' || q.get(key) === 'true'
  return {
    search: q.get('search') || undefined,
    campaignId: q.get('campaignId') || undefined,
    industry: q.get('industry') || undefined,
    country: q.get('country') || undefined,
    state: q.get('state') || undefined,
    city: q.get('city') || undefined,
    timezone: q.get('timezone') || undefined,
    hasPhone: q.get('hasPhone') || undefined,
    hasWebsite: q.get('hasWebsite') || undefined,
    websiteType: q.get('websiteType') || undefined,
    websiteQuality: q.get('websiteQuality') || undefined,
    ratingMin: num('ratingMin'),
    ratingMax: num('ratingMax'),
    reviewsMin: num('reviewsMin'),
    reviewsMax: num('reviewsMax'),
    trafficMin: num('trafficMin'),
    trafficMax: num('trafficMax'),
    aiChatbot: q.get('aiChatbot') || undefined,
    liveChat: q.get('liveChat') || undefined,
    booking: q.get('booking') || undefined,
    productId: q.get('productId') || undefined,
    priority: q.get('priority') || undefined,
    stage: q.get('stage') || undefined,
    lastOutcome: q.get('lastOutcome') || undefined,
    neverCalled: flag('neverCalled'),
    previouslyCalled: flag('previouslyCalled'),
    callsMin: num('callsMin'),
    answered: flag('answered'),
    pitched: flag('pitched'),
    demoSent: flag('demoSent'),
    sms: flag('sms'),
    followUpDue: flag('followUpDue'),
    overdue: flag('overdue'),
    won: flag('won'),
    lost: flag('lost'),
    tag: q.get('tag') || undefined,
    source: q.get('source') || undefined,
    assigned: q.get('assigned') || undefined,
    openNow: flag('openNow'),
    callingWindow: flag('callingWindow'),
    closingSoon: flag('closingSoon'),
    localFrom: q.get('localFrom') || undefined,
    localTo: q.get('localTo') || undefined,
    sort: q.get('sort') || undefined,
    direction: q.get('direction') === 'asc' ? 'asc' : 'desc',
    page: num('page') || 1,
    pageSize: num('pageSize') || 50,
  }
}

export async function GET(request: NextRequest) {
  return opsRoute(async () => NextResponse.json(await listLeads(filtersFrom(request))))
}

export async function POST(request: NextRequest) {
  return opsRoute(async () => {
    const body = await request.json()
    if (body.action === 'check') return NextResponse.json(await findDuplicate(body.lead || body))
    if (body.action === 'bulk') return NextResponse.json(await bulkLeads(body.ids || [], body.bulkAction, body.payload || {}))
    return NextResponse.json(await createLead(body.lead || body, body.campaignId))
  })
}
