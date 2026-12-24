/**
 * Creates (or refreshes) JR Tires & Mobile Truck And Trailer Repair on jr-tires-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-jr-tires-preview.ts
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

const resolved = specialtyProfileFor('jr-tires-v1')
if (!resolved) throw new Error('jr-tires-v1 profile missing')
const profile = resolved

const business = {
  name: 'JR Tires & Mobile Truck And Trailer Repair',
  city: 'Childress',
  state: 'TX',
  phone: '+1 806-402-0938',
  email: 'jrh600@yahoo.com',
  address: '601 Ave F NE, Childress, TX 79201',
}
const placeId = 'ChIJTZ8C4snBqocRBdDiT560vYA'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'jr-tires-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Truck repair shop',
    },
    offer: {
      shortText: 'Call with the vehicle type, location and a description of the problem',
      badge: '24/7 roadside help',
    },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'Broke down near Childress? Call now.',
      subheadline: '24/7 mobile truck repair, roadside tire repair, diesel mechanics and trailer repair around Childress, Texas.',
    },
    services: [
      { name: '24/7 Emergency Roadside Assistance', description: '24/7 emergency roadside assistance inquiries. Call with the vehicle type, location and what happened.' },
      { name: 'Mobile Truck and Semi-Truck Repair', description: 'Mobile truck and semi-truck repair inquiries. Send the vehicle type, location and a description of the problem.' },
      { name: 'Mobile Trailer Repair', description: 'Mobile trailer repair inquiries. Note the trailer type if you know it, the location and the problem.' },
      { name: 'Diesel Engine Diagnostics and Mechanical Repairs', description: 'Diesel engine diagnostic and mechanical repair inquiries. Describe the symptoms, warning lights or codes.' },
      { name: 'Roadside Tire Changes and Blowout Assistance', description: 'Roadside tire change and blowout assistance inquiries. Send the vehicle type, tire position if you know it, and the location.' },
      { name: 'Used Tires and Replacement Tire Services', description: 'Used tire and replacement tire inquiries. Include the vehicle type and the tire size if you know it.' },
      { name: 'Truck and Trailer Brake Repair', description: 'Truck and trailer brake repair inquiries. Note air leaks, a warning, or brakes that will not release.' },
      { name: 'Transmission Services', description: 'Transmission service inquiries for trucks and commercial vehicles. Describe slipping, hard shifts or a vehicle that will not move.' },
      { name: 'Battery, Jump Start, Fuel Delivery and Lockout Assistance', description: 'Battery, jump-start, emergency fuel delivery and lockout inquiries. Call with the location and the vehicle type.' },
      { name: 'Maintenance, Exhaust, AC and On-Site Mechanical Assistance', description: 'Routine maintenance, exhaust, heating, cooling and on-site mechanical inquiries. Describe the vehicle and the work you need.' },
    ],
    areasServed: ['Childress', 'Memphis', 'Clarendon', 'Wellington', 'Quanah', 'Paducah', 'Shamrock'],
    hours: 'Monday–Sunday Open 24 hours',
    sampleReviews: [],
    about: {
      story: [
        'JR Tires & Mobile Truck And Trailer Repair is a 24/7 mobile truck, trailer and roadside repair business at 601 Ave F NE in Childress, Texas. Established in 2010, the business advertises over 35 years of truck mechanic experience and takes inquiries for emergency roadside assistance, mobile truck and trailer repair, diesel diagnostics, roadside tires, brakes, batteries, fuel delivery and lockouts.',
        'Commercial drivers, owner-operators, fleets, RV owners, travelers and jobsites can call or send the vehicle type, breakdown location and a description of the problem. Nearby communities listed here are places drivers ask about; confirm with the business before waiting on a location.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: '24/7 mobile truck, trailer and roadside repair in Childress, Texas.',
      whyUsReasons: [
        { icon: 'Siren', title: 'Call for roadside help', description: 'Stranded drivers can call with the vehicle type, location and what happened.' },
        { icon: 'Truck', title: 'Mobile truck and trailer repair', description: 'Ask about repair at the roadside, the yard or a jobsite.' },
        { icon: 'CircleDot', title: 'Tires and blowouts', description: 'Roadside tire changes, blowout assistance and replacement tire inquiries.' },
        { icon: 'MapPin', title: 'Childress area', description: 'Childress base for drivers asking about Memphis, Clarendon, Wellington, Quanah, Paducah, Shamrock and nearby communities.' },
      ],
    },
    features: { mobileService: true, insuranceHelp: false, showReviews: true, enableChat: true },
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
