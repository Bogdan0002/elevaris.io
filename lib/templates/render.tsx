import { notFound } from 'next/navigation'
import type { PreviewConfig } from '@/lib/previews/types'

// Dynamic imports for templates
const templateComponents: Record<string, () => Promise<{ default: React.ComponentType<{ config: PreviewConfig; embedded?: boolean }> }>> = {
  'cleaning-v1': () => import('@/components/templates/cleaning/v1/Template'),
  'cleaning-v2': () => import('@/components/templates/cleaning/v2/Template'),
  'auto-repair-v1': () => import('@/components/templates/auto/v1/Template'),
  'heavy-equipment-v1': () => import('@/components/templates/heavy/v1/Template'),
  'tire-wheel-v1': () => import('@/components/templates/tire/v1/Template'),
  // Universal template currently maps to cleaning template (dynamic content drives niche)
  'universal-v1': () => import('@/components/templates/cleaning/v1/Template'),
}

/**
 * Render a preview template based on templateId
 */
export async function renderTemplate(
  templateId: string,
  config: PreviewConfig,
  options: { embedded?: boolean } = {}
) {
  const templateLoader = templateComponents[templateId]

  if (!templateLoader) {
    console.error(`Unknown templateId: ${templateId}`)
    notFound()
  }

  try {
    const TemplateModule = await templateLoader()
    const Template = TemplateModule.default
    return <Template config={config} embedded={options.embedded} />
  } catch (error) {
    console.error(`Failed to load template ${templateId}:`, error)
    notFound()
  }
}


