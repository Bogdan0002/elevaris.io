import { NextResponse } from 'next/server'
import { z } from 'zod'
import { finishLookup, finishWriting, reviewFile, startChange, startLookup, startWriting } from '@/lib/ai/site/generate'
import type { ShopFacts } from '@/lib/ai/site/facts'
import { supabaseServer } from '@/lib/db/supabaseServer'
import { assertOpsAccess, OpsAuthError } from '@/lib/ops/guard'
import { consumeRateLimit } from '@/lib/ops/rate-limit'
import { recordPreviewEvent } from '@/lib/previews/events'
import { createPreview, deletePreview, getPreviewBySlug, updatePreview } from '@/lib/previews/repo'
import { buildPreviewConfig, previewSlug, type Neighbor } from '@/lib/previews/site/build'
import { TRADE_KEYS } from '@/lib/previews/site/trades'
import type { PreviewConfig } from '@/lib/previews/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const BUCKET = 'preview-assets'
const text = z.string().trim().min(20, 'Paste a bit more about the business').max(12000)
const strings = z.array(z.string().max(300)).max(20)
const facts = z.object({
  trade: z.enum(TRADE_KEYS), name: z.string().min(1).max(60), city: z.string().min(1).max(40), state: z.string().regex(/^[A-Z]{2}$/), phone: z.string().min(10).max(20),
  address: z.string().max(120).optional(), email: z.string().max(80).optional(), hours: z.string().max(300).optional(), rating: z.number().optional(), reviewCount: z.number().optional(),
  placeId: z.string().max(200).optional(), profileUrl: z.string().max(1000).optional(), mobile: z.boolean(), different: z.string().max(300).optional(), brandColor: z.string().max(40).optional(), style: z.literal('playful').optional(),
  services: strings, notOffered: strings, mustShow: strings, towns: strings, verified: strings, conflicts: strings, notes: strings,
  online: z.array(z.object({ what: z.string().max(30), value: z.string().max(300), source: z.string().max(400) })).max(20),
})
const job = z.string().max(220)
const link = z.string().url().startsWith('https://').max(600).optional()
const body = z.discriminatedUnion('step', [
  z.object({ step: z.literal('lookup'), text, search: z.boolean() }),
  z.object({ step: z.literal('looked-up'), job, text }),
  z.object({ step: z.literal('write'), facts, text }),
  z.object({ step: z.literal('written'), job, round: z.number().int().min(0).max(9), facts }),
  z.object({ step: z.literal('change'), job, wish: z.string().trim().min(3).max(1500), file: z.unknown() }),
  z.object({ step: z.literal('image'), kind: z.enum(['logo', 'hero']), slug: z.string().regex(/^[a-z0-9-]{1,90}$/), data: z.string().max(4_100_000) }),
  z.object({ step: z.literal('draft'), file: z.unknown(), logoUrl: link, heroUrl: link }),
  z.object({ step: z.literal('publish'), file: z.unknown(), logoUrl: link, heroUrl: link, replace: z.boolean().optional() }),
])

async function neighborsWithout(slug?: string): Promise<Neighbor[]> {
  const { data, error } = await supabaseServer.from('client_previews').select('slug,config').limit(5000)
  if (error) throw new Error(error.message)
  return (data as Array<{ slug: string; config: PreviewConfig }>).filter((row) => !row.slug.endsWith('-draft') && row.slug !== slug)
    .map(({ slug: other, config }) => ({ slug: other, headline: config.hero?.headline, site: config.site }))
}

/** A preview that is already there keeps its number for the statistics and, without a new one, its logo. */
async function current(slug: string) {
  const row = await getPreviewBySlug(slug)
  const config = row?.config as PreviewConfig | undefined
  return row ? { attributionId: config?.attributionId, logoUrl: config?.branding?.logoUrl, fromKit: Boolean(config?.site) } : undefined
}

const slugOf = (shop: z.infer<typeof facts>) => previewSlug({ business: { name: shop.name, city: shop.city, state: shop.state, phone: shop.phone } })

