/**
 * Creates (or refreshes) T & D Autosports and Audio on autosports-v1.
 * Re-running keeps the same slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-tandd-autosports-preview.ts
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

const resolved = specialtyProfileFor('autosports-v1')
if (!resolved) throw new Error('autosports-v1 profile missing')
const profile = resolved

const business = {
  name: 'T & D Autosports and Audio LLC',
  city: 'Thibodaux',
  state: 'LA',
  phone: '+1 985-772-3548',
  address: '1315 Jefferson St, Thibodaux, LA 70301',
}
const placeId = 'ChIJWZ7uqAkVIYYRGTmqPcBNnIg'

async function main() {
  const slug = slugify(business.name, business.city, business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    templateId: 'autosports-v1',
    business,
    placeId,
    googleBusinessProfile: {
      placeId,
      primaryCategory: 'Automotive Repair Shop',
      additionalCategories: ['Car customization', 'Car audio shop'],
    },
    offer: { shortText: 'Tell us the vehicle and the modifications you want' },
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    hero: {
      headline: 'Look louder. Sound cleaner.',
      subheadline: 'Body kits, aero, paint and custom audio for modified cars, trucks and daily drivers around Thibodaux and the bayou parishes.',
    },
    services: [
      { name: 'Aftermarket Body Kit Installation', description: 'Aftermarket body kit installation planned around the vehicle and the look you want.' },
      { name: 'Aerodynamic Component Installation', description: 'Aerodynamic component installation for a sharper, more finished exterior.' },
      { name: 'Automotive Bodywork', description: 'Automotive bodywork that gets panels, gaps and finish ready for the street.' },
      { name: 'Automotive Paintwork', description: 'Automotive paintwork from panel refinishing to a full color change.' },
      { name: 'Vehicle Customization', description: 'Vehicle customization that pulls the look, the lighting and the cabin together.' },
      { name: 'Custom Automotive Audio Systems', description: 'Custom automotive audio systems planned around the vehicle and the sound you want.' },
      { name: 'Speaker and Subwoofer Installations', description: 'Speaker and subwoofer installations matched to the cabin and how you listen.' },
      { name: 'Amplifier and Stereo Upgrades', description: 'Amplifier, stereo and multimedia upgrades fitted cleanly into the dash and doors.' },
      { name: 'Custom Lighting Installations', description: 'Custom lighting installations discussed around the vehicle and the look you want.' },
      { name: 'Aftermarket Automotive Accessories', description: 'Aftermarket accessories discussed around the build you have in mind.' },
    ],
    areasServed: ['Thibodaux', 'Houma', 'Raceland', 'Gray', 'Schriever', 'Lafourche Parish', 'Terrebonne Parish'],
    about: {
      story: [
        'T & D Autosports and Audio LLC is an automotive customization and repair business in Thibodaux, Louisiana, focused on aftermarket modifications, vehicle styling and automotive audio. The shop installs body kits and aerodynamic components, handles bodywork and paint, and helps drivers personalize cars, trucks and daily drivers across Lafourche and Terrebonne Parish.',
        'Want a new look, a louder cabin, or both? Call or send a project request with the year, make, model and the modifications you want. Serving Thibodaux, Houma, Raceland, Gray, Schriever and surrounding communities.',
      ].join('\n\n'),
    },
    content: {
      footerTagline: 'Look louder. Sound cleaner.',
      whyUsReasons: [
        { icon: 'Sparkles', title: 'The look first', description: 'Body kits, aero and paint planned around the vehicle, not guessed from a catalog photo.' },
        { icon: 'Volume2', title: 'Audio that fits the cabin', description: 'Speakers, subs and stereo upgrades talked through before parts are ordered.' },
        { icon: 'Car', title: 'Cars, trucks and daily drivers', description: 'Modified cars and trucks come first, with daily drivers welcome for the same custom work.' },
        { icon: 'MapPin', title: 'Local to the bayou', description: 'Thibodaux shop serving Lafourche and Terrebonne Parish communities.' },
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
