import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPreviewBySlug } from '@/lib/previews/repo'
import { applyPreviewDefaults, validateConfigSafe } from '@/lib/previews/helpers'
import { isLegacyConfig, migrateToPreviewConfig, type PreviewConfig } from '@/lib/previews/types'
import { specialtyProfileFor } from '@/lib/previews/specialty'
import { findArea } from '@/lib/previews/specialty/presentation'
import { findStraightshootersArea, TEMPLATE_ID } from '@/components/templates/straightshooters/v1/content'
import { renderTemplate } from '@/lib/templates/render'

export const dynamic = 'force-dynamic'
export const revalidate = 0

interface AreaPageProps {
  params: Promise<{ slug: string; area: string }>
  searchParams: Promise<{ embed?: string }>
}

async function loadAreaPage(slug: string, areaSlug: string): Promise<{ config: PreviewConfig; areaLabel: string; service: string } | null> {
  const row = await getPreviewBySlug(slug).catch(() => null)
  if (!row) return null
  const config = applyPreviewDefaults(isLegacyConfig(row.config) ? migrateToPreviewConfig(row.config) : row.config)
  try {
    validateConfigSafe(config)
  } catch {
    return null
  }
  const profile = specialtyProfileFor(config.templateId)
  if (profile) {
    const area = findArea(config, areaSlug)
    if (!area) return null
    return { config, areaLabel: area.label, service: profile.areaService }
  }
  if (config.templateId === TEMPLATE_ID) {
    const area = findStraightshootersArea(config.areasServed || [], config.business.state, areaSlug)
    if (!area) return null
    return { config, areaLabel: area.label, service: 'Mobile mechanic service' }
  }
  return null
}

export async function generateMetadata({ params }: AreaPageProps): Promise<Metadata> {
  const { slug, area } = await params
  const page = await loadAreaPage(slug, area)
  if (!page) return {}
  return {
    title: `${page.service} in ${page.areaLabel} | ${page.config.business.name}`,
    description: `${page.service} for drivers in ${page.areaLabel} from ${page.config.business.name} in ${page.config.business.city}, ${page.config.business.state}.`,
  }
}

export default async function PreviewAreaPage({ params, searchParams }: AreaPageProps) {
  const { slug, area } = await params
  const embedded = (await searchParams).embed === '1'
  const page = await loadAreaPage(slug, area)
  if (!page) notFound()
  return renderTemplate(page.config.templateId, page.config, { embedded, area })
}
