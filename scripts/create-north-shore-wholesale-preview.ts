/**
 * Creates (or refreshes) North Shore Wholesale on auto-dealer-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-north-shore-wholesale-preview.ts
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

const resolved = specialtyProfileFor('auto-dealer-v1')
if (!resolved) throw new Error('auto-dealer-v1 profile missing')
const profile = resolved

const business = {
  name: 'North Shore Wholesale',
  city: 'Covington',
  state: 'LA',
  phone: '+1 504-234-4458',
  address: 'Covington, LA 70433',
}
const placeId = 'ChIJ1druE5RcJ4YR2U5TBBXnTk4'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'auto-dealer-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Used car dealer',
      additionalCategories: ['Truck dealer', 'Auto repair shop'],
    },
    offer: { shortText: 'Send the vehicle you want or the repair you need' },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'Vehicles, trucks and repairs.',
      subheadline: 'Used vehicles, commercial trucks, brokerage and automotive service for buyers and operators around Covington and the North Shore.',
    },
    services: [
      { name: 'Used Vehicle Sales', description: 'Used vehicle sales inquiries for cars, SUVs and pickups.' },
      { name: 'Commercial Truck Sales', description: 'Commercial truck sales inquiries for owner-operators and transportation businesses.' },
      { name: 'Automotive Brokerage', description: 'Automotive brokerage inquiries for buyers and sellers who want help placing a vehicle.' },
      { name: 'General Automotive Repair', description: 'General automotive repair inquiries for cars, trucks and work vehicles.' },
      { name: 'Automotive Electrical Services', description: 'Automotive electrical service inquiries for warning lights, charging and wiring faults.' },
      { name: 'Vehicle Tune-ups', description: 'Vehicle tune-up inquiries for routine service and cars that need attention.' },
    ],
    areasServed: ['Covington', 'Mandeville', 'Madisonville', 'Abita Springs', 'Hammond', 'Slidell', 'Southeastern Louisiana'],
    about: {
      story: [
        'North Shore Wholesale is an automotive sales, brokerage and repair business in Covington, Louisiana. The business is associated with used vehicle sales, commercial truck sales and automotive brokerage, with automotive repair, electrical service and tune-up inquiries.',
        'Individual buyers, commercial truck operators, owner-operators and transportation businesses can call or send the vehicle they want to buy or the repair they need. Serving Covington, Mandeville, Madisonville, Abita Springs, Hammond, Slidell and surrounding southeastern Louisiana communities.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Vehicles, trucks and repairs.',
      whyUsReasons: [
        { icon: 'Car', title: 'Used vehicles and trucks', description: 'Ask about cars, SUVs, pickups and commercial trucks, with year, mileage and price on the listing.' },
        { icon: 'Handshake', title: 'Brokerage inquiries', description: 'Buyers and sellers can send the vehicle they want to find or place.' },
        { icon: 'Wrench', title: 'Repair and service requests', description: 'General repair, electrical service and tune-up inquiries start with the vehicle and the symptom.' },
        { icon: 'MapPin', title: 'Local to the North Shore', description: 'Covington business serving Mandeville, Madisonville, Abita Springs, Hammond, Slidell and nearby towns.' },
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
