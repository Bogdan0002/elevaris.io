export interface ScriptContext {
  business_name?: string | null
  owner_name?: string | null
  city?: string | null
  state?: string | null
  industry?: string | null
  review_count?: number | null
  rating?: number | null
  estimated_visits?: number | null
  website?: string | null
  monthly_price?: string | null
}

const PLACEHOLDER = /\{\{\s*([a-z_]+)\s*\}\}/g

export function renderScript(body: string, context: ScriptContext): { text: string; missing: string[] } {
  const missing: string[] = []
  const text = body.replace(PLACEHOLDER, (_, key: string) => {
    const value = context[key as keyof ScriptContext]
    if (value == null || value === '') {
      missing.push(key)
      return ''
    }
    return String(value)
  }).replace(/\s{2,}/g, ' ').trim()
  return { text, missing }
}

export function scriptAvailable(requiresTraffic: boolean, estimatedVisits: number | null | undefined): boolean {
  return !requiresTraffic || (estimatedVisits != null && estimatedVisits > 0)
}
