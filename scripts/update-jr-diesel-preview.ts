/**
 * Repositions the existing J&R Diesel preview in place.
 * Keeps slug, preview id, attributionId, placeId, phone and analytics history.
 *
 *   npx -y tsx scripts/update-jr-diesel-preview.ts
 */

import { config as loadEnv } from 'dotenv'
import { getPreviewBySlug, updatePreview } from '@/lib/previews/repo'
import { specialtyProfileFor } from '@/lib/previews/specialty'
import type { PreviewConfig } from '@/lib/previews/types'

loadEnv({ path: '.env.local' })

const SLUG = 'j-r-diesel-assumption-il'
const resolved = specialtyProfileFor('jr-diesel-v1')
if (!resolved) throw new Error('jr-diesel-v1 profile missing')
const profile = resolved

async function main() {
  const existing = await getPreviewBySlug(SLUG)
  if (!existing) throw new Error(`Preview ${SLUG} missing`)
  const current = existing.config
  if (!('attributionId' in current) || current.attributionId !== '8c6ad839-67b6-4832-a712-b63f9d6bca9b') {
    throw new Error(`Unexpected attributionId ${'attributionId' in current ? current.attributionId : 'missing'}`)
  }

  const config = {
    templateId: 'jr-diesel-v1',
    niche: 'auto-repair',
    branding: {
      ...current.branding,
      primaryColor: profile.theme.brand,
      accentColor: profile.theme.accent,
      logoUrl: '/brands/jr-diesel-logo.png',
      logoAlt: 'J&R Diesel',
    },
    hours: 'Monday–Friday 9 AM–5 PM, Saturday Closed, Sunday Closed',
    googleBusinessProfile: {
      ...('googleBusinessProfile' in current ? current.googleBusinessProfile : {}),
      placeId: ('googleBusinessProfile' in current ? current.googleBusinessProfile?.placeId : undefined) || ('placeId' in current ? current.placeId : undefined) || 'ChIJQxsm-jSTdIgRnVWmc_HIfWk',
      primaryCategory: ('googleBusinessProfile' in current ? current.googleBusinessProfile?.primaryCategory : undefined) || 'Transmission shop',
      rating: 5,
      reviewCount: 4,
    },
    hero: {
      headline: 'Diesel repair. Performance. Built right.',
      subheadline: 'Specialized diesel diagnostics, repairs, performance upgrades and transmission builds in Assumption, Illinois.',
    },
    services: [
      { name: 'Diesel Diagnostics', description: 'Diesel diagnostics and troubleshooting inquiries, starting with the truck and what it is doing.' },
      { name: 'Diesel Repair and Performance Upgrades', description: 'Diesel repair and performance upgrade inquiries, discussed around the truck and how it is used.' },
      { name: 'General Truck Repair', description: 'General truck repair and maintenance for diesel pickups and work trucks.' },
      { name: 'Transmission Rebuilding', description: 'Transmission rebuilding for diesel trucks.' },
      { name: 'Custom Performance Transmission Builds', description: 'Custom performance transmission builds for diesel trucks.' },
      { name: 'Heavy-Duty Transmission Upgrades', description: 'Heavy-duty transmission upgrades for diesel trucks used for work and towing.' },
      { name: 'Drivetrain Repairs', description: 'Drivetrain repair inquiries for diesel trucks.' },
    ],
    about: {
      story: [
        'J&R Diesel specializes in diesel diagnostics and repairs for diesel trucks in Assumption, Illinois, along with transmission rebuilding and performance upgrades.',
        'Send the year, make, model, engine and what the truck is doing. Serving Assumption, Pana, Moweaqua, Taylorville, Shelbyville, Decatur, Macon and nearby towns.',
      ].join('\n\n'),
    },
    offer: { shortText: 'Send the year, make, model and engine for a quote' },
    content: {
      footerTagline: 'Diesel repair. Performance. Built right.',
    },
    features: {
      ...current.features,
      mobileService: false,
      insuranceHelp: false,
      showReviews: true,
      showMap: true,
      enableChat: false,
    },
  } satisfies Partial<PreviewConfig>

  const row = await updatePreview(SLUG, config, { allowTemplateChange: true })
  if (row.id !== existing.id) throw new Error('Preview id changed')
  if (row.slug !== SLUG) throw new Error('Slug changed')
  if (!('attributionId' in row.config) || row.config.attributionId !== current.attributionId) throw new Error('attributionId changed')
  const rowPlaceId = ('placeId' in row.config ? row.config.placeId : undefined) || ('googleBusinessProfile' in row.config ? row.config.googleBusinessProfile?.placeId : undefined)
  const currentPlaceId = ('placeId' in current ? current.placeId : undefined) || ('googleBusinessProfile' in current ? current.googleBusinessProfile?.placeId : undefined)
  if (rowPlaceId !== currentPlaceId) {
    throw new Error('Place ID changed')
  }

  console.log(`Updated https://elevaris.app/p/${row.slug}`)
  console.log(`Local: http://localhost:3123/p/${row.slug}`)
  console.log(JSON.stringify({
    id: row.id,
    slug: row.slug,
    templateId: row.config.templateId,
    attributionId: 'attributionId' in row.config ? row.config.attributionId : undefined,
    placeId: rowPlaceId,
    phone: row.config.business.phone,
    logoUrl: row.config.branding.logoUrl,
    primaryColor: row.config.branding.primaryColor,
    headline: row.config.hero?.headline,
    hours: row.config.hours,
    rating: 'googleBusinessProfile' in row.config ? row.config.googleBusinessProfile?.rating : undefined,
    reviewCount: 'googleBusinessProfile' in row.config ? row.config.googleBusinessProfile?.reviewCount : undefined,
  }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
