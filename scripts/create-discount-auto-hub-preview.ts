/**
 * Creates (or refreshes) Discount Auto Hub on discount-auto-hub-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-discount-auto-hub-preview.ts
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

const resolved = specialtyProfileFor('discount-auto-hub-v1')
if (!resolved) throw new Error('discount-auto-hub-v1 profile missing')
const profile = resolved

const business = {
  name: 'Discount Auto Hub',
  city: 'Tulsa',
  state: 'OK',
  phone: '+1 (918) 819-6114',
  address: '2700 N Madison Ave, Tulsa, OK 74106',
}
const placeId = 'ChIJiQeiFbHttocRgtuY9tM9NhM'
const hours = 'Monday: 8 AM – 6:30 PM, Tuesday: 8 AM – 6:30 PM, Wednesday: 8 AM – 6:30 PM, Thursday: 8 AM – 6:30 PM, Friday: 8 AM – 6:30 PM, Saturday: 9 AM – 3 PM, Sunday: Closed'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'discount-auto-hub-v1',
    business,
    placeId,
    hours,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Auto body shop',
    },
    offer: {
      shortText: 'Send the vehicle details, a damage description and photographs for a repair estimate',
      badge: 'Repair estimates',
    },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'Restore Your Ride. Get Back on the Road.',
      subheadline: 'Auto body repair for local drivers in North Tulsa, Oklahoma.',
    },
    services: [
      { name: 'Auto body repair', description: 'Auto body repair inquiries for panels, fit and exterior damage. Photos help the estimate.' },
      { name: 'Collision damage repairs', description: 'Collision damage repair inquiries. Select the damaged areas, describe what happened and add photos.' },
      { name: 'Dent and scratch repair', description: 'Dent and scratch repair inquiries. A close photo from an angle shows the depth and the paint.' },
      { name: 'Automotive painting and refinishing', description: 'Automotive painting and refinishing inquiries. Note the panels and the current finish.' },
      { name: 'Bumper and fender repair', description: 'Bumper and fender repair inquiries. Send a photo of the crack, scrape, dent or pushed-in panel.' },
      { name: 'Body panel replacement', description: 'Body panel replacement inquiries. Name the panel if you know it, and send photos of the damage.' },
      { name: 'Cosmetic vehicle restoration', description: 'Cosmetic vehicle restoration inquiries. Describe the panels and the finish you want reviewed.' },
      { name: 'Automotive replacement parts inquiries', description: 'Automotive replacement parts inquiries. Name the part if you know it, and the vehicle it is for.' },
    ],
    areasServed: ['Tulsa', 'North Tulsa', 'Owasso', 'Sand Springs', 'Broken Arrow'],
    about: {
      story: [
        'Discount Auto Hub is a local automotive body shop at 2700 N Madison Ave in North Tulsa, Oklahoma. The shop takes inquiries for auto body repair, collision damage repairs, dent and scratch repair, automotive painting and refinishing, bumper and fender repair, body panel replacement, cosmetic vehicle restoration, and automotive replacement parts.',
        'Specific repair capabilities are confirmed when the shop reviews the vehicle. Call or send the vehicle details, a description of the damage and photographs. Serving local drivers in Tulsa, North Tulsa, Owasso, Sand Springs, Broken Arrow and surrounding communities.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Restore your ride. Get back on the road.',
      whyUsReasons: [
        { icon: 'Car', title: 'Repair estimates', description: 'Add the vehicle details, describe the damage and upload photographs.' },
        { icon: 'Brush', title: 'Bodywork and paint', description: 'Collision, dent, scratch, bumper, fender, panel and refinishing inquiries start with photos.' },
        { icon: 'Package', title: 'Parts inquiries', description: 'Replacement part questions can include the vehicle and the part name if you know it.' },
        { icon: 'MapPin', title: 'North Tulsa', description: 'Madison Avenue shop for drivers coming from Tulsa, Owasso, Sand Springs, Broken Arrow and nearby communities.' },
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