/** PNG, JPG and WEBP by their first bytes, whatever the browser called them. */
function imageType(bytes: Buffer): 'png' | 'jpeg' | 'webp' | undefined {
  if (bytes.subarray(0, 4).toString('hex') === '89504e47') return 'png'
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpeg'
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return 'webp'
}

async function run(input: z.infer<typeof body>): Promise<object> {
  if (input.step === 'lookup') return { job: await startLookup(input.text, input.search) }
  if (input.step === 'looked-up') return finishLookup(input.job, input.text)
  if (input.step === 'write') return { job: await startWriting(input.facts as ShopFacts, input.text, await neighborsWithout(slugOf(input.facts))) }
  if (input.step === 'written') return finishWriting(input.job, input.round, input.facts as ShopFacts, await neighborsWithout(slugOf(input.facts)))

  if (input.step === 'image') {
    const bytes = Buffer.from(input.data.replace(/^data:[^,]*,/, ''), 'base64')
    const type = imageType(bytes)
    if (!type) throw new Error('Use a PNG, JPG or WEBP picture')
    if (bytes.length > 3_000_000) throw new Error('The picture is over 3 MB')
    const key = `${input.slug}/${input.kind}-${Date.now().toString(36)}.${type === 'jpeg' ? 'jpg' : type}`
    const { error } = await supabaseServer.storage.from(BUCKET).upload(key, bytes, { contentType: `image/${type}`, cacheControl: '31536000' })
    if (error) throw new Error(error.message)
    return { url: supabaseServer.storage.from(BUCKET).getPublicUrl(key).data.publicUrl }
  }

  const { file, findings } = reviewFile(input.file, [])
  if (!file) return { findings }
  if (input.step === 'change') return { job: await startChange(input.job, input.wish, file) }

  const slug = previewSlug(file)
  const checked = reviewFile(file, await neighborsWithout(slug)).findings
  if (input.step === 'draft') {
    // A draft may still have open points. That is what it is for.
    const draft = await current(`${slug}-draft`)
    const config = buildPreviewConfig(file, { slug: `${slug}-draft`, attributionId: draft?.attributionId, logoUrl: input.logoUrl || (await current(slug))?.logoUrl, heroUrl: input.heroUrl })
    if (draft) await updatePreview(config.slug, config, { allowTemplateChange: true })
    else await createPreview(config)
    return { slug: config.slug, findings: checked, file }
  }

  if (checked.some((item) => item.level === 'fix')) return { findings: checked, error: 'Fix the red points first.' }
  const existing = await current(slug)
  if (existing && !input.replace) return { conflict: true, slug, handmade: !existing.fromKit }
  const config = buildPreviewConfig(file, { slug, attributionId: existing?.attributionId, logoUrl: input.logoUrl || existing?.logoUrl, heroUrl: input.heroUrl })
  if (existing) await updatePreview(slug, config, { allowTemplateChange: true })
  else {
    await createPreview(config)
    if (config.attributionId) await recordPreviewEvent({ event: 'preview_generated', attributionId: config.attributionId, eventKey: `${config.attributionId}:preview_generated` })
  }
  await deletePreview(`${slug}-draft`)
  return { slug, updated: Boolean(existing), url: `https://www.elevaris.app/p/${slug}`, findings: checked }
}

export async function POST(request: Request) {
  try {
    await assertOpsAccess()
    const parsed = body.safeParse(await request.json())
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues.map((item) => `${item.path.join('.')}: ${item.message}`).slice(0, 4).join('. ') }, { status: 400 })
    const { step } = parsed.data
    if ((step === 'lookup' || step === 'write' || step === 'change') && !(await consumeRateLimit(`site-${step}`, 60, 60 * 60 * 1000))) return NextResponse.json({ error: 'Too many in one hour. Try again later.' }, { status: 429 })
    return NextResponse.json(await run(parsed.data))
  } catch (error) {
    if (error instanceof OpsAuthError) return NextResponse.json({ error: 'Please log in again' }, { status: 401 })
    console.error('[generate]', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Something went wrong' }, { status: 500 })
  }
}
