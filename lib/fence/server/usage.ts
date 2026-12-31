import type { FENCE_DETAILS } from '../events'
import type { Office } from '../settings'
import { db } from './db'
import { published } from './store'

export type Provider = (typeof FENCE_DETAILS)['provider'][number]

const limitOf = (limits: Office['limits'], provider: Provider) => (provider === 'google-3d' ? limits.views3d : provider.startsWith('google') ? limits.mapLoads : limits.lotLookups)
/** Only while the database is away. Each server process then counts for itself, which is still a limit. */
const memory = new Map<string, number>()

/**
 * Asks for one more use of a paid or shared source today. False means the company's limit is reached, or it switched the
 * source off with a 0. Call it on the server right before the lookup.
 */
export async function takeUse(slug: string, provider: Provider): Promise<boolean> {
  const site = await published(slug)
  if (site.state !== 'open') return false
  const most = limitOf(site.settings.office.limits, provider)
  if (most <= 0) return false
  if (site.company) {
    const { data, error } = await db.rpc('fence_use', { p_configurator: site.company.id, p_provider: provider, p_amount: 1, p_limit: most })
    if (!error) return data === true
  }
  const key = `${slug}:${provider}:${new Date().toISOString().slice(0, 10)}`
  const used = (memory.get(key) ?? 0) + 1
  if (used > most) return false
  if (memory.size > 500) memory.clear()
  memory.set(key, used)
  return true
}

/** Whether a page may still offer the map today. It takes nothing: the browser reports a map once it really opened. */
export async function hasRoom(companyId: string | null, limits: Office['limits'], provider: Provider): Promise<boolean> {
  const most = limitOf(limits, provider)
  if (most <= 0) return false
  if (!companyId) return true
  const { data, error } = await db.from('fence_usage').select('used').eq('configurator_id', companyId).eq('provider', provider).eq('day', new Date().toISOString().slice(0, 10)).maybeSingle()
  return Boolean(error) || (data?.used ?? 0) < most
}

/** Lookups on our server count themselves with `takeUse`. The browser only reports what it loads directly from Google. */
export async function countProvider(companyId: string, provider: Provider): Promise<void> {
  if (!provider.startsWith('google')) return
  const { error } = await db.rpc('fence_use', { p_configurator: companyId, p_provider: provider, p_amount: 1, p_limit: 1_000_000 })
  if (error) console.error('[fence] use not counted', error.code ?? 'no code')
}

export interface UsageRow { provider: string; day: string; used: number; refused: number }
export async function usageSince(companyIds: string[], from: string, to: string): Promise<(UsageRow & { configurator_id: string })[]> {
  const { data, error } = await db.from('fence_usage').select('configurator_id, provider, day, used, refused').in('configurator_id', companyIds).gte('day', from).lte('day', to)
  return error ? [] : (data ?? [])
}

/**
 * List prices per 1,000 from developers.google.com/maps/billing-and-pricing/pricing, read on December 31, 2026. The first
 * 10,000 a month are free for the whole Google account, which this estimate ignores on purpose: it is the upper end.
 */
export const LIST_PRICE_PER_1000: Partial<Record<Provider, number>> = { 'google-map': 7, 'google-search': 10, 'google-3d': 7 }
