import { notFound } from 'next/navigation'
import type { PreviewConfig } from '@/lib/previews/types'
import { SPECIALTY_PROFILES } from '@/lib/previews/specialty'
import { TRADE_KEYS, tradeTemplateId } from '@/lib/previews/site/trades'

type TemplateProps = { config: PreviewConfig; embedded?: boolean; area?: string }

const specialty = () => import('@/components/templates/specialty/v1/Template')

// Dynamic imports for templates
const templateComponents: Record<string, () => Promise<{ default: React.ComponentType<TemplateProps> }>> = {
  'cleaning-v1': () => import('@/components/templates/cleaning/v1/Template'),
  'cleaning-v2': () => import('@/components/templates/cleaning/v2/Template'),
  'heavy-equipment-v1': () => import('@/components/templates/heavy/v1/Template'),
  'tire-wheel-v1': () => import('@/components/templates/tire/v1/Template'),
  // Specialty niches share one engine; the profile is picked from config.templateId.
  ...Object.fromEntries(SPECIALTY_PROFILES.map((profile) => [profile.templateId, specialty])),
  // Sites described as data use the same engine; the design comes from config.site.
  ...Object.fromEntries(TRADE_KEYS.map((trade) => [tradeTemplateId(trade), specialty])),
  // Universal template currently maps to cleaning template (dynamic content drives niche)
  'universal-v1': () => import('@/components/templates/cleaning/v1/Template'),
}

/**
 * Render a preview template based on templateId
 */
export async function renderTemplate(
  templateId: string,
  config: PreviewConfig,
  options: { embedded?: boolean; area?: string } = {}
) {
  const templateLoader = templateComponents[templateId]

  if (!templateLoader) {
    console.error(`Unknown templateId: ${templateId}`)
    notFound()
  }

  try {
    const TemplateModule = await templateLoader()
    const Template = TemplateModule.default
    return <Template config={config} embedded={options.embedded} area={options.area} />
  } catch (error) {
    console.error(`Failed to load template ${templateId}:`, error)
    notFound()
  }
}
