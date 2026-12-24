/**
 * Creates (or refreshes) Jim's Collision on jims-collision-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-jims-collision-preview.ts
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

const resolved = specialtyProfileFor('jims-collision-v1')
if (!resolved) throw new Error('jims-collision-v1 profile missing')
const profile = resolved

const business = {
  name: "Jim's Collision",
  city: 'Salem',
  state: 'MA',
  phone: '+1 978-741-4636',
  address: '22 Hersey St, Salem, MA 01970',
}
const placeId = 'ChIJ9095fY8U44kRKxidVOpu9Es'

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
    templateId: 'jims-collision-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Auto body shop',
    },
    offer: {
      shortText: 'Request a collision estimate with the vehicle details and photographs of the damage',
      badge: 'Collision estimates',
    },
    branding: {
      primaryColor: profile.theme.brand,
      accentColor: profile.theme.accent,
      logoUrl: '/brands/jims-collision-wordmark.png',
      logoAlt: "Jim's Collision",
    },
    hero: {
      headline: 'Restoring Your Vehicle. Restoring Your Confidence.',
      subheadline: 'Professional Collision & Auto Body Repair in Salem, Massachusetts.',
    },
    services: [
      { name: 'Automotive Collision Repair', description: 'Automotive collision repair inquiries after an accident. Select the damaged areas and add photographs.' },
      { name: 'Accident-Related Body Damage', description: 'Accident-related body damage inquiries for panels, fit and exterior damage. Photographs help the estimate.' },
      { name: 'Dent and Body Panel Repairs', description: 'Dent and body panel repair inquiries. A close photo from an angle shows the depth and the paint.' },
      { name: 'Bumper Repair and Replacement', description: 'Bumper repair and replacement inquiries. Send a photo of the crack, scrape or pushed-in cover.' },
      { name: 'Automotive Painting and Refinishing', description: 'Automotive painting and refinishing inquiries. Note the panels and the current finish.' },
      { name: 'Paint Matching and Scratch Repairs', description: 'Paint matching and scratch repair inquiries. Note the panels and send a close photo of the finish.' },
      { name: 'Vehicle Damage Assessment', description: 'Vehicle damage assessment inquiries. Send photographs of the vehicle and describe what happened.' },
      { name: 'Insurance-Related Repair Inquiries', description: 'Insurance-related repair inquiries. Ask the shop what information to bring. Network status is confirmed with the shop and the insurer.' },
    ],
    areasServed: ['Salem', 'Peabody', 'Beverly', 'Danvers', 'Marblehead', 'Lynn', 'Swampscott'],
    sampleReviews: [],
    about: {
      story: [
        "Jim's Collision is an independent automotive collision and auto body repair business at 22 Hersey St in Salem, Massachusetts. The shop is a local destination for collision damage, bodywork and vehicle refinishing inquiries from vehicle owners in Salem and surrounding North Shore communities.",
        'Call the shop, request a collision estimate, or send the vehicle year, make and model, a description of the damage and photographs. Collision repair, accident-related body damage, dent and body panel repairs, bumper repair and replacement, painting and refinishing, paint matching and scratch repairs, vehicle damage assessment and insurance-related repair inquiries are categories to confirm with the shop. Customers coming from Peabody, Beverly, Danvers, Marblehead, Lynn, Swampscott and other nearby towns can call to confirm service for their town.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Restoring Your Vehicle. Restoring Your Confidence.',
      whyUsReasons: [
        { icon: 'Car', title: 'Collision estimates', description: 'Enter the year, make, model and a description of the damage, then add photographs if you have them.' },
        { icon: 'PhoneCall', title: 'Call the shop', description: "Reach Jim's Collision at (978) 741-4636." },
        { icon: 'Brush', title: 'Bodywork and refinishing', description: 'Collision, body, dent, bumper, paint and scratch inquiries, with photographs of the damage.' },
        { icon: 'MapPin', title: 'Salem location', description: 'The shop is at 22 Hersey St in Salem, with directions on this page. Nearby towns can call to confirm service.' },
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
