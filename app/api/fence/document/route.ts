import { assertOpsAccess } from '@/lib/ops/guard'
import { consumeRateLimit } from '@/lib/ops/rate-limit'
import { renderRequestPdf } from '@/lib/fence/pdf'
import { publicPicture } from '@/lib/fence/server/picture-file'
import { callerOf } from '@/lib/fence/server/db'
import { projectAddress } from '@/lib/fence/server/delivery'
import { leadOf, type Lead } from '@/lib/fence/server/leads'
import { companyBySlug, companyContact } from '@/lib/fence/server/store'
import { openLink } from '@/lib/fence/server/tokens'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' }
const no = (status: number, text: string) => new Response(text, { status, headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' } })

/** The printable request. Opens with a private link, or for someone who is logged in to Ops. Ids alone open nothing. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams
  if (!(await consumeRateLimit(`fence-document:${callerOf(request)}`, 40, 600_000))) return no(429, 'Too many documents at once. Please wait a few minutes.')
  let lead: Lead | null = null, companyId: string | undefined, staff = false, projectUrl: string | undefined
  const token = query.get('token')
  try {
    if (token) {
      const link = await openLink(token)
      if (!link) return no(404, 'This link has expired or was switched off.')
      companyId = link.companyId; staff = link.audience === 'staff'; projectUrl = projectAddress(token)
      lead = await leadOf(companyId, link.leadId)
    } else {
      try { await assertOpsAccess() } catch { return no(401, 'Please log in first.') }
      const company = await companyBySlug(query.get('company') ?? '')
      companyId = company?.id; staff = true
      lead = company && await leadOf(company.id, query.get('lead') ?? '')
    }
    if (!lead || !companyId) return no(404, 'This request does not exist.')
    const pdf = await renderRequestPdf({ request: { ...lead.request, picture: lead.picture }, company: await companyContact(companyId), projectUrl, estimate: staff ? lead.estimate : null, picture: publicPicture })
    return new Response(Buffer.from(pdf), { headers: { ...HEADERS, 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="fence-request-${lead.reference.replace(/[^A-Z0-9-]/gi, '')}.pdf"` } })
  } catch {
    console.error('[fence] document failed')
    return no(503, 'The document could not be made. Please try again.')
  }
}