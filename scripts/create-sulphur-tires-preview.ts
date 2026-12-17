/**
 * Creates (or refreshes) the Sulphur Tires and Wheels preview on the tire-wheel-v1 template.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-sulphur-tires-preview.ts
 */

import { randomUUID } from 'crypto'
import { config as loadEnv } from 'dotenv'
import { applyPreviewDefaults } from '@/lib/previews/helpers'
import { createPreview, getPreviewBySlug, updatePreview } from '@/lib/previews/repo'
import { recordPreviewEvent } from '@/lib/previews/events'
import { slugify } from '@/lib/utils/slugify'
import type { PreviewConfig } from '@/lib/previews/types'

loadEnv({ path: '.env.local' })

const business = {
  name: 'Sulphur Tires and Wheels',
  city: 'Sulphur',
  state: 'LA',
  phone: '+1 (337) 313-3562',
  address: '136 S Cities Service Hwy, Sulphur, LA 70663',
}
const placeId = 'ChIJyVPgQQCPO4YROjOKuQk1wWI'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'tire-wheel-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Tire shop',
      additionalCategories: ['Wheel store', 'Tire repair shop'],
    },
    offer: { shortText: 'Same-day installation options available' },
    branding: { primaryColor: '#E3262F', accentColor: '#D4D4D8' },
    hero: {
      headline: 'New & Used Tires. Custom Wheels.',
      subheadline: 'Affordable used tires, premium new tires, custom wheels and fast tire service in Sulphur, LA. Same-day installation options available.',
    },
    services: [
      { name: 'New Tires', description: 'New tires for cars, pickups and SUVs in multiple sizes, from everyday value to premium options.' },
      { name: 'Used Tires', description: 'Affordable used tires in popular sizes when you need a safe set without the new-tire price.' },
      { name: 'Aftermarket Wheels & Rims', description: 'Modern rim designs in multiple sizes and finishes for trucks, SUVs and cars.' },
      { name: 'Custom Wheel Upgrades', description: 'Change the look of your truck or car with a custom wheel setup, fitted and installed in the shop.' },
      { name: 'Tire Mounting & Balancing', description: 'Tires mounted, installed and balanced, with same-day installation options.' },
      { name: 'Flat Tire Repair & Patching', description: 'Nails, screws and punctures patched when the tire can be safely repaired.' },
      { name: 'Tire Rotation', description: 'Rotations that even out tread wear and help your tires last longer.' },
      { name: 'Brake Service', description: 'Brakes checked and repaired while your wheels are already off.' },
    ],
    areasServed: ['Sulphur', 'Lake Charles', 'Westlake', 'Carlyss', 'Moss Bluff', 'Vinton'],
    hours: 'Monday–Saturday 8 AM–7 PM, Sunday 9 AM–6 PM',
    about: {
      story: [
        'Sulphur Tires and Wheels is a tire dealer, wheel retailer and tire service shop on S Cities Service Hwy in Sulphur. We sell new and used tires, aftermarket wheels and rims, and handle mounting, balancing, rotation and flat repairs right in the shop.',
        'Got a flat on the way to work, or ready to put new wheels on your truck? Call or send a quote request with your vehicle and tire size. We serve drivers across Sulphur, Lake Charles, Westlake, Carlyss, Moss Bluff, Vinton and Southwest Louisiana.',
      ].join('\n\n'),
    },
    content: { footerTagline: 'Roll out on the right set.' },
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
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
