/**
 * Creates (or refreshes) Fussell Large Ag on ag-equipment-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-fussell-ag-preview.ts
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

const resolved = specialtyProfileFor('ag-equipment-v1')
if (!resolved) throw new Error('ag-equipment-v1 profile missing')
const profile = resolved

const business = {
  name: 'Fussell Large Ag LLC',
  city: 'Newellton',
  state: 'LA',
  phone: '+1 318-535-5390',
  email: 'fusselllargeag@icloud.com',
  address: '812 Verona St, Newellton, LA 71357',
}
const placeId = 'ChIJV0oEyT41L4YR_1i-cQJK084'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'ag-equipment-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Mechanic',
    },
    offer: { shortText: 'Send the manufacturer, model and mechanical issue' },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'Keep the machines in the field.',
      subheadline: 'Tractor, farm machinery, diesel and hydraulic repair inquiries for operators around Newellton and Tensas Parish.',
    },
    services: [
      { name: 'Agricultural Equipment Repair', description: 'Repair inquiries for tractors, implements and the farm machines around them.' },
      { name: 'Tractor Diagnostics and Repair', description: 'Tractor diagnostics and repair inquiries, starting with the manufacturer, model and symptom.' },
      { name: 'Farm Machinery Maintenance', description: 'Farm machinery maintenance inquiries planned around planting, harvest and machine hours.' },
      { name: 'Heavy Equipment Mechanical Repairs', description: 'Heavy equipment mechanical repair inquiries for machines that have to stay working.' },
      { name: 'Diesel Engine Diagnostics', description: 'Diesel diagnostic inquiries for hard starts, lost power, smoke and overheating.' },
      { name: 'Hydraulic System Troubleshooting', description: 'Hydraulic troubleshooting inquiries for leaks, weak lift and implements that will not respond.' },
      { name: 'Preventive Equipment Maintenance', description: 'Preventive maintenance inquiries before planting, harvest or the next stretch of hours.' },
      { name: 'Farm Equipment Breakdown Assistance', description: 'Breakdown inquiries: tell the shop where the machine is and what it is doing.' },
    ],
    areasServed: ['Newellton', 'St Joseph', 'Waterproof', 'Tallulah', 'Tensas Parish', 'Northeast Louisiana'],
    about: {
      story: [
        'Fussell Large Ag LLC is a mechanic and agricultural business in Newellton, Louisiana. The company is also associated with a registered motor carrier operation for agricultural commodities.',
        'Farm operators, agricultural contractors and equipment owners can call or send a repair inquiry with the manufacturer, model and mechanical issue. Serving Newellton, St. Joseph, Waterproof, Tallulah, Tensas Parish and surrounding agricultural communities in northeastern Louisiana.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Keep the machines in the field.',
      whyUsReasons: [
        { icon: 'Tractor', title: 'Built for farm machines', description: 'The request starts with the machine, the manufacturer and the model.' },
        { icon: 'Timer', title: 'Downtime is the cost', description: 'Planting and harvest leave little room for a tractor or combine sitting still.' },
        { icon: 'Droplets', title: 'Diesel and hydraulics', description: 'Hard starts, lost power, leaks and weak lift are described before the work is quoted.' },
        { icon: 'MapPin', title: 'Local to Tensas Parish', description: 'Newellton shop serving St. Joseph, Waterproof, Tallulah and nearby farm communities.' },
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
