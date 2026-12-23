/**
 * Creates (or refreshes) 2L Motorsports on 2l-motorsports-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-2l-motorsports-preview.ts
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

const resolved = specialtyProfileFor('2l-motorsports-v1')
if (!resolved) throw new Error('2l-motorsports-v1 profile missing')
const profile = resolved

const business = {
  name: '2L Motorsports',
  city: 'Shattuck',
  state: 'OK',
  phone: '+1 (580) 851-0551',
  address: '8751 OK-15, Shattuck, OK 73858',
}
const placeId = 'ChIJW5yncCX_qIcRMZvinFixw1U'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: '2l-motorsports-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'ATV repair shop',
    },
    offer: {
      shortText: 'Send the machine details and the problem for a service request',
      badge: 'Service requests',
    },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'Keep Your Machine Ready for the Next Ride.',
      subheadline: 'ATV and off-road vehicle repair in Shattuck, Oklahoma.',
    },
    services: [
      { name: 'ATV Repair and Maintenance', description: 'ATV repair and maintenance inquiries. Send the year, make, model and what the machine is doing.' },
      { name: 'UTV and Side-by-Side Repair', description: 'UTV and side-by-side repair inquiries. Include the machine details and the problem.' },
      { name: 'Engine Diagnostics and Troubleshooting', description: 'Engine diagnostic and troubleshooting inquiries. Describe the symptom and when it started.' },
      { name: 'Electrical System Repairs', description: 'Electrical system repair inquiries. Note starting, charging, lighting or wiring problems.' },
      { name: 'Suspension and Drivetrain Repairs', description: 'Suspension and drivetrain repair inquiries. Mention noise, play, leaking or a change in handling.' },
      { name: 'Preventive Maintenance', description: 'Preventive maintenance inquiries. Tell the shop the machine and the service you want to ask about.' },
      { name: 'Off-Road Performance Upgrades', description: 'Off-road performance upgrade inquiries. Describe the machine and the change you want reviewed.' },
      { name: 'Parts and Accessory Installation', description: 'Parts and accessory installation inquiries. Name the part if you know it, and the machine it is for.' },
    ],
    areasServed: ['Shattuck', 'Gage', 'Arnett', 'Woodward', 'Vici', 'Laverne', 'Fargo'],
    about: {
      story: [
        '2L Motorsports is an ATV repair and powersports business at 8751 OK-15 in Shattuck, Oklahoma. The shop takes inquiries for ATV repair and maintenance, UTV and side-by-side repair, engine diagnostics, electrical repairs, suspension and drivetrain repairs, preventive maintenance, off-road performance upgrades, and parts and accessory installation.',
        'Specific repair capabilities are confirmed when the shop reviews the machine. Call or send the vehicle type, year, make, model and a description of the problem. Serving recreational riders, ATV owners, farmers, ranchers and customers who depend on utility vehicles around Shattuck, Gage, Arnett, Woodward, Vici, Laverne, Fargo and surrounding western Oklahoma communities.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Keep your machine ready for the next ride.',
      whyUsReasons: [
        { icon: 'Wrench', title: 'ATV and UTV requests', description: 'Send the vehicle type, year, make, model and what the machine is doing.' },
        { icon: 'Search', title: 'Repair and diagnostics', description: 'Engine, electrical, suspension and drivetrain inquiries start with the symptom.' },
        { icon: 'ClipboardCheck', title: 'Maintenance and parts', description: 'Preventive maintenance, performance upgrade and parts installation inquiries.' },
        { icon: 'MapPin', title: 'Western Oklahoma', description: 'Shattuck shop for customers coming from Gage, Arnett, Woodward, Vici, Laverne, Fargo and nearby communities.' },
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
