'use server'

import { revalidatePath } from 'next/cache'
import { crawlSite, domainOf, hashOf, type Site } from '@/lib/ai-chat/crawl'
import { recordServerEvent } from '@/lib/ai-chat/events'
import { finishReading, startReading } from '@/lib/ai-chat/extract'
import { INDUSTRY_KEYS } from '@/lib/ai-chat/industries'
import { brandSchema, checkKnowledge, knowledgeSchema, slugOf, type Brand, type Knowledge } from '@/lib/ai-chat/knowledge'
import { parsePublicUrl } from '@/lib/ai-chat/safe-fetch'
import { demoById, demosFor, insertDemo, logExtraction, saveSite, siteFor, storeLogo, updateDemo } from '@/lib/ai-chat/store'
import { verifyInstallation } from '@/lib/ai-chat/billing'
import { supabaseServer } from '@/lib/db/supabaseServer'
import { assertOpsAccess } from '@/lib/ops/guard'

type Answer<T> = ({ ok: true } & T) | { ok: false; error: string }

/** Every action checks the operator's cookie itself. A page that is hidden is not a page that is locked. */
async function locked<T extends object>(run: () => Promise<T>): Promise<Answer<T>> {
  try { await assertOpsAccess() } catch { return { ok: false, error: 'Please log in again' } }
  try { return { ok: true, ...(await run()) } } catch (error) {
    const message = error instanceof Error ? error.message : 'Something went wrong'
    return { ok: false, error: /ENOTFOUND|EAI_AGAIN/.test(message) ? 'There is no website at that address' : /ECONN|certificate|SSL|socket|EPROTO/i.test(message) ? 'The website could not be reached' : message }
  }
}

const A_DAY = 86_400_000

export async function readWebsite(input: { url: string; industry: string; text?: string; again?: boolean }) {
  return locked(async () => {
    const industry = INDUSTRY_KEYS.find((key) => key === input.industry) || INDUSTRY_KEYS[0]
    const url = parsePublicUrl(String(input.url || ''))
    const domain = domainOf(url)
    const before = (await demosFor(domain)).filter((demo) => demo.status !== 'archived' && demo.status !== 'failed')
    if (before.length && !input.again) return { exists: before[0].id }

    const pasted = String(input.text || '').trim().slice(0, 60_000)
    const kept = await siteFor(domain)
    let site: Site
    if (pasted) {
      if (pasted.length < 200) throw new Error('Paste a bit more text from the website')
      const pages = [{ url: url.href, title: 'Pasted by hand', text: pasted }]
      site = { domain, url: url.href, pages, brand: kept?.brand || { color: '#2563eb', colors: [] }, contacts: kept?.contacts || { phones: pasted.match(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g)?.slice(0, 4) || [], emails: [], booking: [] }, hash: hashOf(pages) }
    } else if (kept && !input.again && Date.now() - new Date(kept.crawled_at).getTime() < A_DAY) {
      site = { domain, url: kept.pages[0].url, pages: kept.pages, brand: kept.brand, contacts: kept.contacts, hash: kept.content_hash }
    } else site = await crawlSite(url.href, industry, storeLogo)
    await saveSite(site)

    const base = { slug: slugOf(domain.split('.')[0]), industry, domain, source_url: site.url, brand: { ...site.brand, plate: 'light' as const }, pages_read: site.pages.length, content_hash: site.hash }
    // The same website, word for word, has already been read. Reading it again would cost money and change nothing.
    const same = (await demosFor(domain)).find((demo) => demo.content_hash === site.hash && demo.industry === industry && demo.knowledge)
    if (same?.knowledge) {
      const demo = await insertDemo({ ...base, slug: same.slug, brand: same.brand, knowledge: same.knowledge, notes: ['The website has not changed, so the earlier reading was used.'], status: 'review' })
      await recordServerEvent(demo.id, 'chat_demo_generated', 'once', false)
      return { id: demo.id }
    }
    const { job, removed } = await startReading(site.pages, industry)
    const demo = await insertDemo({ ...base, job, status: 'extracting', notes: removed.length ? [`${removed.length} line(s) on the website were written for an AI and were ignored: "${removed[0]}"`] : [] })
    return { id: demo.id }
  })
}

