import { lookProblem, mangroveLine } from '../business'
import type { Look } from '../design'
import { defaultOffice, publishProblems, readSettings, type FenceSettings } from '../settings'
import { check, db, isUuid } from './db'
import { launchProblems } from './readiness'
import { verifiedEmails } from './recipients'
import { noticeProblem } from './templates'

/** Companies whose settings also live in the code. They stay online without a database. */
const BUNDLED: Record<string, FenceSettings> = {
  [mangroveLine.slug]: { site: mangroveLine, office: { ...defaultOffice, website: `/p/${mangroveLine.slug}` } },
}
/** A made-up company can never go live, whoever asks for it. */
export const isFictional = (slug: string) => Object.prototype.hasOwnProperty.call(BUNDLED, slug)
/** A made-up company shows the address search with made-up addresses, lots and houses, until real addresses are switched on. */
export const usesExamples = (slug: string) => isFictional(slug) && process.env.FENCE_COUNTY_ADDRESS !== 'on'

export interface Company {
  id: string
  slug: string
  name: string
  mode: 'demo' | 'live'
  status: 'draft' | 'live' | 'disabled'
  draft_id: string | null
  published_id: string | null
  published_at: string | null
  created_at: string
  updated_at: string
}
export interface Version { id: string; number: number; note: string; restored_from: number | null; published_at: string | null; created_at: string }

const COMPANY = 'id, slug, name, mode, status, draft_id, published_id, published_at, created_at, updated_at'
const VERSION = 'id, number, note, restored_from, published_at, created_at'
const SLUG = /^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/

/** Settings saved before a switch existed get that switch in its off position instead of failing. */
function complete(raw: unknown): unknown {
  const { site, office } = (raw ?? {}) as { site?: Record<string, unknown>; office?: Record<string, Record<string, unknown>> }
  if (!site || !office) return raw
  const off = (keys: object) => Object.fromEntries(Object.keys(keys).map((key) => [key, false]))
  return {
    site: { ...site, features: { ...off(mangroveLine.features), ...(site.features as object) }, extras: { ...off(mangroveLine.extras), ...(site.extras as object) } },
    office: {
      ...defaultOffice, ...office,
      delivery: { ...defaultOffice.delivery, ...office.delivery }, privacy: { ...defaultOffice.privacy, ...office.privacy }, limits: { ...defaultOffice.limits, ...office.limits },
    },
  }
}

function settingsFrom(raw: unknown, company: Pick<Company, 'slug'>): FenceSettings | null {
  const read = readSettings(complete(raw))
  if (!read.ok) { console.error('[fence] saved settings can not be read', company.slug); return null }
  return read.settings
}

export type Published =
  | { state: 'open'; settings: FenceSettings; company: Company | null; versionId: string | null }
  /** Switched off in Ops, never published, or a live company while the database is away. */
  | { state: 'closed' | 'missing' | 'unavailable' }

/** What the public sees. The database gets a short time to answer, then a bundled demo carries on without it. */
export async function published(slug: string): Promise<Published> {
  if (!SLUG.test(slug)) return { state: 'missing' }
  const own = isFictional(slug) ? BUNDLED[slug] : null
  const withoutDatabase = (): Published => (own ? { state: 'open', settings: own, company: null, versionId: null } : { state: 'unavailable' })
  try {
    const { data, error } = await db.from('fence_configurators').select(`${COMPANY}, version:fence_versions!fence_configurators_published_fk(id, settings)`).eq('slug', slug).abortSignal(AbortSignal.timeout(2500)).maybeSingle()
    if (error) return withoutDatabase()
    if (!data) return own ? withoutDatabase() : { state: 'missing' }
    const { version, ...company } = data as unknown as Company & { version: { id: string; settings: unknown } | null }
    if (company.status === 'disabled') return { state: 'closed' }
    if (company.status !== 'live') return { state: 'missing' }
    const settings = version ? settingsFrom(version.settings, company) : own
    if (settings) return { state: 'open', settings, company, versionId: version && settings !== own ? version.id : null }
    return own ? { state: 'open', settings: own, company, versionId: null } : { state: 'unavailable' }
  } catch {
    return withoutDatabase()
  }
}

/** The bundled demo keeps its known address. Every other company lives under /f/. */
export const publicPath = (slug: string) => `/${isFictional(slug) ? 'p' : 'f'}/${slug}`

/** Someone may have the page open while a finish is taken off the list. The last few published versions still count. */
export async function recentlyOffered(company: Company, look: Look): Promise<boolean> {
  const { data } = await db.from('fence_versions').select('settings').eq('configurator_id', company.id).not('published_at', 'is', null).order('published_at', { ascending: false }).limit(4)
  return (data ?? []).some((version) => { const settings = settingsFrom(version.settings, company); return settings && !lookProblem(settings.site, look) })
}

