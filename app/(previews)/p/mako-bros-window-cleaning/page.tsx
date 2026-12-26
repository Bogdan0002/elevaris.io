import type { Metadata } from 'next'
import { getPreviewBySlug } from '@/lib/previews/repo'
import { applyPreviewDefaults, validateConfigSafe } from '@/lib/previews/helpers'
import { previewSafeCopy } from '@/lib/previews/cleaning-presentation'
import { isLegacyConfig, migrateToPreviewConfig } from '@/lib/previews/types'
import { MAKO_BROS_PREVIEW } from '@/lib/previews/mako-bros'
import { renderTemplate } from '@/lib/templates/render'

export const dynamic = 'force-dynamic'
export const revalidate = 0

async function loadMakoConfig() {
  const row = await getPreviewBySlug(MAKO_BROS_PREVIEW.slug).catch(() => null)
  if (!row) return MAKO_BROS_PREVIEW
  const normalized = isLegacyConfig(row.config) ? migrateToPreviewConfig(row.config) : row.config
  const config = applyPreviewDefaults(normalized)
  validateConfigSafe(config)
  return config
}

export async function generateMetadata(): Promise<Metadata> {
  const config = await loadMakoConfig()
  return {
    title: `${config.business.name} — Concept preview`,
    description: previewSafeCopy(config.hero?.subheadline || `${config.business.name} website preview by Elevaris.`, `${config.business.name} concept preview by Elevaris.`, config.mode),
  }
}

export default async function MakoBrosPreviewPage({ searchParams }: { searchParams: Promise<{ embed?: string }> }) {
  const config = await loadMakoConfig()
  const embedded = (await searchParams).embed === '1'
  return renderTemplate(config.templateId, config, { embedded })
}