/** Asked every few seconds while the AI is reading. */
export async function checkReading(id: string) {
  return locked(async () => {
    const demo = await demoById(id)
    if (!demo) throw new Error('This demo does not exist')
    if (demo.status !== 'extracting' || !demo.job) return { status: demo.status }
    const site = await siteFor(demo.domain)
    if (!site) throw new Error('The website text is gone. Read it again.')
    let done
    try { done = await finishReading(demo.job, site.pages) } catch (error) {
      await updateDemo(id, { status: 'failed', job: null })
      throw error
    }
    if (!done) return { status: 'extracting' as const }
    const { knowledge, notes } = checkKnowledge(done.knowledge, site.pages, site.contacts)
    // Two tabs may ask at the same moment. Only the first one writes, so the cost is counted once.
    const { data, error } = await supabaseServer.from('ai_chat_demos')
      .update({ status: 'review', job: null, knowledge, slug: slugOf(knowledge.business.name), notes: [...demo.notes, ...notes, ...done.conflicts.map((item) => `The website contradicts itself: ${item}`)], generation_cost_usd: done.usage.cost })
      .eq('id', id).eq('status', 'extracting').select('id')
    if (error) throw new Error(error.message)
    if (Array.isArray(data) ? data.length : data) {
      await logExtraction(id, done.usage, Date.now() - new Date(demo.created_at).getTime())
      await recordServerEvent(id, 'chat_demo_generated', 'once', false)
    }
    return { status: 'review' as const }
  })
}

export async function saveDemo(id: string, input: { knowledge: Knowledge; brand: Brand; approve?: boolean; test?: boolean; budget?: number }) {
  return locked(async () => {
    const demo = await demoById(id)
    if (!demo) throw new Error('This demo does not exist')
    const knowledge = knowledgeSchema.safeParse(input.knowledge), brand = brandSchema.safeParse(input.brand)
    if (!knowledge.success) throw new Error(`Please check ${knowledge.error.issues[0].path.join(' › ')}: ${knowledge.error.issues[0].message}`)
    if (!brand.success) throw new Error(`Please check the brand: ${brand.error.issues[0].message}`)
    if (!knowledge.data.business.name) throw new Error('The business needs a name')
    if (input.approve && !knowledge.data.offers.some((offer) => offer.use)) throw new Error('Switch on at least one service first')
    if (input.approve && knowledge.data.questions.filter((item) => item.en && item.es).length < 4) throw new Error('Four suggested questions are needed, each in English and Spanish')
    const budget = Number(input.budget)
    await updateDemo(id, {
      knowledge: knowledge.data, brand: brand.data, is_test: Boolean(input.test), ...(budget > 0 && budget <= 5 ? { budget_usd: budget } : {}),
      // The address was given out once, so it stays, whatever happens to the name.
      ...(demo.approved_at ? {} : { slug: slugOf(knowledge.data.business.name) }),
      ...(input.approve ? { status: 'approved' as const, approved_at: demo.approved_at || new Date().toISOString() } : {}),
    })
    revalidatePath('/preview/ai-chat')
    return {}
  })
}

export async function setDemoStatus(id: string, status: 'archived' | 'review' | 'approved') {
  return locked(async () => {
    const demo = await demoById(id)
    if (!demo || (status === 'approved' && !demo.approved_at)) throw new Error('This demo was never approved')
    await updateDemo(id, { status: status === 'archived' ? 'archived' : status === 'approved' ? 'approved' : 'review' })
    revalidatePath('/preview/ai-chat')
    return {}
  })
}

export async function uploadLogo(data: string) {
  return locked(async () => {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(data))
    if (!match) throw new Error('Use a PNG, JPG or WEBP picture')
    const bytes = Buffer.from(match[2], 'base64')
    if (bytes.length > 3_000_000) throw new Error('The picture is over 3 MB')
    const saved = await storeLogo(bytes, match[1])
    if (saved) return { url: saved }
    if (bytes.length > 180_000) throw new Error('The picture could not be stored')
    return { url: data }
  })
}

export async function finishRequest(id: string) {
  return locked(async () => {
    const { error } = await supabaseServer.from('ai_chat_activations').update({ status: 'done' }).eq('id', id)
    if (error) throw new Error(error.message)
    revalidatePath('/preview/ai-chat')
    return {}
  })
}

export async function checkInstallation(id: string) {
  return locked(async () => ({ installed: await verifyInstallation(id) }))
}
