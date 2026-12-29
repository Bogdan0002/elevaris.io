import { NextRequest, NextResponse } from 'next/server'
import { opsRoute, supabaseServer, dbError } from '@/lib/prospecting/db'
import { toCsv } from '@/lib/prospecting/export'
import { listLeads, type LeadFilters } from '@/lib/prospecting/leads'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  return opsRoute(async () => {
    const body = await request.json()
    const kind = body.kind || 'leads'
    if (kind === 'leads' || kind === 'ghl') {
      const filters: LeadFilters = { ...(body.filters || {}), page: 1, pageSize: 100 }
      const rows: any[] = []
      if (Array.isArray(body.ids) && body.ids.length) {
        const { data, error } = await supabaseServer.from('prospecting_leads').select('*').in('id', body.ids.slice(0, 1000))
        dbError(error)
        rows.push(...(data || []))
      } else {
        for (let page = 1; page <= 50; page += 1) {
          const result = await listLeads({ ...filters, page, pageSize: 100 })
          rows.push(...result.rows)
          if (rows.length >= result.total) break
        }
      }
      const safe = body.includeSuppressed ? rows : rows.filter((row) => !row.do_not_contact)
      const headers = kind === 'ghl'
        ? ['First Name', 'Last Name', 'Phone', 'Email', 'Company Name', 'Website', 'City', 'State', 'Tags']
        : ['business_name', 'phone_e164', 'phone_original', 'email', 'website_url', 'city', 'state_code', 'industry', 'lifecycle_stage', 'last_call_outcome', 'google_rating', 'google_review_count', 'do_not_contact']
      const mapped = safe.map((row) => kind === 'ghl' ? {
        'First Name': row.owner_name || '',
        'Last Name': '',
        Phone: row.phone_e164 || '',
        Email: row.email || '',
        'Company Name': row.business_name,
        Website: row.website_url || '',
        City: row.city || '',
        State: row.state_code || '',
        Tags: (row.tags || []).join(','),
      } : row)
      const csv = toCsv(headers, mapped)
      return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${kind}-export.csv"` } })
    }
    if (kind === 'calls') {
      const { data, error } = await supabaseServer.from('prospecting_interactions').select('*').eq('interaction_type', 'outbound_call').order('occurred_at', { ascending: false }).limit(5000)
      dbError(error)
      const csv = toCsv(['occurred_at', 'lead_id', 'outcome', 'connected_human', 'decision_maker', 'pitch_delivered', 'voided'], data || [])
      return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="calls.csv"' } })
    }
    throw new Error('Unknown export')
  })
}
