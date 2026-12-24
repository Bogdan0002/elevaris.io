/**
 * Creates (or refreshes) Farside Auto Repair on farside-auto-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-farside-auto-preview.ts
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

const resolved = specialtyProfileFor('farside-auto-v1')
if (!resolved) throw new Error('farside-auto-v1 profile missing')
const profile = resolved

const business = {
  name: 'Farside Auto Repair',
  city: 'Tahlequah',
  state: 'OK',
  phone: '+1 918-718-4349',
  address: '14371 OK-51, Tahlequah, OK 74464',
}
const placeId = 'ChIJKR_xu_X9yYcRpHneXD__gpU'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'farside-auto-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Auto repair shop',
    },
    offer: {
      shortText: 'Send the year, make, model and a description of the problem',
      badge: 'Highway 51 shop',
    },
    branding: {
      primaryColor: profile.theme.brand,
      accentColor: profile.theme.accent,
      logoUrl: '/brands/farside-auto-wordmark.png',
      logoAlt: 'Farside Auto Repair',
    },
    hero: {
      headline: 'Dependable Auto Repair in Tahlequah, Oklahoma.',
      subheadline: 'Independent automotive repair at 14371 OK-51 in Tahlequah. Call the shop, ask for directions, or send the year, make, model and what the vehicle is doing.',
    },
    services: [
      { name: 'General Automotive Repair', description: 'General automotive repair inquiries. Start with the year, make, model and a short description of the problem.' },
      { name: 'Engine Diagnostics and Mechanical Repairs', description: 'Engine diagnostic and mechanical repair inquiries. Send what the vehicle is doing and when it started.' },
      { name: 'Brakes and Suspension', description: 'Brake and suspension inquiries for noise, a soft pedal, pulling or an unsettled ride.' },
      { name: 'Exhaust System Repairs', description: 'Exhaust repair inquiries for a leak, a rattle or a vehicle that sounds louder than usual.' },
      { name: 'Electrical and Lighting Repairs', description: 'Electrical and lighting inquiries. Note a lamp that is out, a warning or accessories that stopped working.' },
      { name: 'Wheel Bearings and Hub Assemblies', description: 'Wheel bearing and hub assembly inquiries. Note noise, vibration or play if you can.' },
      { name: 'Oil Changes and Preventive Maintenance', description: 'Oil change and preventive maintenance inquiries. Include mileage if you know it.' },
      { name: 'Car and Pickup Truck Repairs', description: 'Car and pickup truck repair inquiries. Send the year, make, model and a short description of the problem.' },
    ],
    areasServed: ['Tahlequah', 'Park Hill', 'Hulbert', 'Keys', 'Welling', 'Peggs', 'Fort Gibson'],
    hours: 'Monday–Friday 8 AM–7 PM, Saturday 8 AM–5 PM, Sunday Closed',
    sampleReviews: [],
    about: {
      story: [
        'Farside Auto Repair is an independent automotive repair shop at 14371 OK-51 in Tahlequah, Oklahoma, serving local vehicle owners in Tahlequah and the surrounding Cherokee County area. The shop takes general automotive repair and mechanical troubleshooting inquiries for cars and pickup trucks.',
        'Call the shop, request a repair estimate, or send the year, make, model and a description of the problem. Engine diagnostics, exhaust, electrical and lighting, wheel bearings and hub assemblies, brakes, suspension, oil changes and preventive maintenance are inquiry categories to confirm with the shop. Nearby communities listed here are places drivers ask about; confirm with the shop before traveling.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Dependable auto repair on Highway 51 in Tahlequah, Oklahoma.',
      whyUsReasons: [
        { icon: 'Wrench', title: 'Repair estimates', description: 'Send the year, make, model and a description of the problem.' },
        { icon: 'PhoneCall', title: 'Call the shop', description: 'Reach Farside Auto Repair at (918) 718-4349.' },
        { icon: 'MapPin', title: 'Highway 51 location', description: 'The shop is at 14371 OK-51 in Tahlequah, with directions on this page.' },
        { icon: 'ClipboardCheck', title: 'Clear next step', description: 'Describe the vehicle problem in your own words. The shop confirms the repair after seeing the vehicle.' },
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
