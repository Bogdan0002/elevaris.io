/**
 * Creates (or refreshes) Wolfe Automotive LLC on wolfe-automotive-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-wolfe-automotive-preview.ts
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

const resolved = specialtyProfileFor('wolfe-automotive-v1')
if (!resolved) throw new Error('wolfe-automotive-v1 profile missing')
const profile = resolved

const business = {
  name: 'Wolfe Automotive LLC',
  city: 'Fort Wayne',
  state: 'IN',
  phone: '+1 260-442-4028',
  address: '9030 Wheelock Rd, Fort Wayne, IN 46835',
}
const placeId = 'ChIJAYOVFhHlFYgRIXj_tcnj1Pk'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'wolfe-automotive-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Automotive Repair Shop',
    },
    offer: {
      shortText: 'Send the vehicle details, requested services and photographs for a quote',
      badge: 'Quote requests',
    },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'Repair. Refinish. Make it yours.',
      subheadline: 'Auto repair, auto body repair, custom automotive painting and powder coating in Fort Wayne, Indiana.',
    },
    services: [
      { name: 'General Automotive Repair and Diagnostics', description: 'General automotive repair and diagnostic inquiries. Start with the year, make, model and what the vehicle is doing.' },
      { name: 'Auto Body and Collision-Related Repairs', description: 'Auto body and collision-related repair inquiries. Mark the damaged areas and add photographs.' },
      { name: 'Custom Automotive Painting and Refinishing', description: 'Custom automotive painting and refinishing inquiries. Note the panels, the current color and the finish you want reviewed.' },
      { name: 'Automotive Panel, Hood and Bumper Repairs', description: 'Panel, hood and bumper repair inquiries. Send photos of the damage and name the area if you know it.' },
      { name: 'Powder Coating for Wheels, Rims and Components', description: 'Powder coating inquiries for wheels, rims and automotive components. Send photos of the parts and the finish you want reviewed.' },
      { name: 'Sandblasting and Surface Preparation', description: 'Sandblasting and surface preparation inquiries. Name the part or panel and describe the current surface.' },
      { name: 'Brake Repairs and Brake Line Replacement', description: 'Brake repair and brake line replacement inquiries. Describe the noise, pedal feel or leak and send a photo if you can.' },
      { name: 'Steering and Suspension Diagnostics', description: 'Steering and suspension diagnostic inquiries. Note pulling, noise, vibration or a ride that feels unsettled.' },
      { name: 'European and Imported Vehicle Repairs', description: 'European and imported vehicle repair inquiries, including BMW and Audi. Send the year, make, model and what the vehicle is doing.' },
      { name: 'Automotive Customization and Aftermarket Installation', description: 'Automotive customization and aftermarket installation inquiries. Describe the vehicle and the project you want to discuss.' },
    ],
    areasServed: ['Fort Wayne', 'New Haven', 'Huntertown', 'Leo-Cedarville', 'Grabill', 'Woodburn', 'Auburn'],
    hours: '',
    sampleReviews: [],
    about: {
      story: [
        'Wolfe Automotive LLC is an independent automotive repair, auto body and custom refinishing shop at 9030 Wheelock Rd in Fort Wayne, Indiana. The shop takes inquiries for mechanical repair and diagnostics, body and collision-related repairs, custom painting, panel work, powder coating, sandblasting, brakes, steering and suspension, imported vehicles, and customization.',
        'Everyday drivers and enthusiasts can call, discuss a project, or send the year, make, model, requested services and photographs. Specific capabilities are confirmed when the shop reviews the vehicle or the parts. Nearby communities listed here are places drivers ask about; confirm with the shop before traveling.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Repair, bodywork and custom refinishing in Fort Wayne, Indiana.',
      whyUsReasons: [
        { icon: 'Wrench', title: 'Repair and diagnostics', description: 'Send the year, make, model and what the vehicle is doing.' },
        { icon: 'PaintBucket', title: 'Body, paint and finishing', description: 'Ask about bodywork, custom painting, powder coating or sandblasting, with photos if you have them.' },
        { icon: 'PhoneCall', title: 'Quote, project or a call', description: 'Request a quote, discuss a project, or call the shop at 9030 Wheelock Rd.' },
        { icon: 'MapPin', title: 'Fort Wayne area', description: 'Wheelock Road shop for customers coming from New Haven, Huntertown, Leo-Cedarville, Grabill, Woodburn, Auburn and nearby communities.' },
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
