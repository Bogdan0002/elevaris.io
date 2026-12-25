/**
 * Creates (or refreshes) East End Muffler on east-end-muffler-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-east-end-muffler-preview.ts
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

const resolved = specialtyProfileFor('east-end-muffler-v1')
if (!resolved) throw new Error('east-end-muffler-v1 profile missing')
const profile = resolved

const business = {
  name: 'East End Muffler',
  city: 'Richmond',
  state: 'VA',
  phone: '+1 (804) 218-9419',
  address: '3004 Williamsburg Rd, Richmond, VA 23231',
}
const placeId = 'ChIJ2d1BoHkasYkRQ4d1E53PRnU'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'east-end-muffler-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Muffler shop',
    },
    offer: {
      shortText: 'Request an exhaust estimate with the vehicle details, symptoms and optional photographs',
      badge: 'Exhaust estimates',
    },
    branding: {
      primaryColor: profile.theme.brand,
      accentColor: profile.theme.accent,
      logoUrl: '/brands/east-end-muffler-wordmark.png',
      logoAlt: 'East End Muffler',
    },
    hero: {
      headline: "Richmond's Local Muffler & Exhaust Specialists.",
      subheadline: 'Muffler repair, exhaust repair and exhaust welding at 3004 Williamsburg Rd in Richmond, VA. Call, text, or send the vehicle and symptoms for an estimate.',
    },
    services: [
      { name: 'Muffler Repair and Replacement', description: 'Muffler repair and replacement for a loud, rusted or rattling muffler.' },
      { name: 'Exhaust System Diagnostics and Repairs', description: 'Exhaust system diagnostics and repair inquiries. Share the symptoms and the shop confirms the cause on the vehicle.' },
      { name: 'Exhaust Leak Repairs', description: 'Exhaust leak repair inquiries. Tell us where you hear or smell the leak.' },
      { name: 'Exhaust Pipe Replacement', description: 'Exhaust pipe replacement inquiries for rusted, broken or damaged pipe.' },
      { name: 'Exhaust Welding and Fabrication', description: 'Exhaust welding and fabrication for cracked, broken or separated exhaust sections.' },
      { name: 'Flex Pipe Repairs', description: 'Flex pipe repair inquiries. Note the noise, leak or broken section and send a photograph if you can.' },
      { name: 'Catalytic Converter Replacement', description: 'Catalytic converter replacement inquiries. The shop confirms the converter on the vehicle before a replacement is discussed.' },
      { name: 'Exhaust Manifold Repairs', description: 'Exhaust manifold repair inquiries. Describe the tick, leak or smell and when you notice it.' },
      { name: 'Oxygen Sensor-Related Exhaust Work', description: 'Oxygen sensor-related exhaust inquiries. Note a warning light, smell or change in how the vehicle runs.' },
      { name: 'Custom Exhaust Fabrication', description: 'Custom exhaust fabrication inquiries. Describe the vehicle and the exhaust work you have in mind.' },
    ],
    areasServed: ['Richmond', 'Henrico', 'Varina', 'Sandston', 'Highland Springs', 'Montrose', 'Mechanicsville'],
    sampleReviews: [],
    about: {
      story: [
        'East End Muffler is an independent automotive exhaust and muffler repair shop at 3004 Williamsburg Rd, Richmond, VA 23231. The shop focuses on practical, affordable muffler repair, muffler replacement and exhaust welding.',
        'Call, text, or send the vehicle year, make and model, the symptoms, a description of the damage and optional photographs. Exhaust system diagnostics, leak repairs, pipe replacement, flex pipe repairs, catalytic converter replacement, exhaust manifold repairs, oxygen sensor-related exhaust work and custom exhaust fabrication are inquiries to confirm with the shop. Customers coming from nearby East End and Henrico communities, including Varina, Sandston, Highland Springs, Montrose and Mechanicsville, can call to confirm service for their town.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: "Richmond's Local Muffler & Exhaust Specialists.",
      whyUsReasons: [
        { icon: 'Wind', title: 'Exhaust estimates', description: 'Select the symptoms, enter the year, make and model, describe the damage, and add photographs if you have them.' },
        { icon: 'PhoneCall', title: 'Call or text', description: 'Reach East End Muffler at +1 (804) 218-9419 by phone or text.' },
        { icon: 'Factory', title: 'Straightforward repairs', description: 'Practical, affordable muffler repair, muffler replacement and exhaust welding. Other exhaust inquiries are confirmed with the shop.' },
        { icon: 'MapPin', title: 'Richmond location', description: 'The shop is at 3004 Williamsburg Rd. Nearby East End and Henrico communities can call to confirm service.' },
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
