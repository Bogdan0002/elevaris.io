/**
 * Read-only quality check: does this preview feel made for one business, like Jim's Collision does?
 *
 *   npx -y tsx scripts/check-preview.ts <slug> [slug...]
 *   npx -y tsx scripts/check-preview.ts --all      (one line per preview, weakest first)
 */

import { existsSync } from 'fs'
import { createClient } from '@supabase/supabase-js'
import { config as loadEnv } from 'dotenv'
import { profileFor } from '@/lib/previews/site/compile'
import { resolveSpecialtyPresentation } from '@/lib/previews/specialty/presentation'
import type { ModuleKey } from '@/lib/previews/specialty/types'
import type { PreviewConfig } from '@/lib/previews/types'

loadEnv({ path: '.env.local' })

/** Modules a visitor taps or drags, as opposed to ones they only read. */
const HANDS_ON: ModuleKey[] = [
  'shop-studio', 'parts-explorer', 'symptom-explorer', 'detail-studio', 'damage-studio', 'tire-studio', 'room-studio', 'damage-selector', 'drivetrain', 'engine-check', 'diesel-check', 'exhaust-check', 'tire-finder', 'tire-size', 'stance',
  'customize', 'field-check', 'atv-check', 'mobile-check', 'truck-check', 'body-map', 'inventory', 'build', 'panel-selector', 'before-after',
]
const GENERIC_HEADLINE = /\b(welcome to|professional .* services|quality service|your trusted|trusted .* (in|near)|best .* in)\b/i

interface Preview { slug: string; config: PreviewConfig }
interface Check { ok: boolean; label: string; fix: string }

function check({ slug, config }: Preview, all: Preview[]): Check[] {
  const others = all.filter((item) => item.slug !== slug)
  const profile = profileFor(config)
  const view = profile ? resolveSpecialtyPresentation(config, profile) : undefined
  const place = (text: string, item: PreviewConfig) =>
    [item.business.name, item.business.city, item.business.state].filter(Boolean).reduce((rest, part) => rest.split(part!).join(''), text).toLowerCase().trim()
  const headline = config.hero?.headline || ''
  const logo = config.branding?.logoUrl || ''
  const sameTemplate = others.filter((item) => item.config.templateId === config.templateId).length
  const sameHeadline = others.filter((item) => headline && place(item.config.hero?.headline || '', item.config) === place(headline, config)).length
  const descriptions = config.services.map((service) => (typeof service === 'string' ? service : service.description || service.name).trim()).filter(Boolean)
  const madeUp = (config.sampleReviews || []).filter((review) => review.kind !== 'genuine' && review.source !== 'google').length
  const phoneDigits = (config.business.phone || '').replace(/\D/g, '')

  return [
    { ok: Boolean(config.site) || sameTemplate === 0, label: 'Has its own profile', fix: `${sameTemplate} other previews use ${config.templateId}. Give this business its own profile.` },
    { ok: Boolean(config.site?.look.wordmark) || (Boolean(logo) && (!logo.startsWith('/') || existsSync(`public${logo}`))), label: 'Shows a logo', fix: logo ? `Logo file is missing: public${logo}` : 'Find the logo online and save it in public/brands/. If there is none, say so in the handoff.' },
    { ok: Boolean(view?.modules.some((module) => HANDS_ON.includes(module))), label: 'Has something to tap or drag', fix: 'Add one hands-on tool that matches how this customer describes the problem.' },
    { ok: Boolean(view && (view.gallery.isExample || view.gallery.items.length >= 3) && view.modules.includes('gallery')), label: 'Shows the kind of work they do', fix: 'Add a gallery with photos of this exact trade.' },
    { ok: Boolean(headline) && !GENERIC_HEADLINE.test(headline) && sameHeadline === 0, label: 'Headline belongs to this business', fix: sameHeadline ? `${sameHeadline} other previews use the same headline.` : `Headline is generic or missing: "${headline}"` },
    { ok: config.services.length >= 3 && config.services.length <= 10 && new Set(descriptions).size === descriptions.length, label: '3 to 10 services, each with its own text', fix: `${config.services.length} services, ${new Set(descriptions).size} different descriptions.` },
    { ok: phoneDigits.length >= 10, label: 'Call button works', fix: 'Add the business phone number.' },
    { ok: Boolean(config.placeId || config.googleBusinessProfile?.placeId), label: 'Linked to their Google profile', fix: 'Add the Google Place ID so the map and review links are theirs.' },
    { ok: !config.sampleReviews?.length, label: 'No sample reviews', fix: `${config.sampleReviews?.length} sample reviews are stored. Keep only reviews you can find on their real profile.` },
  ]
}

async function main() {
  const args = process.argv.slice(2)
  if (!args.length) throw new Error('Pass a preview slug, or --all')
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data, error } = await db.from('client_previews').select('slug,config').limit(1000)
  if (error) throw new Error(error.message)
  const all = data as Preview[]

  if (args[0] === '--all') {
    const rows = all.map((item) => ({ slug: item.slug, checks: check(item, all) }))
      .map(({ slug, checks }) => ({ slug, total: checks.length, missing: checks.filter((item) => !item.ok).map((item) => item.label) }))
      .sort((a, b) => b.missing.length - a.missing.length)
    for (const row of rows) console.log(`${row.total - row.missing.length}/${row.total}  ${row.slug}${row.missing.length ? `  missing: ${row.missing.join('; ')}` : ''}`)
    return
  }

  for (const slug of args) {
    const preview = all.find((item) => item.slug === slug)
    if (!preview) throw new Error(`No preview with slug ${slug}`)
    const checks = check(preview, all)
    console.log(`\n${slug}: ${checks.filter((item) => item.ok).length}/${checks.length}`)
    for (const item of checks) console.log(item.ok ? `  ok    ${item.label}` : `  FIX   ${item.label}. ${item.fix}`)
    if (checks.some((item) => !item.ok)) process.exitCode = 1
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
