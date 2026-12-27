import { randomBytes } from 'crypto'
import { supabaseServer } from '@/lib/db/supabaseServer'
import type { Site, SiteContacts, SitePage } from './crawl'
import type { Brand, Knowledge } from './knowledge'
import type { Usage } from './openai'

export type DemoStatus = 'extracting' | 'review' | 'approved' | 'failed' | 'archived'
export interface Demo {
  id: string; slug: string; token: string; industry: string; domain: string; source_url: string; status: DemoStatus
  knowledge: Knowledge | null; brand: Brand; notes: string[]; pages_read: number; content_hash: string | null; job: string | null
  generation_cost_usd: number; messages_used: number; max_messages: number; spend_usd: number; budget_usd: number; is_test: boolean
  approved_at: string | null; created_at: string
}
export interface StoredSite { domain: string; pages: SitePage[]; brand: Brand; contacts: SiteContacts; content_hash: string; crawled_at: string }

const fail = (error: { message: string } | null) => { if (error) throw new Error(/does not exist|schema cache/.test(error.message) ? 'The AI Chat tables are missing. Run supabase/migrations/007_ai_chat.sql first.' : error.message) }

/** 128 bits, letters and digits only, so the last dash always separates the name from the secret. */
export const newToken = () => { let token = ''; while (token.length < 22) token += randomBytes(24).toString('base64').replace(/[^a-zA-Z0-9]/g, ''); return token.slice(0, 22) }
export const demoPath = (demo: Pick<Demo, 'slug' | 'token'>) => `/chat/demo/${demo.slug}-${demo.token}`

export async function demoByPath(id: string): Promise<Demo | undefined> {
  const match = /^([a-z0-9-]{1,60})-([a-zA-Z0-9]{22})$/.exec(id)
  if (!match) return undefined
  const { data, error } = await supabaseServer.from('ai_chat_demos').select('*').eq('token', match[2]).maybeSingle()
  fail(error)
  return data && data.slug === match[1] ? (data as Demo) : undefined
}

export async function demoById(id: string): Promise<Demo | undefined> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined
  const { data, error } = await supabaseServer.from('ai_chat_demos').select('*').eq('id', id).maybeSingle()
  fail(error)
  return (data as Demo | null) || undefined
}

export async function demosFor(domain: string): Promise<Demo[]> {
  const { data, error } = await supabaseServer.from('ai_chat_demos').select('*').eq('domain', domain).order('created_at', { ascending: false })
  fail(error)
  return (data as Demo[]) || []
}

export async function insertDemo(row: Partial<Demo>): Promise<Demo> {
  const { data, error } = await supabaseServer.from('ai_chat_demos').insert({ ...row, token: newToken() }).select().single()
  fail(error)
  return data as Demo
}

export async function updateDemo(id: string, change: Partial<Demo>): Promise<void> {
  const { error } = await supabaseServer.from('ai_chat_demos').update(change).eq('id', id)
  fail(error)
}

export async function siteFor(domain: string): Promise<StoredSite | undefined> {
  const { data, error } = await supabaseServer.from('ai_chat_sites').select('*').eq('domain', domain).maybeSingle()
  fail(error)
  return (data as StoredSite | null) || undefined
}

export async function saveSite(site: Site): Promise<void> {
  const { error } = await supabaseServer.from('ai_chat_sites').upsert({ domain: site.domain, pages: site.pages, brand: site.brand, contacts: site.contacts, content_hash: site.hash, crawled_at: new Date().toISOString() }, { onConflict: 'domain' })
  fail(error)
}

export async function logExtraction(demoId: string, usage: Usage, latency: number): Promise<void> {
  const { error } = await supabaseServer.from('ai_chat_usage').insert({
    demo_id: demoId, kind: 'extract', model: usage.model, input_tokens: usage.input, cached_tokens: usage.cached, output_tokens: usage.output, cost_usd: usage.cost, latency_ms: latency, internal: true,
  })
  fail(error)
}

const BUCKET = 'preview-assets'
/** Puts a logo into our own storage. Undefined when storage isn't there. */
export async function storeLogo(bytes: Buffer, type: string): Promise<string | undefined> {
  const ending = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[type]
  if (!ending || bytes.length > 3_000_000) return undefined
  const key = `ai-chat/${newToken()}.${ending}`
  try {
    const { error } = await supabaseServer.storage.from(BUCKET).upload(key, bytes, { contentType: type, cacheControl: '31536000' })
    return error ? undefined : supabaseServer.storage.from(BUCKET).getPublicUrl(key).data.publicUrl
  } catch { return undefined }
}

/* ---------- Limits ---------- */

/** Messages in one chat. A real conversation needs about six. */
export const SESSION_MESSAGES = 25
/** What all demos together may spend per day. */
export const DAY_BUDGET = Number(process.env.AI_CHAT_DAILY_BUDGET_USD) || 5

export type Reserved = 'ok' | 'day' | 'demo' | 'session' | 'error'

/** Without a clear yes from the database no message goes to the AI. */
export async function reserveMessage(input: { demoId: string; session: string; visitor?: string; internal: boolean; most: number }): Promise<Reserved> {
  try {
    const { data, error } = await supabaseServer.rpc('ai_chat_reserve', {
      p_demo: input.demoId, p_session: input.session, p_visitor: input.visitor || null, p_internal: input.internal, p_session_max: SESSION_MESSAGES, p_day_budget: DAY_BUDGET, p_reserve: input.most,
    })
    if (error) { console.error('[ai-chat] reserve failed', error.message); return 'error' }
    return (['ok', 'day', 'demo', 'session'] as const).find((item) => item === data) || 'error'
  } catch { return 'error' }
}

export async function settleMessage(input: { demoId: string; session: string; internal: boolean; most: number; model: string; usage?: Usage; latency: number; firstText?: number; blocked: number }): Promise<void> {
  const { usage } = input
  const { error } = await supabaseServer.rpc('ai_chat_settle', {
    p_demo: input.demoId, p_session: input.session, p_reserve: input.most, p_model: usage?.model || input.model, p_input: usage?.input || 0, p_cached: usage?.cached || 0, p_output: usage?.output || 0,
    // An answer that broke off may still have cost something, so it counts in full.
    p_cost: usage ? usage.cost : input.most, p_latency: Math.round(input.latency), p_first_text: input.firstText === undefined ? null : Math.round(input.firstText), p_blocked: input.blocked, p_internal: input.internal,
  })
  if (error) console.error('[ai-chat] settle failed', error.message)
}
