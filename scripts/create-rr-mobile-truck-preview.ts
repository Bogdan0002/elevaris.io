/**
 * Creates (or refreshes) R&R Mobile Truck Service on rr-mobile-truck-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-rr-mobile-truck-preview.ts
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

const resolved = specialtyProfileFor('rr-mobile-truck-v1')
if (!resolved) throw new Error('rr-mobile-truck-v1 profile missing')
const profile = resolved

const business = {
  name: 'R&R Mobile Truck Service',
  city: 'Okarche',
  state: 'OK',
  phone: '+1 405-299-3498',
  address: '323 Kansas Ave, Okarche, OK 73762',
}
const placeId = 'ChIJXWt9s_MJrocRFjORYv7qkfc'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'rr-mobile-truck-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Truck repair shop',
    },
    offer: {
      shortText: 'Call with the vehicle type, location and a description of the fault',
      badge: 'Listed 24/7',
    },
    branding: {
      primaryColor: profile.theme.brand,
      accentColor: profile.theme.accent,
      logoUrl: '/brands/rr-mobile-truck-logo.png',
      logoAlt: 'R&R Mobile Truck Service',
    },
    hero: {
      headline: 'Truck down near Okarche? Call now.',
      subheadline: 'Mobile truck repair, diesel mechanical assistance and roadside breakdown support around Okarche, Oklahoma. The crew comes to the vehicle.',
    },
    services: [
      { name: 'Mobile Truck Repair', description: 'Mobile truck repair inquiries. Send the vehicle type, location and a description of the fault.' },
      { name: 'Mobile Diesel Mechanic Services', description: 'Mobile diesel mechanic inquiries. Send the vehicle type, location and a description of the fault.' },
      { name: 'Roadside Breakdown Assistance', description: 'Roadside breakdown assistance inquiries. Call with the vehicle type, location and what happened.' },
      { name: 'On-Site Mechanical Troubleshooting', description: 'On-site mechanical troubleshooting inquiries. Describe the vehicle, the location and the fault.' },
      { name: 'Commercial Vehicle Repair Inquiries', description: 'Commercial vehicle repair inquiries. Send the vehicle type, location and a description of the problem.' },
      { name: 'Fleet and Owner-Operator Maintenance Inquiries', description: 'Fleet and owner-operator maintenance inquiries. Include the company, unit details and where the vehicle is.' },
      { name: 'Engine Diagnostic Inquiries', description: 'Engine diagnostic inquiries to confirm with the business. Send warning lights, codes if you have them, and what the truck is doing.' },
      { name: 'Electrical and Starting Inquiries', description: 'Electrical and starting inquiries to confirm with the business. Note a no-start, warning lights or a charging issue.' },
      { name: 'Brake and Air System Inquiries', description: 'Brake and air system inquiries to confirm with the business. Note low air, hissing or brakes that will not release.' },
      { name: 'Cooling and Preventive Maintenance Inquiries', description: 'Cooling system and preventive maintenance inquiries to confirm with the business. Describe overheating, a leak or the maintenance you need.' },
    ],
    areasServed: ['Okarche', 'El Reno', 'Kingfisher', 'Calumet', 'Piedmont', 'Yukon', 'Geary'],
    hours: 'Listed hours: 24/7',
    sampleReviews: [],
    about: {
      story: [
        'R&R Mobile Truck Service is a mobile truck and diesel mechanic business based in Okarche, Oklahoma, with a directory listing also associating the business with the El Reno area. The business provides on-site mechanical assistance, bringing repair services directly to the customer’s vehicle. The listing shows the business as operating 24/7.',
        'Semi-truck drivers, commercial vehicle operators, independent truck owners, transportation companies, fleet managers and businesses that need on-site mechanical assistance can call or send the vehicle type, breakdown location and a description of the fault. Nearby communities listed here are places drivers ask about; confirm with the business before waiting on a location. Engine diagnostics, electrical and starting issues, brake and air systems, cooling problems and preventive maintenance are inquiry categories to confirm with the owner.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Mobile truck repair, diesel assistance and roadside breakdown support in the Okarche and El Reno area.',
      whyUsReasons: [
        { icon: 'Truck', title: 'Mobile repair', description: 'Mechanical assistance comes to the disabled vehicle, commercial yard or jobsite.' },
        { icon: 'Siren', title: 'Call for help', description: 'Drivers can call with the vehicle type, location and a description of the fault.' },
        { icon: 'Cog', title: 'Diesel and truck inquiries', description: 'Mobile truck repair, diesel mechanical assistance and roadside breakdown support.' },
        { icon: 'MapPin', title: 'Okarche and El Reno area', description: 'Listed in Okarche, with a directory association to the El Reno area. Confirm coverage when you call.' },
      ],
    },
    features: { mobileService: true, insuranceHelp: false, showReviews: true, showMap: true, enableChat: true },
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

  console.log(`${existing ? 'Updated' : 'Created'} https://www.elevaris.app/p/${row.slug}`)
  console.log(`Local: http://localhost:3123/p/${row.slug}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
