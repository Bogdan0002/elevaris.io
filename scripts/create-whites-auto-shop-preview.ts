/**
 * Creates (or refreshes) White's Auto Shop on whites-auto-shop-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-whites-auto-shop-preview.ts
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

const resolved = specialtyProfileFor('whites-auto-shop-v1')
if (!resolved) throw new Error('whites-auto-shop-v1 profile missing')
const profile = resolved

const business = {
  name: "White's Auto Shop",
  city: 'Mill Creek',
  state: 'OK',
  phone: '(405) 268-7402',
  address: '303 S Frost Ave, Mill Creek, OK 74856',
}
const placeId = 'ChIJu07L47g1s4cRcqxxbPQXHNM'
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
    templateId: 'whites-auto-shop-v1',
    business,
    placeId,
    // Hours, rating and reviews are left out until the owner confirms them.
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Auto repair shop',
      profileUrl: `https://www.google.com/maps/search/?api=1&query=Whites+Auto+Shop+Mill+Creek+OK&query_place_id=${placeId}`,
    },
    offer: { shortText: 'Show us the problem and get in touch with the shop' },
    branding: {
      primaryColor: profile.theme.brand,
      accentColor: profile.theme.accent,
      logoUrl: '/brands/whites-auto-shop-logo.svg',
      logoAlt: "White's Auto Shop",
    },
    hero: {
      headline: 'Car trouble? Let’s figure it out.',
      subheadline: "Tell White's Auto Shop what’s happening with your vehicle. Describe the symptoms, share your vehicle details and get in touch with the shop.",
    },
    services: [
      { name: 'Engine Performance', description: blurb('engine') },
      { name: 'Brakes', description: blurb('brakes') },
      { name: 'Starting & Electrical', description: blurb('electrical') },
      { name: 'Steering & Suspension', description: blurb('steering') },
      { name: 'Cooling System', description: blurb('cooling') },
      { name: 'Transmission Symptoms', description: blurb('transmission') },
      { name: 'Dashboard Warning Lights', description: blurb('light') },
      { name: 'Mechanical Troubleshooting', description: blurb('troubleshooting') },
      { name: 'General Maintenance', description: blurb('maintenance') },
      { name: 'Automotive Machine Shop', description: blurb('machine') },
    ],
    areasServed: ['Mill Creek', 'Sulphur', 'Tishomingo', 'Davis', 'Ravia', 'Connerville', 'Ada'],
    sampleReviews: [],
    about: {
      story: [
        "When something’s wrong with your car, it can be hard to explain. White's Auto Shop is at 303 S Frost Ave in Mill Creek, Oklahoma, and you can start with whatever you noticed: a noise, a light, a pull to one side.",
        'Daily driver, work truck or the family car, tell us what it’s doing and when it happens. If you need a mechanic in Mill Creek, call the shop or send a request, and we’ll talk about vehicle repair from there.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Car trouble? Let’s figure it out.',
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