/** The name on a document. It comes from what is published, or from the draft before anything is. */
export async function companyContact(id: string): Promise<{ name: string; phone?: string; email?: string }> {
  const { data, error } = await db.from('fence_configurators').select(COMPANY).eq('id', id).single()
  check(error)
  const company = data as unknown as Company
  const settings = company.published_id ? await versionSettings(company, company.published_id) : await draftOf(company)
  return { name: settings?.site.name ?? company.name, phone: settings?.site.phone, email: settings?.site.email }
}

// ---- For Ops ---------------------------------------------------------------------------------

export async function companies(): Promise<Company[]> {
  const { data, error } = await db.from('fence_configurators').select(COMPANY).order('created_at')
  check(error)
  return (data ?? []) as Company[]
}

export async function companyBySlug(slug: string): Promise<Company | null> {
  if (!SLUG.test(slug)) return null
  const { data, error } = await db.from('fence_configurators').select(COMPANY).eq('slug', slug).maybeSingle()
  check(error)
  return data as Company | null
}

export async function versionSettings(company: Company, id: string): Promise<FenceSettings | null> {
  if (!isUuid(id)) return null
  const { data, error } = await db.from('fence_versions').select('settings').eq('configurator_id', company.id).eq('id', id).maybeSingle()
  check(error)
  return data ? settingsFrom(data.settings, company) : null
}

/** What the editor opens with: the last save, or the settings from the code while nothing was saved yet. */
export async function draftOf(company: Company): Promise<FenceSettings> {
  const id = company.draft_id ?? company.published_id
  const saved = id ? await versionSettings(company, id) : null
  const settings = saved ?? (isFictional(company.slug) ? BUNDLED[company.slug] : null)
  if (!settings) throw new Error('The saved settings of this company can not be read')
  return settings
}

export async function versionsOf(company: Company): Promise<Version[]> {
  const { data, error } = await db.from('fence_versions').select(VERSION).eq('configurator_id', company.id).order('number', { ascending: false }).limit(50)
  check(error)
  return (data ?? []) as Version[]
}

/** Things the shared schema can't know: which address and which mode belong to this company, and which names are safe. */
function own(company: Pick<Company, 'slug'>, raw: unknown): FenceSettings {
  const read = readSettings(raw)
  if (!read.ok) throw new Error(read.problems[0])
  const { site, office } = read.settings
  const { crmSecretName } = office.delivery
  // Without this a typo could send the database key to a web address.
  if (crmSecretName && !crmSecretName.startsWith('FENCE_')) throw new Error('The name of the CRM setting has to start with FENCE_')
  if (office.website && !/^(\/[^/\\]|https:\/\/)/.test(office.website)) throw new Error('The website has to start with https://')
  return { site: { ...site, slug: company.slug, mode: isFictional(company.slug) ? 'demo' : site.mode }, office }
}

export async function saveDraft(company: Company, raw: unknown, note = '', restoredFrom: number | null = null): Promise<Version> {
  const { data, error } = await db.rpc('fence_save_version', { p_configurator: company.id, p_settings: own(company, raw), p_note: note.trim().slice(0, 200), p_restored_from: restoredFrom })
  check(error)
  return data as Version
}

export async function publishVersion(company: Company, versionId: string): Promise<{ problems: string[] }> {
  const settings = await versionSettings(company, versionId)
  if (!settings) throw new Error('This version does not exist')
  const problems = [...publishProblems(settings), noticeProblem(settings.site)].filter((text): text is string => Boolean(text))
  if (settings.site.mode === 'live' && company.mode !== 'live') problems.push(...launchProblems(settings, await verifiedEmails(company.id, settings.office.delivery.emails)))
  if (problems.length) return { problems }
  const { error } = await db.rpc('fence_publish', { p_configurator: company.id, p_version: versionId })
  check(error)
  return { problems: [] }
}

/** Going back makes a new version with the old content, so the history stays complete. */
export async function restoreVersion(company: Company, versionId: string): Promise<Version> {
  const { data, error } = await db.from('fence_versions').select('number, settings').eq('configurator_id', company.id).eq('id', versionId).maybeSingle()
  check(error)
  if (!data) throw new Error('This version does not exist')
  return saveDraft(company, complete(data.settings), `Back to version ${data.number}`, data.number)
}

export async function setDisabled(company: Company, disabled: boolean): Promise<void> {
  const back = company.published_id || isFictional(company.slug) ? 'live' : 'draft'
  const { error } = await db.from('fence_configurators').update({ status: disabled ? 'disabled' : back }).eq('id', company.id)
  check(error)
}

export async function createCompany(settings: FenceSettings): Promise<Company> {
  const { slug, name } = settings.site
  if (!SLUG.test(slug)) throw new Error('The address needs at least three small letters or numbers')
  const { data, error } = await db.from('fence_configurators').insert({ slug, name, mode: 'demo', status: 'draft' }).select(COMPANY).single()
  if (error?.code === '23505') throw new Error('There is already a configurator with this address')
  check(error)
  const company = data as Company
  try { return { ...company, draft_id: (await saveDraft(company, settings, 'Created')).id } } catch (problem) {
    await db.from('fence_configurators').delete().eq('id', company.id)
    throw problem
  }
}
