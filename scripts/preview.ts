/**
 * Previews as data: one JSON file per shop, no new code, no deploy.
 *
 *   npx -y tsx scripts/preview.ts options [trade]          what can be used
 *   npx -y tsx scripts/preview.ts photos <trade>           a picture of every checked photo
 *   npx -y tsx scripts/preview.ts check previews/<name>.json
 *   npx -y tsx scripts/preview.ts publish previews/<name>.json [--draft]
 *   npx -y tsx scripts/preview.ts look <slug> [--local]    screenshots and a walk through the page
 *   npx -y tsx scripts/preview.ts remove <slug> --yes      only for previews made with this script
 */

import { execSync } from 'child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'fs'
import { basename, extname, join, resolve } from 'path'
import { config as loadEnv } from 'dotenv'
import type { Page } from 'playwright-core'
import { PREVIEW_OFFER } from '@/lib/constants/offer'
import { pexels } from '@/lib/previews/specialty/presentation'
import { buildPreviewConfig, checkPreviewFile, parsePreviewFile, previewSlug, sentencesOf, type Finding, type Neighbor } from '@/lib/previews/site/build'
import { CUT_LOGO } from '@/lib/previews/site/cut-logo'
import type { PreviewFile } from '@/lib/previews/site/spec'
import { SPLASH_LOOKS, SPLASH_PHOTOS } from '@/lib/previews/site/splash'
import { LAYOUTS, BASES, FONTS } from '@/lib/previews/site/theme'
import { FLAGSHIP_TRADES, TRADES, TRADE_KEYS, type TradeKey } from '@/lib/previews/site/trades'
import type { PreviewConfig } from '@/lib/previews/types'

loadEnv({ path: '.env.local' })

const SHOTS = '.preview-shots'
const BUCKET = 'preview-assets'
const LIVE = 'https://www.elevaris.app'
const LOCAL = process.env.PREVIEW_LOCAL || 'http://localhost:3123'
/** A normal preview is only data. If one of these changed, somebody built something. */
const ENGINE = ['components', 'app', 'lib/previews/site', 'lib/previews/specialty', 'lib/templates', 'public']

const fail = (message: string): never => {
  console.error(message)
  process.exit(1)
}
const tradeFrom = (value?: string): TradeKey => (value && value in TRADES ? (value as TradeKey) : fail(`Unknown trade "${value || ''}". Use one of: ${TRADE_KEYS.join(', ')}`))

function options(trade?: string) {
  if (!trade) {
    console.log('TRADES (the first group has the big interactive tools)')
    for (const key of [...FLAGSHIP_TRADES, ...TRADE_KEYS.filter((item) => !FLAGSHIP_TRADES.includes(item))]) console.log(`  ${key.padEnd(13)} ${TRADES[key].label}. ${TRADES[key].tool}`)
    console.log('\nlook.base'); for (const [key, item] of Object.entries(BASES)) console.log(`  ${key.padEnd(13)} ${item.mood}`)
    console.log('\nlook.layout (cleaners)'); for (const [key, mood] of Object.entries(LAYOUTS)) console.log(`  ${key.padEnd(13)} ${mood}`)
    console.log('  splash        the playful page (v2), three loud colors and soap bubbles. Take one of these sets:'); for (const [key, item] of Object.entries(SPLASH_LOOKS)) console.log(`    ${key.padEnd(11)} ${item.mood}\n                brand ${item.brand}, palette ${JSON.stringify(item.palette)}, hero.photo ${item.hero}`)
    console.log('  heritage      the editorial history page: story, awards and original ads. Needs a heritage block and approvedComponents.')
    console.log('\nlook.font'); for (const [key, item] of Object.entries(FONTS)) console.log(`  ${key.padEnd(13)} ${item.mood}`)
    console.log('\nlook.wordmark.shape\n  shield, hex, circle, plate')
    return
  }
  const preset = TRADES[tradeFrom(trade)]
  console.log(`${preset.label}\n${preset.tool}\n\ntopics (services and problems point to these)`)
  for (const item of preset.topics) console.log(`  ${item.key.padEnd(15)} button: ${item.cta}`)
  console.log('\nhero.photo'); for (const item of preset.heroes) console.log(`  ${String(item.id).padEnd(10)} ${item.label}`)
  console.log('\ngallery and about.photo'); for (const item of preset.profile.gallery?.items || []) console.log(`  ${String(item.image).padEnd(10)} ${item.title}`)
  if (preset.cleaning && !preset.dark) { console.log('\nonly with look.layout "splash" (hero.photo, about.photo, services[].photo)'); for (const item of SPLASH_PHOTOS) console.log(`  ${String(item.id).padEnd(10)} ${item.label}`) }
  console.log(`\nproblems, to show how they work. Write your own words.\n${preset.problems.map((item) => `  ${item.topic}: ${item.says}`).join('\n')}\n\nhero.button if left out: ${preset.defaultHeroCta}`)
}

