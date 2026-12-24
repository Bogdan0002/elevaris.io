/**
 * Creates (or refreshes) Parkers Garage LLC on parkers-garage-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-parkers-garage-preview.ts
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

const resolved = specialtyProfileFor('parkers-garage-v1')
if (!resolved) throw new Error('parkers-garage-v1 profile missing')
const profile = resolved

const business = {
  name: 'Parkers Garage LLC',
  city: 'Stratford',
  state: 'OK',
  phone: '+1 580-618-2324',
  address: '19379 N County Rd 3360, Stratford, OK 74872',
}
const placeId = 'ChIJbc8xPGofs4cRO6SDQ_1CqXY'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'parkers-garage-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Auto repair shop',
    },
    offer: {
      shortText: 'Send the year, make, model and a description of the vehicle',
      badge: 'Stratford garage',
    },
    branding: {
      primaryColor: profile.theme.brand,
      accentColor: profile.theme.accent,
      logoUrl: '/brands/parkers-garage-lockup-v2.png',
      logoAlt: 'Parkers Garage LLC',
    },
    hero: {
      headline: 'Restoration Is Our Passion. Quality Is Our Standard.',
      subheadline: 'Independent automotive repair and restoration inquiries at 19379 N County Rd 3360 in Stratford. Call the garage or send the year, make, model and what the vehicle needs.',
    },
    services: [
      { name: 'General Automotive Repair and Maintenance', description: 'General automotive repair and maintenance inquiries. Start with the year, make, model and a short description of the problem.' },
      { name: 'Engine Diagnostics and Mechanical Repairs', description: 'Engine diagnostic and mechanical repair inquiries. Send what the vehicle is doing and when it started.' },
      { name: 'Timing Belts and Water Pumps', description: 'Timing belt and water pump inquiries. Send the year, make, model and what the vehicle is doing.' },
      { name: 'Cooling System Repairs', description: 'Cooling system repair inquiries for overheating, coolant loss or a temperature gauge that climbs.' },
      { name: 'Ignition Systems', description: 'Ignition system inquiries, including a vehicle that will not start or runs poorly.' },
      { name: 'Suspension and Front-End Repairs', description: 'Suspension and front-end repair inquiries for pulling, noise, vibration or an unsettled ride.' },
      { name: 'Brake and Wheel Hub Repairs', description: 'Brake and wheel hub repair inquiries. Note noise, a soft pedal, vibration or play at a wheel.' },
      { name: 'Oil Changes and Routine Maintenance', description: 'Oil change and routine maintenance inquiries. Include mileage if you know it.' },
      { name: 'Vehicle Restoration Inquiries', description: 'Vehicle restoration inquiries. Describe the vehicle and the work you want to discuss. The full scope of restoration services is confirmed with the garage.' },
      { name: 'Trailer and Camper Repair Inquiries', description: 'Trailer and camper repair inquiries, including wheel, hub and brake concerns. The full scope of trailer services is confirmed with the garage.' },
    ],
    areasServed: ['Stratford', 'Ada', 'Wynnewood', 'Pauls Valley', 'Roff', 'Stonewall'],
    hours: 'Monday–Thursday 8 AM–5 PM, Friday 8 AM–4:30 PM, Saturday 8 AM–12 PM, Sunday Closed',
    sampleReviews: [],
    about: {
      story: [
        'Parkers Garage LLC is an independent automotive repair business at 19379 N County Rd 3360 in Stratford, Oklahoma. The garage takes general automotive mechanical repair and maintenance inquiries, and its branding centers on restoration with the slogan “Restoration Is Our Passion.”',
        'Call the garage, request an estimate, or send the year, make, model and a description of the problem. Timing belts and water pumps, cooling system repairs, ignition systems, suspension and front-end repairs, brake and wheel hub repairs, and oil changes are inquiry categories to confirm with the garage. Vehicle restoration inquiries and trailer and camper repair inquiries are welcome; the full scope of restoration and trailer services is confirmed during onboarding.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Restoration Is Our Passion. Quality Is Our Standard.',
      whyUsReasons: [
        { icon: 'Wrench', title: 'Repair estimates', description: 'Send the year, make, model and a description of the problem.' },
        { icon: 'PhoneCall', title: 'Call the garage', description: 'Reach Parkers Garage LLC at (580) 618-2324.' },
        { icon: 'Sparkles', title: 'Restoration inquiries', description: 'Describe the vehicle and the project. Restoration scope is confirmed with the garage.' },
        { icon: 'MapPin', title: 'Stratford location', description: 'The garage is at 19379 N County Rd 3360 in Stratford, with directions on this page.' },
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
