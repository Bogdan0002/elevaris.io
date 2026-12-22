/**
 * Creates (or refreshes) Vince Ed Automotive Repair Service on machine-shop-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-vince-ed-machine-shop-preview.ts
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

const resolved = specialtyProfileFor('machine-shop-v1')
if (!resolved) throw new Error('machine-shop-v1 profile missing')
const profile = resolved

const business = {
  name: 'Vince Ed Automotive Repair Service',
  city: 'Bastrop',
  state: 'LA',
  phone: '+1 318-499-0638',
  address: '1104 Edmonds Ave, Bastrop, LA 71220',
}
const placeId = 'ChIJ3YAnY_phLoYRhqv_r9_SVlA'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'machine-shop-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Machine shop',
      additionalCategories: ['Automotive repair shop', 'Transmission shop'],
      rating: 5,
      reviewCount: 4,
    },
    offer: { shortText: 'Send the year, make, model and the repair you need' },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'Engine work and mechanical repairs.',
      subheadline: 'Independent automotive repair and machine shop service for drivers around Bastrop with engine, transmission and mechanical problems.',
    },
    services: [
      { name: 'General Automotive Repair', description: 'General automotive repair inquiries for mechanical problems, starting with the vehicle and the symptom.' },
      { name: 'Engine Diagnostics and Repair', description: 'Engine diagnostic and repair inquiries for hard starts, lost power, noise, smoke and overheating.' },
      { name: 'Engine Rebuilding', description: 'Engine rebuilding inquiries. Send the year, make, model and what the engine is doing.' },
      { name: 'Automotive Machine Shop Services', description: 'Automotive machine shop inquiries for engine parts and mechanical work that needs more than a quick look.' },
      { name: 'Transmission Diagnostics and Repair', description: 'Transmission diagnostic and repair inquiries for slipping, hard shifts and vehicles that will not move.' },
      { name: 'Brake Repair and Replacement', description: 'Brake repair and replacement inquiries for grinding, pulling or a soft pedal.' },
      { name: 'Automotive Air Conditioning Repair', description: 'Automotive air conditioning repair inquiries when the cabin will not cool.' },
      { name: 'Oil Changes and Preventive Maintenance', description: 'Oil changes and preventive maintenance inquiries to keep the vehicle in regular service.' },
      { name: 'Mechanical Troubleshooting', description: 'Mechanical troubleshooting inquiries for problems that keep coming back.' },
    ],
    areasServed: ['Bastrop', 'Monroe', 'Sterlington', 'Collinston', 'Mer Rouge', 'Oak Ridge', 'Morehouse Parish'],
    about: {
      story: [
        'Vince Ed Automotive Repair Service is an independent automotive repair and machine shop in Bastrop, Louisiana. The shop handles mechanical repairs, engine work, transmission service, brakes and automotive air conditioning.',
        'Vehicle owners with engine problems, transmission trouble, mechanical breakdowns or a repair that keeps coming back can call or send the year, make, model and the symptom. Serving Bastrop, Monroe, Sterlington, Collinston, Mer Rouge, Oak Ridge and surrounding Morehouse Parish communities.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Engine work and mechanical repairs.',
      whyUsReasons: [
        { icon: 'Gauge', title: 'Engine and mechanical work', description: 'Engine diagnostics, repair and rebuilding inquiries start with the vehicle and what it is doing.' },
        { icon: 'Cog', title: 'Machine shop service', description: 'Automotive machine shop inquiries for engine parts and mechanical work that needs more than a quick look.' },
        { icon: 'Search', title: 'Hard-to-solve problems', description: 'Mechanical troubleshooting for problems that keep coming back, with the year, make and model up front.' },
        { icon: 'MapPin', title: 'Local to Bastrop', description: 'Bastrop shop serving Monroe, Sterlington, Collinston, Mer Rouge, Oak Ridge and nearby Morehouse Parish towns.' },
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
