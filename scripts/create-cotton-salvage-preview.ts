/**
 * Creates (or refreshes) Cotton Salvage on cotton-salvage-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-cotton-salvage-preview.ts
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

const resolved = specialtyProfileFor('cotton-salvage-v1')
if (!resolved) throw new Error('cotton-salvage-v1 profile missing')
const profile = resolved

const business = {
  name: 'Cotton Salvage',
  city: 'Wagoner',
  state: 'OK',
  phone: '(918) 402-4000',
  address: '18740 E 650 Rd, Wagoner, OK 74467',
}
const placeId = 'ChIJtx9e-ylptocRBtY11uG4di4'
const blurb = (key: string) => profile.services.find((service) => service.key === key)?.blurb || ''

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    offerVariant: 'b',
    slug,
    niche: 'auto-repair',
    templateId: 'cotton-salvage-v1',
    business,
    placeId,
    // Hours, rating and reviews are left out: public listings disagree, so the owner confirms them.
    googleBusinessProfile: { placeId, primaryCategory: 'Auto repair shop' },
    offer: { shortText: 'Tell us the vehicle and the part, and ask about availability' },
    branding: {
      primaryColor: profile.theme.brand,
      accentColor: profile.theme.accent,
      logoUrl: '/brands/cotton-salvage-logo.svg',
      logoAlt: 'Cotton Salvage',
    },
    hero: {
      headline: 'Looking for a part?',
      subheadline: 'Tell us what you drive and what you need. Contact Cotton Salvage to check availability and discuss your automotive needs.',
    },
    services: [
      { name: 'Doors, Hoods & Fenders', description: blurb('panels') },
      { name: 'Bumpers & Grilles', description: blurb('bumpers') },
      { name: 'Headlights & Taillights', description: blurb('lights') },
      { name: 'Mirrors & Glass', description: blurb('glass') },
      { name: 'Engines & Mechanical', description: blurb('engine') },
      { name: 'Cooling & Electrical', description: blurb('cooling') },
      { name: 'Wheels', description: blurb('wheels') },
      { name: 'Truck Beds & Tailgates', description: blurb('beds') },
    ],
    areasServed: ['Wagoner', 'Coweta', 'Muskogee', 'Broken Arrow', 'Tahlequah', 'Fort Gibson', 'Inola'],
    sampleReviews: [],
    about: {
      story: [
        'Cotton Salvage is at 18740 E 650 Rd in Wagoner, Oklahoma. Whether you fix your own truck, run a shop or have an old project in the barn, start with the vehicle and the part.',
        'Call us or send a request with the year, make and model. We’ll talk about what you need before you make the drive.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Tell us what you drive and what you need.',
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
