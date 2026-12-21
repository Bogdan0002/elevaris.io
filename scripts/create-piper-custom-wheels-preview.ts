/**
 * Creates (or refreshes) Piper Custom Wheels & Suspension on custom-wheels-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-piper-custom-wheels-preview.ts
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

const resolved = specialtyProfileFor('custom-wheels-v1')
if (!resolved) throw new Error('custom-wheels-v1 profile missing')
const profile = resolved

const business = {
  name: 'Piper Custom Wheels & Suspension, LLC',
  city: 'Walker',
  state: 'LA',
  phone: '+1 225-726-3617',
  address: '9929 Florida Blvd, Walker, LA 70785',
}
const placeId = 'ChIJQ7W_RADBJoYRNctP7zpli5k'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'custom-wheels-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Automotive Repair Shop',
      additionalCategories: ['Car customization', 'Tire shop'],
      rating: 4,
      reviewCount: 4,
    },
    offer: { shortText: 'Tell us the vehicle and the stance you want' },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'Wheels. Stance. Built for the road.',
      subheadline: 'Custom wheels, tire fitment and suspension upgrades for trucks, SUVs and daily drivers around Walker and greater Baton Rouge.',
    },
    services: [
      { name: 'Custom Wheels & Rims', description: 'Aftermarket wheels and rims chosen for fitment, look and how you drive.' },
      { name: 'Tire Installation & Packages', description: 'Tire installation and wheel-and-tire packages matched to your vehicle.' },
      { name: 'Suspension Upgrades', description: 'Suspension upgrades planned for ride, clearance and the stance you want.' },
      { name: 'Lift & Leveling Kit Inquiries', description: 'Lift and leveling kit inquiries for trucks and SUVs.' },
      { name: 'Lowering Kit Inquiries', description: 'Lowering kit inquiries for a cleaner stance and fitment.' },
      { name: 'Aftermarket Accessories', description: 'Aftermarket accessories discussed around the build you have in mind.' },
      { name: 'Automotive Repair', description: 'Automotive repair inquiries alongside the custom work.' },
    ],
    areasServed: ['Walker', 'Denham Springs', 'Livingston', 'Watson', 'Baton Rouge', 'Livingston Parish'],
    hours: 'Monday–Thursday 9 AM–5 PM, Friday 9 AM–5:30 PM, Saturday 9 AM–2 PM, Sunday Closed',
    about: {
      story: [
        'Piper Custom Wheels & Suspension, LLC is a locally owned automotive customization and repair business in Walker, Louisiana, owned by Dustin Piper since 2016. The shop focuses on custom wheels, suspension upgrades, tire installations and automotive repair for drivers across Livingston Parish and greater Baton Rouge.',
        'Got a truck that needs a new stance, a wheel-and-tire package, or a repair while you are there? Call or send a build request with the year, make, model and the modifications you want. Serving Walker, Denham Springs, Livingston, Watson and the Baton Rouge area.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Wheels. Stance. Built for the road.',
      whyUsReasons: [
        { icon: 'CircleDot', title: 'Fitment first', description: 'Wheels and tires planned around the vehicle, not guessed from a catalog photo.' },
        { icon: 'MoveVertical', title: 'Stance that fits the truck', description: 'Lift, level and lowering inquiries talked through before parts are ordered.' },
        { icon: 'Truck', title: 'Built for trucks & SUVs', description: 'Pickup and SUV projects come first, with cars welcome for the same custom work.' },
        { icon: 'MapPin', title: 'Local to the parish', description: 'Walker-based shop serving Livingston Parish and greater Baton Rouge.' },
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
