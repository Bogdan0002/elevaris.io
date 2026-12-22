/**
 * Creates (or refreshes) Gremillion Auto & Metal Fabrications on gremillion-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-gremillion-preview.ts
 */

import { randomUUID } from 'crypto'
import { config as loadEnv } from 'dotenv'
import { applyPreviewDefaults } from '@/lib/previews/helpers'
import { createPreview, getPreviewBySlug, updatePreview } from '@/lib/previews/repo'
import { recordPreviewEvent } from '@/lib/previews/events'
import { specialtyProfileFor } from '@/lib/previews/specialty'
import { slugify } from '@/lib/utils/slugify'
import type { PreviewConfig } from '@/lib/previews/types'

loadEnv({ path: '.env.local' })

const resolved = specialtyProfileFor('gremillion-v1')
if (!resolved) throw new Error('gremillion-v1 profile missing')
const profile = resolved

const business = {
  name: 'Gremillion Auto & Metal Fabrications',
  city: 'Mansura',
  state: 'LA',
  phone: '+1 (318) 717-2607',
  address: '427 Tcoons Rd, Mansura, LA 71350',
}
const placeId = 'ChIJd_YtiWYXJYYRjFMirwTk8yc'
const hours = 'Monday 10 AM–6 PM, Tuesday 10 AM–6 PM, Wednesday 10 AM–6 PM, Thursday 10 AM–6 PM, Friday 10:30 AM–1 PM, Saturday Closed, Sunday Closed'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'gremillion-v1',
    business,
    placeId,
    hours,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Automotive Repair Shop',
      rating: 5,
      reviewCount: 1,
    },
    offer: {
      shortText: 'Request a quote for automotive repair or custom metal fabrication',
      badge: 'Repair · Fabrication',
    },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'REPAIRED. FABRICATED. BUILT RIGHT.',
      subheadline: 'Automotive repair and custom metal fabrication in Mansura, Louisiana.',
    },
    services: [
      { name: 'General Mechanical Repairs', description: 'General mechanical repair inquiries, starting with the vehicle and the problem.' },
      { name: 'Vehicle Troubleshooting and Diagnostic Inquiries', description: 'Vehicle troubleshooting and diagnostic inquiries. Send the year, make, model and what the vehicle is doing.' },
      { name: 'Automotive Component Repair', description: 'Automotive component repair inquiries. Name the part if you know it, and describe the problem.' },
      { name: 'Maintenance Inquiries', description: 'Maintenance inquiries. Tell the shop the vehicle and the service you want to ask about.' },
      { name: 'Custom Automotive Project Inquiries', description: 'Custom automotive project inquiries. Describe the vehicle and the work you have in mind.' },
      { name: 'Custom Metalwork Inquiries', description: 'Custom metalwork inquiries. Share the project, material preference and approximate dimensions.' },
      { name: 'Welding Project Inquiries', description: 'Welding project inquiries. Describe the piece, the material if you know it, and send a photo or sketch if you have one.' },
      { name: 'Brackets, Mounts and Custom Components', description: 'Inquiries for brackets, mounts and custom components. Include dimensions, material and how the part will be used.' },
      { name: 'Metal Component Repairs', description: 'Metal component repair inquiries. Send a photo of the damaged piece and note the material if you know it.' },
      { name: 'Project-Specific Fabrication Requests', description: 'Project-specific fabrication requests. Describe the job, approximate size and any reference image.' },
    ],
    areasServed: ['Mansura', 'Marksville', 'Hessmer', 'Cottonport', 'Bunkie', 'Simmesport', 'Avoyelles Parish'],
    about: {
      story: [
        'Gremillion Auto & Metal Fabrications is an automotive repair and custom metal fabrication shop at 427 Tcoons Rd in Mansura, Louisiana. The shop takes general mechanical repair inquiries, vehicle troubleshooting and diagnostic inquiries, automotive component repair, maintenance inquiries and custom automotive project inquiries.',
        'Metal fabrication inquiries cover custom metalwork, welding projects, brackets, mounts and custom components, metal component repairs and project-specific fabrication requests. Specific capabilities are confirmed when the shop reviews the project. Serving Mansura, Marksville, Hessmer, Cottonport, Bunkie, Simmesport and surrounding Avoyelles Parish communities.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Repaired. Fabricated. Built right.',
      whyUsReasons: [
        { icon: 'Car', title: 'Automotive repair', description: 'Mechanical repair, troubleshooting, component and maintenance inquiries start with the vehicle and what it is doing.' },
        { icon: 'Hammer', title: 'Metal fabrication', description: 'Welding, custom metalwork and component inquiries start with the project, material and approximate size.' },
        { icon: 'ClipboardCheck', title: 'Quote by project type', description: 'The quote form changes for automotive repair or fabrication, then collects contact details.' },
        { icon: 'MapPin', title: 'Avoyelles Parish', description: 'Mansura shop for customers coming from Marksville, Hessmer, Cottonport, Bunkie, Simmesport and nearby communities.' },
      ],
    },
    features: { mobileService: false, insuranceHelp: false, showReviews: true, enableChat: true },
  } satisfies Partial<PreviewConfig>)

  const row = existing
    ? await updatePreview(slug, config, { allowTemplateChange: true })
    : await createPreview(config)

  if (!existing && config.attributionId) {
    await recordPreviewEvent({
      event: 'preview_generated',
      attributionId: config.attributionId,
      eventKey: `${config.attributionId}:preview_generated`,
    })
  }

  console.log(`${existing ? 'Updated' : 'Created'} https://elevaris.app/p/${row.slug}`)
  console.log(`Local: http://localhost:3123/p/${row.slug}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