async function browser() {
  const { chromium } = await import('playwright-core')
  for (const channel of ['msedge', 'chrome'] as const) {
    try { return await chromium.launch({ channel, headless: true }) } catch { /* try the next one */ }
  }
  return fail('Needs Edge or Chrome on this computer')
}

/** Our own photos are files in this folder, the rest come from the stock site. */
const picture = (id: number) => { const url = pexels(id, 480); return url.startsWith('/') ? `data:image/webp;base64,${readFileSync(join('public', url)).toString('base64')}` : url }

async function photos(trade: TradeKey) {
  const preset = TRADES[trade]
  const app = await browser()
  const page = await app.newPage({ viewport: { width: 1500, height: 900 } })
  const card = (id: number, label: string) => `<figure><img src="${picture(id)}"><figcaption><b>${id}</b> ${label}</figcaption></figure>`
  await page.setContent(`<style>body{margin:16px;font:15px Arial;background:#fff}div{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}figure{margin:0}img{width:100%;height:180px;object-fit:cover}h2{margin:14px 0 8px}</style>
    <h2>First screen</h2><div>${preset.heroes.map((item) => card(item.id, item.label)).join('')}</div>
    <h2>Gallery and about</h2><div>${(preset.profile.gallery?.items || []).map((item) => card(item.image, item.title)).join('')}</div>${preset.cleaning && !preset.dark ? `<h2>Playful page (splash)</h2><div>${SPLASH_PHOTOS.map((item) => card(item.id, item.label)).join('')}</div>` : ''}`, { waitUntil: 'networkidle' })
  mkdirSync(SHOTS, { recursive: true })
  const out = join(SHOTS, `photos-${trade}.png`)
  await page.screenshot({ path: out, fullPage: true })
  await app.close()
  console.log(`Look at ${resolve(out)}`)
}

function read(path?: string): { file: PreviewFile; path: string } {
  if (!path || !existsSync(path)) return fail(`No file at ${path || '(nothing given)'}`)
  let raw: unknown
  try { raw = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, '')) } catch (error) { return fail(`${path} isn’t valid JSON: ${(error as Error).message}`) }
  const { file, findings } = parsePreviewFile(raw)
  if (!file) { report(findings); return fail(`\n${path} has the wrong shape. Fix the lines above.`) }
  return { file, path }
}

function report(findings: Finding[]) {
  for (const item of findings) console.log(`${item.level === 'fix' ? 'FIX ' : 'note'}  ${item.where}: ${item.text}`)
}

async function rows(): Promise<Array<{ slug: string; config: PreviewConfig }>> {
  const { supabaseServer } = await import('@/lib/db/supabaseServer')
  const { data, error } = await supabaseServer.from('client_previews').select('slug,config').limit(2000)
  if (error) throw new Error(error.message)
  return data as Array<{ slug: string; config: PreviewConfig }>
}

function changedEngine(): string[] {
  try { return execSync(`git status --porcelain -- ${ENGINE.join(' ')}`, { encoding: 'utf8' }).split('\n').map((line) => line.trim()).filter(Boolean) } catch { return [] }
}

