/**
 * Creates (or refreshes) Cen-Kan Services on cen-kan-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-cen-kan-preview.ts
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

const resolved = specialtyProfileFor('cen-kan-v1')
if (!resolved) throw new Error('cen-kan-v1 profile missing')
const profile = resolved

const business = {
  name: 'Cen-Kan Services',
  city: 'Minneola',
  state: 'KS',
  phone: '+1 620-885-5543',
  address: '420 E Front St, Minneola, KS 67865',
}
const placeId = 'ChIJcdnqfVOvp4cRnVF1NtXve1k'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'cen-kan-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Truck repair shop',
    },
    offer: {
      shortText: 'Call with the vehicle type, current location and mechanical issue',
      badge: 'Listed 24/7',
    },
    branding: {
      primaryColor: profile.theme.brand,
      accentColor: profile.theme.accent,
      logoUrl: '/brands/cen-kan-wordmark.png',
      logoAlt: 'Cen-Kan Services',
    },
    hero: {
      headline: '24/7 Truck & Trailer Repair in Minneola, Kansas.',
      subheadline: 'Listed 24 hours, seven days a week at 420 E Front St in Minneola. Call for service, or send the vehicle type, current location and mechanical issue. Call ahead to confirm service and parts availability.',
    },
    services: [
      { name: 'Heavy-Duty Diesel Engine Repair', description: 'Heavy-duty diesel engine repair inquiries. Send the vehicle type, location and what the engine is doing.' },
      { name: 'Truck and Trailer Diagnostics', description: 'Truck and trailer diagnostic inquiries. Include warning lights, codes if you have them, and the current location.' },
      { name: 'Electrical System and Battery Repairs', description: 'Electrical system and battery repair inquiries. Note a no-start, charging issue or warning lights.' },
      { name: 'Brake and Suspension Repairs', description: 'Brake and suspension repair inquiries. Note low air, pulling, noise or a ride that feels unsettled.' },
      { name: 'Commercial Tire Services', description: 'Commercial tire service inquiries. Include the vehicle type, tire position if you know it, and the location.' },
      { name: 'Transmission Repairs', description: 'Transmission repair inquiries. Describe slipping, hard shifts or a truck that will not move.' },
      { name: 'Cooling, Radiator, AC and Heating Repairs', description: 'Cooling, radiator, air conditioning and heating inquiries. Note overheating, a leak or a cab that will not cool or heat.' },
      { name: 'Aftertreatment and Emissions System Repairs', description: 'Aftertreatment and emissions system inquiries. Send warning lights, codes and what the truck is doing.' },
      { name: 'Trailer, Refrigerated Trailer and DOT Inspection Inquiries', description: 'Trailer, refrigerated trailer and DOT inspection inquiries. Note the trailer type and what needs attention. Scope is confirmed when you call.' },
      { name: 'Maintenance, Welding, Hydraulics, Alignment and Towing Inquiries', description: 'Preventive maintenance, welding, hydraulic, alignment and towing-assistance inquiries. Call ahead to confirm service and parts availability.' },
    ],
    areasServed: ['Minneola', 'Dodge City', 'Fowler', 'Meade', 'Bucklin', 'Ashland'],
    hours: 'Monday–Sunday Open 24 hours',
    sampleReviews: [],
    about: {
      story: [
        'Cen-Kan Services is a heavy-duty truck, trailer and mechanical repair business at 420 E Front St in Minneola, Kansas. The shop is listed as available 24 hours a day, seven days a week, and takes inquiries from commercial truck drivers, owner-operators, fleet customers and motorists around Minneola and southwestern Kansas.',
        'Call for service, ask for directions to the repair facility, or send the vehicle type, current location and mechanical issue. Listed services include diesel engine repair, diagnostics, electrical and battery work, brakes and suspension, commercial tires, transmissions, cooling, aftertreatment, trailer and refrigerated trailer repairs, DOT inspections, preventive maintenance, welding, hydraulics, alignment and towing assistance. Call ahead to confirm service and parts availability.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Listed 24/7 truck and trailer repair in Minneola, Kansas.',
      whyUsReasons: [
        { icon: 'PhoneCall', title: 'Call for service', description: 'Broken-down drivers can call with the vehicle type, current location and mechanical issue.' },
        { icon: 'Clock', title: 'Listed 24/7', description: 'The shop is listed as available 24 hours a day, seven days a week. Call ahead to confirm service and parts.' },
        { icon: 'Truck', title: 'Trucks and trailers', description: 'Heavy-duty diesel, trailer, tire, brake and mechanical repair inquiries.' },
        { icon: 'MapPin', title: 'Minneola facility', description: 'The repair facility is at 420 E Front St in Minneola, with directions on this page.' },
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

  console.log(`${existing ? 'Updated' : 'Created'} https://www.elevaris.app/p/${row.slug}`)
  console.log(`Local: http://localhost:3123/p/${row.slug}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
