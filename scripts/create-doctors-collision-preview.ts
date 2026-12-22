/**
 * Creates (or refreshes) Doctors Collision on doctors-collision-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-doctors-collision-preview.ts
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

const resolved = specialtyProfileFor('doctors-collision-v1')
if (!resolved) throw new Error('doctors-collision-v1 profile missing')
const profile = resolved

const business = {
  name: 'Doctors Collision',
  city: 'Shreveport',
  state: 'LA',
  phone: '+1 (318) 519-2825',
  address: '6255 Greenwood Rd, Shreveport, LA 71119',
}
const placeId = 'ChIJgzw1LXrRNoYRvYz9yrQ-nlQ'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'doctors-collision-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Automotive Repair Shop',
    },
    offer: {
      shortText: 'Request a collision estimate with photos of the damage',
      badge: 'Collision estimates',
    },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'ACCIDENT DAMAGE. RESTORED.',
      subheadline: 'Collision repair, bodywork and paint restoration in Shreveport, Louisiana.',
    },
    services: [
      { name: 'Automotive Collision Repair', description: 'Automotive collision repair inquiries after an accident. Select the damaged areas and add photos.' },
      { name: 'Auto Body Repair', description: 'Auto body repair inquiries for panels, fit and exterior damage. Photos help the estimate.' },
      { name: 'Automotive Painting and Refinishing', description: 'Automotive painting and refinishing inquiries. Note the panels and the current finish.' },
      { name: 'Dent and Scratch Repair', description: 'Dent and scratch repair inquiries. A close photo from an angle shows the depth and the paint.' },
      { name: 'Bumper Repair and Replacement', description: 'Bumper repair and replacement inquiries. Send a photo of the crack, scrape or pushed-in cover.' },
      { name: 'Exterior Vehicle Restoration', description: 'Exterior vehicle restoration inquiries for cosmetic damage. Describe the panels and the finish you want reviewed.' },
      { name: 'Accident Damage Assessment', description: 'Accident damage assessment inquiries. Send photos of the vehicle and describe what happened.' },
      { name: 'General Automotive Repair Inquiries', description: 'General automotive repair inquiries. Tell the shop the vehicle and what it needs checked.' },
    ],
    areasServed: ['Shreveport', 'Greenwood', 'Bossier City', 'Blanchard', 'Keithville'],
    about: {
      story: [
        'Doctors Collision is a local automotive repair and collision-focused business at 6255 Greenwood Rd in Shreveport, Louisiana. The shop takes inquiries for collision repair, auto body repair, painting and refinishing, dent and scratch repair, bumper repair, exterior restoration and accident damage assessment.',
        'Specific repair capabilities are confirmed when the shop reviews the vehicle. Call or send the damaged areas, vehicle details, a description of the damage and photographs. Serving Shreveport, Greenwood, Bossier City, Blanchard, Keithville and surrounding communities.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Accident damage. Restored.',
      whyUsReasons: [
        { icon: 'Car', title: 'Collision estimates', description: 'Mark the damaged panels, add the vehicle details and describe what happened.' },
        { icon: 'Brush', title: 'Bodywork and paint', description: 'Collision, body, dent, scratch, bumper and refinishing inquiries, with photographs of the damage.' },
        { icon: 'Search', title: 'Damage assessment', description: 'Accident damage assessment inquiries start with photos and a description of the vehicle.' },
        { icon: 'MapPin', title: 'Shreveport area', description: 'Greenwood Road shop for customers coming from Greenwood, Bossier City, Blanchard, Keithville and nearby communities.' },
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
