import { config as loadEnv } from 'dotenv'
import { getPreviewBySlug } from '@/lib/previews/repo'

loadEnv({ path: '.env.local' })

async function main() {
  const row = await getPreviewBySlug('j-r-diesel-assumption-il')
  if (!row) throw new Error('preview missing')
  const config = row.config
  if (!('attributionId' in config)) throw new Error('preview is not an automotive config')
  console.log(JSON.stringify({
    id: row.id,
    slug: row.slug,
    niche: row.niche,
    status: row.status,
    templateId: config.templateId,
    attributionId: config.attributionId,
    business: config.business,
    placeId: config.placeId,
    googleBusinessProfile: config.googleBusinessProfile,
    hours: config.hours,
    services: config.services,
    areasServed: config.areasServed,
    about: config.about,
    hero: config.hero,
    branding: config.branding,
    offer: config.offer,
    features: config.features,
    content: config.content,
    socialProof: config.socialProof,
  }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
