/**
 * Creates (or refreshes) Straightshooters Mobile Mechanic on straightshooters-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-straightshooters-preview.ts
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

const resolved = specialtyProfileFor('straightshooters-v1')
if (!resolved) throw new Error('straightshooters-v1 profile missing')
const profile = resolved

const business = {
  name: 'Straightshooters Mobile Mechanic',
  city: 'Tuttle',
  state: 'OK',
  phone: '+1 (928) 533-0889',
  address: '5455 Mac Rd, Tuttle, OK 73089',
}
const placeId = 'ChIJTZ_eCrJ1socROCrWLX0iSNw'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'straightshooters-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Auto repair shop',
    },
    offer: {
      shortText: 'Send the vehicle details, the symptom and where it is parked',
      badge: 'Mobile service',
    },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'No Runaround. Just Straightforward Auto Repair.',
      subheadline: 'Professional mobile mechanic services that come to you in Tuttle, Oklahoma.',
    },
    services: [
      { name: 'Mobile automotive repairs', description: 'Repair inquiries for work that can be reviewed where the vehicle is parked.' },
      { name: 'Engine diagnostics', description: 'Diagnostic inquiries for a check-engine light, rough running or a loss of power.' },
      { name: 'Brake repairs', description: 'Brake inquiries for noise, a soft pedal, pulling or vibration.' },
      { name: 'Battery, starter and alternator replacement', description: 'Starting and charging inquiries for a vehicle that will not crank or keeps losing charge.' },
      { name: 'Electrical troubleshooting', description: 'Electrical inquiries for lights, accessories, wiring or a vehicle that loses power.' },
      { name: 'Vehicle maintenance', description: 'Maintenance inquiries such as fluids, filters and routine service.' },
      { name: 'Cooling system repairs', description: 'Cooling inquiries for overheating, coolant loss or a climbing temperature gauge.' },
      { name: 'No-start diagnostics', description: 'No-start inquiries for a car or pickup that will not crank or will not stay running.' },
    ],
    areasServed: ['Tuttle', 'Newcastle', 'Blanchard', 'Chickasha', 'Mustang', 'Amber'],
    about: {
      story: [
        'Straightshooters Mobile Mechanic takes mobile automotive repair inquiries in Tuttle, Oklahoma. The request starts with the vehicle details, the symptom and where the vehicle is parked.',
        'Specific repair capabilities are confirmed when the mechanic reviews the vehicle. Call or send the year, make, model, location and a description of the problem. Nearby towns are places drivers ask about. Each stop is confirmed.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'No runaround. Just straightforward auto repair.',
      whyUsReasons: [
        { icon: 'MapPinned', title: 'Mobile service requests', description: 'Send the vehicle details, the symptom and where it is parked.' },
        { icon: 'Search', title: 'Diagnostics and no-starts', description: 'Describe what the vehicle is doing. The visit confirms the cause.' },
        { icon: 'CircleDot', title: 'Brakes, batteries and cooling', description: 'Starting, brake, electrical and cooling inquiries can include a photo.' },
        { icon: 'PhoneCall', title: 'Call your mechanic', description: 'Call with the vehicle location if you want to talk it through.' },
      ],
    },
    features: { mobileService: true, insuranceHelp: false, showReviews: true, enableChat: true },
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