async function check(path?: string): Promise<{ file: PreviewFile; ok: boolean }> {
  const { file } = read(path)
  const neighbors: Neighbor[] = (await rows()).filter(({ slug }) => !slug.endsWith('-draft')).map(({ slug, config }) => ({ slug, headline: config.hero?.headline, site: config.site }))
  // The other files in the folder, so nobody hands in a reference with a new name on it.
  for (const name of readdirSync('previews', { recursive: true, encoding: 'utf8' }).filter((item) => item.endsWith('.json') && resolve('previews', item) !== resolve(path!))) {
    const other = parsePreviewFile(JSON.parse(readFileSync(join('previews', name), 'utf8').replace(/^\uFEFF/, ''))).file
    if (other && previewSlug(other) !== previewSlug(file)) neighbors.push({ slug: `previews/${name}`, lines: sentencesOf(other) })
  }
  const findings = checkPreviewFile(file, neighbors)
  if (!file.brief) findings.push({ level: 'fix', where: 'brief', text: 'Add "brief": { "show": [...], "avoid": [...] }. show: words from the request that must be on the page (the rating, "Sunday", what makes them different). avoid: services the request says they don’t do.' })
  const { logo } = file.look
  if (logo && !/^https:\/\//.test(logo) && !existsSync(logo)) findings.push({ level: 'fix', where: 'look.logo', text: `No file at ${logo}` })
  if (typeof file.hero.photo === 'string' && !/^https:\/\//.test(file.hero.photo) && !existsSync(file.hero.photo)) findings.push({ level: 'fix', where: 'hero.photo', text: `No file at ${file.hero.photo}` })
  file.shopPhotos?.forEach((item, index) => { if (!/^https:\/\//.test(item.photo) && !existsSync(item.photo)) findings.push({ level: 'fix', where: `shopPhotos.${index}`, text: `No file at ${item.photo}` }) })
  file.beforeAfter?.forEach((pair, index) => {
    for (const side of ['before', 'after'] as const) {
      const photo = pair[side]
      if (typeof photo === 'string' && !/^https:\/\//.test(photo) && !existsSync(photo)) findings.push({ level: 'fix', where: `beforeAfter.${index}.${side}`, text: `No file at ${photo}` })
      if (typeof photo === 'number' && photo < 1000 && !existsSync(`public/trade-photos/${photo}.webp`)) findings.push({ level: 'fix', where: `beforeAfter.${index}.${side}`, text: `No trade photo ${photo}` })
    }
  })
  const changed = changedEngine()
  if (changed.length && !file.approvedComponents) findings.push({ level: 'fix', where: 'reuse', text: `A normal preview changes no code, but these changed:\n        ${changed.slice(0, 12).join('\n        ')}\n      Undo them. If the owner of this project asked for a new component, commit it first.` })
  report(findings)
  const ok = !findings.some((item) => item.level === 'fix')
  console.log(ok ? `\nReady: ${previewSlug(file)}` : '\nNot ready. Fix every FIX line and check again.')
  return { file, ok }
}

const TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' }

/**
 * Logos off Facebook come as a square with a flat color around them, which shows as a box on the page.
 * This takes that color away from the outside in and trims the rest. Anything else is left alone.
 */
async function cutLogo(path: string): Promise<string> {
  if (!['.png', '.jpg', '.jpeg', '.webp'].includes(extname(path).toLowerCase())) return path
  const app = await browser()
  const page = await app.newPage()
  const source = `data:${TYPES[extname(path).toLowerCase()]};base64,${readFileSync(path).toString('base64')}`
  const result = await page.evaluate(CUT_LOGO.replace('SOURCE', JSON.stringify(source))) as { url: string; dark: number } | null
  await app.close()
  if (!result) return path
  mkdirSync(SHOTS, { recursive: true })
  const out = join(SHOTS, `${basename(path, extname(path))}-cut.png`)
  writeFileSync(out, Buffer.from(result.url.split(',')[1], 'base64'))
  console.log(`note  look.logo: took the flat background off and trimmed it. Check ${resolve(out)}`)
  if (result.dark > 0.9) console.log('note  look.logo: this logo is almost all dark. Set logoPlate: true if it disappears in the header.')
  return out
}

/** Shop photos, plus any before-and-after pairs the owner supplied as files. */
async function galleryFrom(file: PreviewFile, slug: string) {
  const shots = file.shopPhotos ? await Promise.all(file.shopPhotos.map(async (item, index) => ({ url: await upload(item.photo, slug, `shop-${index}`), alt: item.title, caption: item.title, category: item.tag }))) : []
  const pairs = file.beforeAfter ? await Promise.all(file.beforeAfter.flatMap((pair, index) => typeof pair.before === 'string' && typeof pair.after === 'string' ? [Promise.all([upload(pair.before, slug, `before-${index}`), upload(pair.after, slug, `after-${index}`)]).then(([before, after]) => ({ url: after, alt: pair.label, caption: pair.label, beforeAfter: { before, after } }))] : [])) : []
  const images = [...shots, ...pairs]
  return images.length ? images : undefined
}

/** Puts a file from this computer where the live site can read it. Links are used as they are. */
async function upload(original: string, slug: string, kind: string): Promise<string> {
  if (/^https:\/\//.test(original)) return original
  const path = kind === 'logo' ? await cutLogo(original) : original
  const type = TYPES[extname(path).toLowerCase()]
  if (!type) return fail(`${path}: use a PNG, JPG, WEBP or SVG`)
  const body = readFileSync(path)
  if (body.length > 3_000_000) return fail(`${basename(path)} is over 3 MB. Make it smaller first.`)
  const { supabaseServer } = await import('@/lib/db/supabaseServer')
  const { error: missing } = await supabaseServer.storage.getBucket(BUCKET)
  if (missing) {
    const { error } = await supabaseServer.storage.createBucket(BUCKET, { public: true, fileSizeLimit: 3_000_000, allowedMimeTypes: Object.values(TYPES) })
    if (error) throw new Error(error.message)
  }
  // A new name every time, so nobody keeps seeing the old logo.
  const key = `${slug}/${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}${extname(path).toLowerCase()}`
  const { error } = await supabaseServer.storage.from(BUCKET).upload(key, body, { contentType: type, cacheControl: '31536000' })
  if (error) throw new Error(error.message)
  return supabaseServer.storage.from(BUCKET).getPublicUrl(key).data.publicUrl
}

async function publish(path?: string) {
  const { file, ok } = await check(path)
  if (!ok) process.exit(1)
  const { createPreview, getPreviewBySlug, updatePreview } = await import('@/lib/previews/repo')
  const { recordPreviewEvent } = await import('@/lib/previews/events')
  // A draft gets its own link, so the page the owner may be looking at stays as it is.
  const slug = `${previewSlug(file)}${process.argv.includes('--draft') ? '-draft' : ''}`
  const existing = await getPreviewBySlug(slug)
  if (existing && !('site' in existing.config && existing.config.site) && !process.argv.includes('--replace')) fail(`${slug} already exists with a hand-made design. Add --replace only if the owner of this project wants it replaced.`)
  const attributionId = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined
  const config = buildPreviewConfig(file, {
    slug,
    attributionId,
    logoUrl: file.look.logo ? await upload(file.look.logo, slug, 'logo') : undefined,
    heroUrl: typeof file.hero.photo === 'string' ? await upload(file.hero.photo, slug, 'hero') : undefined,
    galleryImages: await galleryFrom(file, slug),
    beforeAfter: file.beforeAfter ? await Promise.all(file.beforeAfter.map(async (pair, index) => ({
      before: typeof pair.before === 'string' ? await upload(pair.before, slug, `before-${index}`) : pair.before,
      after: typeof pair.after === 'string' ? await upload(pair.after, slug, `after-${index}`) : pair.after,
      label: pair.label,
    }))) : undefined,
  })
  if (existing) await updatePreview(slug, config, { allowTemplateChange: true })
  else {
    await createPreview(config)
    if (config.attributionId) await recordPreviewEvent({ event: 'preview_generated', attributionId: config.attributionId, eventKey: `${config.attributionId}:preview_generated` })
  }
  console.log(`${existing ? 'Updated' : 'Created'} ${LIVE}/p/${slug}\nNow run: npx -y tsx scripts/preview.ts look ${slug}`)
}

/** Opens the page like a customer would, on a phone and on a laptop, and says what is broken. */
async function look(slug?: string) {
  if (!slug) return fail('Which slug?')
  const base = process.argv.includes('--local') ? LOCAL : LIVE
  const everyone = await rows()
  const own = everyone.find((item) => item.slug === slug)?.config
  if (!own) return fail(`No preview called ${slug}`)
  const brief = briefFor(slug)
  const strangers = everyone.filter((item) => item.slug !== slug && item.config.business?.name && item.config.business.name.length > 8 && !own.business.name.includes(item.config.business.name)).map((item) => item.config.business.name)
  const problems: string[] = []
  const app = await browser()
  mkdirSync(SHOTS, { recursive: true })
  const shots: Array<{ name: string; data: string; phone: boolean }> = []

  for (const size of [{ name: 'phone', width: 390, height: 844 }, { name: 'laptop', width: 1366, height: 700 }]) {
    const phone = size.name === 'phone'
    const context = await app.newContext({ viewport: { width: size.width, height: size.height }, isMobile: phone, hasTouch: phone })
    const page = await context.newPage()
    const say = (text: string) => problems.push(`${size.name}: ${text}`)
    // Looking at a page must not show up in its numbers.
    await page.route('**/api/preview-events', (route) => route.fulfill({ json: { ok: true } }))
    await page.route(/leadconnector|msgsndr/, (route) => route.abort())
    page.on('pageerror', (error) => say(`script error: ${error.message.slice(0, 160)}`))
    page.on('response', (response) => { if (response.status() >= 400 && response.request().resourceType() === 'image') say(`broken image ${response.url().slice(0, 120)}`) })
    const shot = async (name: string) => { shots.push({ name: `${size.name}: ${name}`, phone, data: (await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64') }) }

    const response = await page.goto(`${base}/p/${slug}`, { waitUntil: 'load' })
    if (!response?.ok()) { say(`the page answered ${response?.status()}`); continue }
    await page.waitForTimeout(3500)
    await shot('first screen')
    await inspect(page, own, strangers, say, brief)

    const heritage = own.site?.look.layout === 'heritage'
    // One of the four problems, which opens the tool in the right place.
    const card = page.locator('[data-problem]').first()
    if (heritage) {
      const estimate = page.locator('button', { hasText: /Get a Free Estimate|estimate/i }).first()
      if (await estimate.count()) { await estimate.click(); await page.waitForTimeout(1200) }
      if (!(await page.locator('#quote').count())) say('the estimate form is missing')
      await shot('the form')
      const clipping = page.locator('.heritage-archive-open').first()
      if (await clipping.count()) {
        await clipping.scrollIntoViewIfNeeded(); await clipping.click(); await page.waitForTimeout(600)
        if (!(await page.locator('.heritage-lightbox').count())) say('the archival picture did not open')
        await shot('the archive')
        await page.keyboard.press('Escape')
      } else say('the archival pictures are missing')
    } else if (await card.count()) {
      await card.scrollIntoViewIfNeeded(); await page.waitForTimeout(700)
      await shot('problems')
      await card.click(); await page.waitForTimeout(2600)
      await shot('the tool')
      await tryTool(page)
      await page.waitForTimeout(900)
      await shot('after using it')
      const send = page.locator('[data-studio-send]').first()
      if (await send.count()) {
        await send.click(); await page.waitForTimeout(2200)
        await shot('the form')
        if (!(await page.locator('[data-concerns-field]').count())) say('what the customer picked did not reach the form')
      }
    } else say('no problem cards')
    for (const [id, name] of (heritage ? [['story', 'story'], ['recognition', 'recognition'], ['archive', 'archive'], ['services', 'services'], ['areas', 'areas']] : [['services', 'services'], ['about', 'about'], ['before-after', 'before and after'], ['gallery', 'gallery'], ['reviews', 'reviews'], ['visit', 'find us']])) {
      const part = page.locator(`#${id}`).first()
      if (!(await part.count())) continue
      await part.evaluate((node) => node.scrollIntoView({ block: 'start' })); await page.waitForTimeout(1300)
      await shot(name)
    }

    // The offer: closed at first, no price until the end.
    // At the footer the sticky controls move offscreen and the inline offer takes over.
    const hideSticky = own.slug === 'i-m-maid-for-you-royal-palm-beach-fl-v3' || own.slug.startsWith('i-m-maid-for-you-royal-palm-beach-fl-v3-')
    if (hideSticky) await page.locator('[data-elevaris-offer]').last().scrollIntoViewIfNeeded()
    const open = page.locator('button:visible:not([tabindex="-1"])', { hasText: /See how it works|Ver cómo funciona/ }).last()
    if (!(await open.count())) say(hideSticky ? 'the end-of-page offer is missing' : 'the sticky card is missing')
    else if (hideSticky && await page.locator('.fixed.bottom-4, .fixed.inset-x-0.bottom-0').filter({ hasText: /See how it works|Ver cómo funciona/ }).count()) say('the sticky card is still on this preview')
    else {
      await open.click(); await page.waitForTimeout(5200)
      const dialog = page.locator('[role=dialog]')
      if (!(await dialog.count())) say('the demo did not open')
      else if (/\$\s?\d/.test(await dialog.innerText())) say('the price shows before the end of the demo')
      await shot('the demo')
    }
    await context.close()
  }

  const sheet = await app.newPage({ viewport: { width: 1680, height: 900 } })
  const group = (phone: boolean) => shots.filter((item) => item.phone === phone).map((item) => `<figure><figcaption>${item.name}</figcaption><img src="data:image/jpeg;base64,${item.data}"></figure>`).join('')
  for (const name of ['phone', 'laptop']) {
    await sheet.setContent(`<style>body{margin:12px;font:bold 15px Arial;background:#e5e5e5}div{display:grid;gap:12px;grid-template-columns:repeat(${name === 'phone' ? 5 : 2},1fr)}figure{margin:0}img{width:100%;display:block}figcaption{padding:4px 0}</style><div>${group(name === 'phone')}</div>`)
    await sheet.screenshot({ path: join(SHOTS, `${slug}-${name}.png`), fullPage: true })
  }
  await app.close()
  console.log(`Look at both pictures:\n  ${resolve(SHOTS, `${slug}-phone.png`)}\n  ${resolve(SHOTS, `${slug}-laptop.png`)}`)
  if (problems.length) { console.log(`\n${Array.from(new Set(problems)).map((text) => `FIX   ${text}`).join('\n')}`); process.exitCode = 1 }
  else console.log('\nThe page, the tool and the demo work. Whether it reads and looks right is for you to judge from the pictures.')
}

/** The request behind this page, from the file it was made with. */
function briefFor(slug: string): PreviewFile['brief'] {
  for (const name of readdirSync('previews', { recursive: true, encoding: 'utf8' }).filter((item) => item.endsWith('.json'))) {
    const { file } = parsePreviewFile(JSON.parse(readFileSync(join('previews', name), 'utf8').replace(/^\uFEFF/, '')))
    if (file && slug.startsWith(previewSlug(file))) return file.brief
  }
  return undefined
}

async function inspect(page: Page, own: PreviewConfig, strangers: string[], say: (text: string) => void, brief: PreviewFile['brief']) {
  const found = await page.evaluate(() => ({
    title: document.querySelector('h1')?.textContent || '',
    text: document.body.innerText,
    wide: document.documentElement.scrollWidth - window.innerWidth,
    phones: Array.from(document.querySelectorAll('a[href^="tel:"]')).map((link) => link.getAttribute('href') || ''),
    links: Array.from(document.querySelectorAll('a[href^="#"]')).map((link) => link.getAttribute('href') || '').filter((href) => href.length > 1 && !document.getElementById(href.slice(1))),
  }))
  const plain = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
  const headlines = [own.hero?.headline || '', own.site?.languages?.es?.hero.lines.join(' ').replace(/\*/g, '') || '', own.site?.languages?.en?.hero.lines.join(' ').replace(/\*/g, '') || '']
  if (!headlines.some((item) => item && plain(found.title) === plain(item))) say(`the headline reads "${found.title}"`)
  if (found.wide > 1) say(`the page is ${found.wide}px too wide`)
  const digits = own.business.phone.replace(/\D/g, '').slice(-10)
  const ours = PREVIEW_OFFER.contact.phoneHref.replace(/\D/g, '').slice(-10)
  const called = found.phones.map((href) => href.replace(/\D/g, '').slice(-10)).filter((number) => number !== ours)
  if (!called.length || called.some((number) => number !== digits)) say('a call button has the wrong number')
  if (found.links.length) say(`menu links go nowhere: ${Array.from(new Set(found.links)).join(', ')}`)
  for (const name of strangers) if (found.text.includes(name)) say(`another shop’s name is on the page: ${name}`)
  const reads = found.text.toLowerCase()
  for (const wanted of brief?.show || []) if (!reads.includes(wanted.toLowerCase())) say(`the request asks for "${wanted}" and the page never says it`)
  for (const banned of brief?.avoid || []) {
    const at = reads.indexOf(banned.toLowerCase())
    if (at >= 0) say(`the request says to leave out "${banned}", but the page says "${found.text.slice(Math.max(0, at - 30), at + 40).replace(/\s+/g, ' ')}"`)
  }
  const word = /\b(example|placeholder|lorem)\b/i.exec(found.text)
  if (word) say(`the page says "${word[0]}"`)
}

/** Every tool answers to at least one of these. */
async function tryTool(page: Page) {
  const wash = page.locator('[data-wash-all]:visible').first()
  if (await wash.count()) { await wash.click(); await page.waitForTimeout(2400); await page.locator('[data-choice][aria-pressed="false"]:visible').first().click(); return }
  if (await page.locator('[data-tire]').count() || await page.locator('#tire-studio').count()) {
    await page.locator('#tire-studio [data-view="tires"]').click(); await page.waitForTimeout(600)
    await page.locator('[data-tire="fd"]').click(); await page.locator('[data-tire="rd"]').click()
    await page.locator('#tire-studio [data-symptom="shake"]').click()
    return
  }
  const symptom = page.locator('[data-symptom]:visible').first()
  if (await symptom.count()) { await symptom.click(); return }
  const part = page.locator('[data-studio-stage] [data-part="front-bumper"], [data-studio-stage] [data-part="hood"]').first()
  if (await part.count()) await part.dispatchEvent('click')
}

async function remove(slug?: string) {
  if (!slug || !process.argv.includes('--yes')) return fail('Say which slug, and add --yes')
  const { deletePreview, getPreviewBySlug } = await import('@/lib/previews/repo')
  const row = await getPreviewBySlug(slug)
  if (!row || !('site' in row.config && row.config.site)) return fail(`${slug} wasn’t made with this script, so it stays`)
  await deletePreview(slug)
  console.log(`Removed ${slug}`)
}

async function main() {
  const [command, target] = process.argv.slice(2)
  if (command === 'options') return options(target)
  if (command === 'photos') return photos(tradeFrom(target))
  if (command === 'check') { if (!(await check(target)).ok) process.exitCode = 1; return }
  if (command === 'publish') return publish(target)
  if (command === 'look') return look(target)
  if (command === 'remove') return remove(target)
  fail('Use one of: options, photos, check, publish, look, remove')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
