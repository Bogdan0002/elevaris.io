/**
 * Creates (or refreshes) Wild Child's Hawg Farm on hawg-farm-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-hawg-farm-preview.ts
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

const resolved = specialtyProfileFor('hawg-farm-v1')
if (!resolved) throw new Error('hawg-farm-v1 profile missing')
const profile = resolved

const business = {
  name: "Wild Child's Hawg Farm",
  city: 'Franklinton',
  state: 'LA',
  phone: '+1 985-635-1127',
  address: '50260 LA-1072, Franklinton, LA 70438',
}
const placeId = 'ChIJx8ChXxt9J4YR7_ZE1znc7B0'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'hawg-farm-v1',
    business,
    placeId,
    hours: 'Workshop restoration is underway. Call for reopening updates.',
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Mechanic',
    },
    offer: {
      shortText: 'Send an inquiry for reopening updates, a part or a repair question',
      badge: 'Preparing to reopen',
    },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'Cars. Bikes. Parts.',
      subheadline: 'Independent automotive and powersports repair, machining inquiries and replacement parts around Franklinton. The workshop is being restored, so send an inquiry for updates.',
    },
    services: [
      { name: 'General Automotive Repairs', description: 'General automotive repair inquiries for mechanical problems, starting with the vehicle and the symptom.' },
      { name: 'Motorcycle Repairs and Parts', description: 'Motorcycle repair and parts inquiries. Send the year, make, model and what the bike needs.' },
      { name: 'ATV and Four-Wheeler Repairs', description: 'ATV and four-wheeler repair inquiries for machines that will not start, pull or stay together.' },
      { name: 'Automotive Machining Inquiries', description: 'Automotive machining inquiries. Send the part, the vehicle and what you need checked.' },
      { name: 'Automotive and Truck Replacement Parts', description: 'Automotive and truck replacement part inquiries. Include the vehicle and the part if you know it.' },
      { name: 'Used Automotive Parts', description: 'Used automotive parts inquiries, matched against the year, make, model and the part you need.' },
      { name: 'Used Tires', description: 'Used tire inquiries. Send the size and the vehicle so availability can be checked later.' },
      { name: 'Used Vehicle Sales and Inquiries', description: 'Used vehicle sales inquiries. Tell us the kind of vehicle you are looking for.' },
    ],
    areasServed: ['Franklinton', 'Bogalusa', 'Enon', 'Mount Hermon', 'Washington Parish'],
    about: {
      story: [
        "Wild Child's Hawg Farm is an independent automotive and powersports repair and parts business at 50260 LA-1072 in Franklinton, Louisiana. The shop covers general mechanical repairs, motorcycle and ATV work, automotive machining inquiries, replacement parts, used automotive parts, used tires and used vehicle inquiries.",
        'Restoring the workshop building is the current priority. Call or send the vehicle, the part, the compatibility question or the repair need, and ask for reopening updates. Serving Franklinton, Bogalusa, Enon, Mount Hermon and the wider Washington Parish area.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Cars. Bikes. Parts.',
      whyUsReasons: [
        { icon: 'Wrench', title: 'Motorcycles and ATVs', description: 'Motorcycle, ATV and four-wheeler inquiries start with the year, make, model and what the machine needs.' },
        { icon: 'Car', title: 'Mechanical repairs', description: 'General automotive repair and machining inquiries, noted now and followed up around the workshop restoration.' },
        { icon: 'Package', title: 'Parts and tires', description: 'Replacement parts, used automotive parts and used tire inquiries, with the vehicle details that affect fit.' },
        { icon: 'MapPin', title: 'Washington Parish', description: 'Franklinton shop for customers coming from Bogalusa, Enon, Mount Hermon and nearby Washington Parish communities.' },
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
