/**
 * Replaces the Totally Automotive preview on auto-repair-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-totally-automotive-preview.ts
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

const resolved = specialtyProfileFor('auto-repair-v1')
if (!resolved) throw new Error('auto-repair-v1 profile missing')
const profile = resolved

const business = {
  name: 'Totally Automotive',
  city: 'Coyle',
  state: 'OK',
  phone: '+1 405-471-1518',
  address: '9609 Coyle Rd, Coyle, OK 73027',
}
const placeId = 'ChIJpdNQ_T6ZsYcRgqaUXWRWOo8'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'auto-repair-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Auto repair shop',
    },
    offer: {
      shortText: 'Send the year, make, model and a description of the problem',
      badge: 'Local auto repair',
    },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'Local Auto Repair in Coyle.',
      subheadline: 'Approachable automotive repair and maintenance for drivers in Coyle and nearby communities. Call, get directions, or send the year, make, model and what the vehicle is doing.',
    },
    services: [
      { name: 'General Automotive Repair', description: 'Repair inquiries that start with the vehicle and a short description of the problem.' },
      { name: 'Vehicle Diagnostics and Troubleshooting', description: 'Diagnostic inquiries for a warning light, rough running or a problem that keeps coming back.' },
      { name: 'Preventive Maintenance', description: 'Maintenance inquiries such as oil, fluids, filters and routine service.' },
      { name: 'Brake and Suspension Concerns', description: 'Brake and suspension inquiries for noise, a soft pedal, pulling or an unsettled ride.' },
      { name: 'Engine and Mechanical Problems', description: 'Engine and mechanical inquiries. Send what the vehicle is doing and when it started.' },
      { name: 'Electrical and Starting Issues', description: 'Starting and electrical inquiries. Note whether the engine cranks, clicks or stays silent.' },
      { name: 'Vehicle Inspection and Repair Inquiries', description: 'Inspection and repair inquiries. The shop confirms what it can check after seeing the vehicle.' },
    ],
    areasServed: ['Coyle', 'Guthrie', 'Langston', 'Mulhall', 'Orlando', 'Stillwater', 'Crescent'],
    hours: '',
    sampleReviews: [],
    about: {
      story: [
        'Totally Automotive is a local automotive repair shop at 9609 Coyle Rd in Coyle, Oklahoma, for drivers in Coyle and nearby communities who want a clear way to call, get directions, or describe a repair.',
        'Send the year, make, model and what the vehicle is doing. Call the shop to confirm the repair, the timing, and whether the vehicle can be seen.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Local automotive repair in Coyle, Oklahoma.',
      whyUsReasons: [
        { icon: 'Wrench', title: 'Repair requests', description: 'Send the year, make, model and a description of the problem.' },
        { icon: 'Search', title: 'Diagnostics and maintenance', description: 'Ask about a warning light, a noise, or routine service.' },
        { icon: 'PhoneCall', title: 'Call or get directions', description: 'Reach the shop at 9609 Coyle Rd in Coyle.' },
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
