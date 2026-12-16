import { supabaseServer } from '@/lib/db/supabaseServer'
import { previewConfigSchema } from './schema'
import type { PreviewConfig, ClientPreviewRow } from './types'

/**
 * Create a new preview configuration
 */
export async function createPreview(
  config: PreviewConfig
): Promise<ClientPreviewRow> {
  // Validate config
  const validated = previewConfigSchema.parse(config)

  const { data, error } = await supabaseServer
    .from('client_previews')
    .insert({
      slug: validated.slug,
      niche: validated.niche,
      status: 'preview',
      config: validated,
    })
    .select()
    .single()

  if (error) {
    throw new Error(`Failed to create preview: ${error.message}`)
  }

  return data as ClientPreviewRow
}

/**
 * Get preview by slug
 */
export async function getPreviewBySlug(slug: string): Promise<ClientPreviewRow | null> {
  const { data, error } = await supabaseServer
    .from('client_previews')
    .select('*')
    .eq('slug', slug)
    .single()

  if (error) {
    if (error.code === 'PGRST116') {
      // No rows returned
      return null
    }
    throw new Error(`Failed to fetch preview: ${error.message}`)
  }

  return data as ClientPreviewRow
}

export interface PreviewSummary {
  slug: string
  name: string
  city: string
}

/**
 * Public-safe summary of the preview a sales-page visitor came from (via ?ref=attributionId)
 */
export async function getPreviewSummaryByAttribution(ref: string): Promise<PreviewSummary | null> {
  if (!/^[\w-]{8,80}$/.test(ref)) return null
  const { data, error } = await supabaseServer
    .from('client_previews')
    .select('slug, config')
    .eq('config->>attributionId', ref)
    .limit(1)
    .maybeSingle()

  if (error || !data) return null
  const business = (data.config as { business?: { name?: string; city?: string } } | null)?.business
  if (!business?.name) return null
  return { slug: data.slug as string, name: business.name, city: business.city || '' }
}

/**
 * Update preview configuration
 */
export async function updatePreview(
  slug: string,
  partialConfig: Partial<PreviewConfig>,
  options: { allowTemplateChange?: boolean } = {}
): Promise<ClientPreviewRow> {
  // Get existing config
  const existing = await getPreviewBySlug(slug)
  if (!existing) {
    throw new Error(`Preview with slug "${slug}" not found`)
  }

  // Slug never changes; niche/template only when the operator explicitly regenerates the preview
  // (used to correct a wrong template without changing the link already sent to the prospect).
  const mergedConfig = {
    ...existing.config,
    ...partialConfig,
    slug: existing.config.slug,
    niche: options.allowTemplateChange && partialConfig.niche ? partialConfig.niche : existing.config.niche,
    templateId: options.allowTemplateChange && partialConfig.templateId ? partialConfig.templateId : existing.config.templateId,
  }

  // Validate merged config
  const validated = previewConfigSchema.parse(mergedConfig)

  const { data, error } = await supabaseServer
    .from('client_previews')
    .update({
      config: validated,
      niche: validated.niche,
      updated_at: new Date().toISOString(),
    })
    .eq('slug', slug)
    .select()
    .single()

  if (error) {
    throw new Error(`Failed to update preview: ${error.message}`)
  }

  return data as ClientPreviewRow
}

/**
 * List previews with optional search.
 * Default order is newest → oldest so recent previews sit at the top.
 */
export async function listPreviews(options?: {
  search?: string
  limit?: number
  order?: 'asc' | 'desc'
}): Promise<ClientPreviewRow[]> {
  const ascending = options?.order === 'asc'
  let query = supabaseServer
    .from('client_previews')
    .select('*')
    .order('created_at', { ascending })

  if (options?.search) {
    const searchTerm = `%${options.search.toLowerCase()}%`
    // Search in slug and JSONB fields
    // Note: Supabase JSONB search syntax
    query = query.or(
      `slug.ilike.${searchTerm},config->>business->>name.ilike.${searchTerm},config->>business->>city.ilike.${searchTerm}`
    )
  }

  // Cap only when asked; otherwise return the full history (PostgREST-friendly ceiling).
  query = query.limit(options?.limit && options.limit > 0 ? options.limit : 5000)

  const { data, error } = await query

  if (error) {
    throw new Error(`Failed to list previews: ${error.message}`)
  }

  return (data || []) as ClientPreviewRow[]
}

/**
 * Delete a preview by slug
 */
export async function deletePreview(slug: string): Promise<boolean> {
  const { error } = await supabaseServer
    .from('client_previews')
    .delete()
    .eq('slug', slug)

  if (error) {
    throw new Error(`Failed to delete preview: ${error.message}`)
  }

  return true
}

/**
 * Delete a preview by ID
 */
export async function deletePreviewById(id: string): Promise<boolean> {
  const { error } = await supabaseServer
    .from('client_previews')
    .delete()
    .eq('id', id)

  if (error) {
    throw new Error(`Failed to delete preview: ${error.message}`)
  }

  return true
}


