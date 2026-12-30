'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, ArrowUpRight, Check, Copy, ImagePlus, Loader2, Monitor, Smartphone, Sparkles, Trash2, Wand2 } from 'lucide-react'
import type { ShopFacts } from '@/lib/ai/site/facts'
import type { Finding } from '@/lib/previews/site/build'
import { CUT_LOGO } from '@/lib/previews/site/cut-logo'
import type { PreviewFile } from '@/lib/previews/site/spec'
import { logoColors } from '@/lib/previews/site/logo-colors'
import { BASES, FONTS, LAYOUTS, basesFor, fontsFor, lookFromLogo, paletteFrom, type LayoutKey } from '@/lib/previews/site/theme'
import { SPLASH_HEROES, SPLASH_KEYS, SPLASH_LOOKS, SPLASH_PHOTOS, splashFromLogo, splashHeroes, splashKeyOf, type SplashKey } from '@/lib/previews/site/splash'
import { TRADES, TRADE_KEYS, isBright, type TradeKey, type TradePreset } from '@/lib/previews/site/trades'
import { pexels } from '@/lib/previews/specialty/presentation'

interface Work {
  text: string
  facts?: ShopFacts
  file?: PreviewFile
  findings: Finding[]
  /** The AI's last answer, so a wish can build on it. */
  job?: string
  cost: number
  seconds: number
  logoUrl?: string
  /** The strong colors in their logo, most used first. */
  colors?: string[]
  heroUrl?: string
  draft?: string
}
interface Published { url: string; updated: boolean }

/** The page in the colors of the logo. A gray or black logo changes nothing. */
function inLogoColors(file: PreviewFile, colors: string[] = []): PreviewFile {
  const own = isPlayful(file) ? splashFromLogo(colors) : lookFromLogo(colors, !isBright(TRADES[file.trade]))
  if (!own) return file
  return { ...file, look: { ...file.look, brand: own.brand, ...(ownDesign(file) ? {} : { palette: own.palette }) } }
}

const colorsOf = (file: PreviewFile) => file.look.palette || paletteFrom(file.look.brand, !isBright(TRADES[file.trade]))
/** Pages with a big studio of their own keep the colors made for it. */
const ownDesign = (file: PreviewFile) => Boolean(file.truckStudio || file.paintStudio || file.shopStudio || file.edition)

/** The playful page (v2) is for cleaners with a light page. */
const canPlay = (trade: TradeKey) => Boolean((TRADES[trade] as TradePreset).cleaning) && isBright(TRADES[trade])
const isPlayful = (file: PreviewFile) => file.look.layout === 'splash'
const isWall = (id: unknown) => SPLASH_HEROES.some((item) => item.id === id)

/** One of the five color sets, with the photo that belongs to it. */
function inSet(file: PreviewFile, key: SplashKey): PreviewFile {
  const { brand, palette, hero } = SPLASH_LOOKS[key]
  const opens = file.trade === 'cleaning' || isWall(file.hero.photo)
  return { ...file, look: { ...file.look, layout: 'splash', brand, palette }, hero: { ...file.hero, photo: opens ? hero : file.hero.photo } }
}

/** Same words, other design. */
function restyled(file: PreviewFile, playful: boolean, colors?: string[]): PreviewFile {
  if (playful) {
    const next = inSet(file, 'pool')
    return colors?.length ? inLogoColors(next, colors) : next
  }
  const { layout: _layout, ...look } = file.look
  const own = (id?: number) => (SPLASH_PHOTOS.some((item) => item.id === id) ? undefined : id)
  const { photo: about, ...story } = file.about
  return {
    ...file, look, hero: { ...file.hero, photo: isWall(file.hero.photo) ? TRADES[file.trade].heroes[0].id : file.hero.photo },
    about: own(about) ? file.about : story, services: file.services.map(({ photo, ...item }) => (own(photo) ? { ...item, photo } : item)),
  }
}

const EMPTY: Work = { text: '', findings: [], cost: 0, seconds: 0 }
const SAVED = 'elevaris_ops_site'
const ROUNDS = ['Writing the page', 'Reading it like the owner', 'Fixing what the checker refused', 'Fixing the last points']
const PLACEHOLDER = `Paste everything you know. The Google listing is enough:

Name, city and state, address, phone
Stars and number of reviews, hours
What they do, and what they don't do
Google Place ID (starts with ChIJ)`

const box = 'rounded-2xl border border-white/10 bg-[#141216] p-5'
const input = 'w-full rounded-lg border border-white/15 bg-[#0C0B0E] px-3 py-2 text-sm text-white placeholder:text-[#7D7A83] focus:border-[#FF6A55] focus:outline-none'
const quiet = 'inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-white hover:bg-white/5 disabled:opacity-40'
const main = 'inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-5 py-3 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-40'

/** Sets one value deep in the file without touching the rest. */
function put<T>(value: T, path: Array<string | number>, next: unknown): T {
  if (!path.length) return next as T
  const [key, ...rest] = path
  const copy = (Array.isArray(value) ? [...value] : { ...(value as object) }) as Record<string | number, unknown>
  copy[key] = put(copy[key], rest, next)
  if (!rest.length && next === undefined) delete copy[key]
  return copy as T
}

const picture = (file: File) => new Promise<string>((done, fail) => {
  const reader = new FileReader()
  reader.onload = () => done(String(reader.result)); reader.onerror = () => fail(new Error('The picture could not be read'))
  reader.readAsDataURL(file)
})

export function SiteGenerator({ onPublished, onOther }: { onPublished: () => void; onOther: () => void }) {
  const [work, setWork] = useState<Work>(EMPTY)
  const [search, setSearch] = useState(true)
  const [trade, setTrade] = useState<TradeKey | ''>('')
  const [playful, setPlayful] = useState(false)
  const [step, setStep] = useState('')
  const [error, setError] = useState('')
  const [notVehicle, setNotVehicle] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [wish, setWish] = useState('')
  const [size, setSize] = useState<'phone' | 'laptop'>('phone')
  const [version, setVersion] = useState(0)
  const [published, setPublished] = useState<Published | null>(null)
  const [conflict, setConflict] = useState<{ slug: string; handmade: boolean } | null>(null)
  const [copied, setCopied] = useState(false)
  const run = useRef(0)
  const busy = Boolean(step)
  const { file, facts, findings } = work

  // A closed tab must not lose a page that was paid for.
  useEffect(() => {
    try { const saved = localStorage.getItem(SAVED); if (saved) setWork({ ...EMPTY, ...JSON.parse(saved) }) } catch { /* start empty */ }
    const params = new URLSearchParams(window.location.search)
    if (params.get('prospect') || params.get('name')) {
      const lines = [params.get('name'), [params.get('address'), params.get('city'), params.get('state')].filter(Boolean).join(', '), params.get('phone'), params.get('website'), params.get('placeId') ? `Google Place ID ${params.get('placeId')}` : '', params.get('industry'), params.get('description')].filter(Boolean)
      if (lines.length) setWork((current) => ({ ...current, text: lines.join('\n') }))
    }
    const runs = run
    return () => { runs.current++ }
  }, [])
  const keep = (next: Work) => { setWork(next); try { localStorage.setItem(SAVED, JSON.stringify(next)) } catch { /* only this tab */ } }

  async function ask<T>(body: object): Promise<T> {
    const response = await fetch('/api/previews/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const answer = await response.json().catch(() => ({ error: `The server answered ${response.status}` }))
    if (!response.ok) throw new Error(answer.error || `The server answered ${response.status}`)
    return answer
  }

  /** The AI works in the background; this asks every few seconds until it is done. */
  async function until<T extends { pending: boolean }>(body: object, mine: number): Promise<Extract<T, { pending: false }>> {
    let misses = 0
    for (let turn = 0; turn < 200; turn++) {
      if (run.current !== mine) throw new Error('stopped')
      try {
        const answer = await ask<T>(body)
        misses = 0
        if (!answer.pending) return answer as Extract<T, { pending: false }>
      } catch (reason) { if (++misses > 2) throw reason }
      await new Promise((done) => setTimeout(done, 2500))
    }
    throw new Error('The AI took too long. Try again.')
  }

  type Lookup = { pending: true } | { pending: false; cost: number; facts: ShopFacts }
  type Written = { pending: true } | { pending: false; cost: number; file?: PreviewFile; findings: Finding[]; job?: string; round: number }

  async function guard(task: (mine: number) => Promise<void>) {
    const mine = ++run.current
    setError(''); setConflict(null)
    try { await task(mine) } catch (reason) {
      if (run.current === mine) setError(reason instanceof Error ? reason.message : 'Something went wrong')
    } finally { if (run.current === mine) setStep('') }
  }

  /** Follows the rounds of writing and fixing, then puts the result on its draft link. */
  async function follow(first: string, shop: ShopFacts, from: number, base: Work, started: number, mine: number) {
    let next: Work = { ...base, facts: shop }
    let job: string | undefined = first
    let round = from
    while (job) {
      const current: string = job
      setStep(from ? 'Making your change' : ROUNDS[round] || ROUNDS[3])
      const answer = await until<Written>({ step: 'written', job: current, round, facts: shop }, mine)
      next = { ...next, cost: next.cost + answer.cost, findings: answer.findings, file: answer.file || next.file, job: answer.file ? current : next.job }
      round = answer.round; job = answer.job
    }
    next.seconds = base.seconds + Math.round((Date.now() - started) / 1000)
    keep(next)
    if (!next.file) throw new Error('The page could not be put together. Generate it again.')
    await save(next)
  }

  async function save(next: Work) {
    if (!next.file) return
    setStep('Putting it on a draft link')
    const answer = await ask<{ slug?: string; findings: Finding[]; file?: PreviewFile }>({ step: 'draft', file: next.file, logoUrl: next.logoUrl, heroUrl: next.heroUrl })
    keep({ ...next, findings: answer.findings, file: answer.file || next.file, draft: answer.slug || next.draft })
    if (!answer.slug) throw new Error('Some fields are empty or too long. They are marked in red.')
    setDirty(false); setPublished(null); setVersion((value) => value + 1)
  }

  const generate = () => guard(async (mine) => {
    const started = Date.now()
    setPublished(null); setNotVehicle(false)
    setStep(search ? 'Looking the business up' : 'Reading what you pasted')
    const { job } = await ask<{ job: string }>({ step: 'lookup', text: work.text, search })
    const answer = await until<Lookup>({ step: 'looked-up', job, text: work.text }, mine)
    const shop: ShopFacts = { ...answer.facts, ...(trade ? { trade } : {}), ...(work.colors?.length ? { brandColor: work.colors.join(', ') } : {}) }
    if (playful && shop.trade !== 'none' && canPlay(shop.trade)) shop.style = 'playful'
    const base: Work = { ...EMPTY, text: work.text, facts: shop, cost: answer.cost, logoUrl: work.logoUrl, colors: work.colors }
    keep(base)
    if (shop.trade === 'none') { setNotVehicle(true); return }
    if (!shop.name || !shop.phone || !shop.city || !shop.state) throw new Error(`Add this to the text and try again: ${[!shop.name && 'name', !shop.phone && 'phone', !shop.city && 'city', !shop.state && 'state'].filter(Boolean).join(', ')}.`)
    const written = await ask<{ job: string }>({ step: 'write', facts: shop, text: work.text })
    await follow(written.job, shop, 0, base, started, mine)
  })

  const change = () => guard(async (mine) => {
    if (!work.job || !facts || !file) return
    const started = Date.now()
    setStep('Making your change')
    const { job } = await ask<{ job: string }>({ step: 'change', job: work.job, wish, file })
    // The facts on the page may have been corrected by hand, and those stay.
    const { business } = file
    const shop: ShopFacts = { ...facts, name: business.name, city: business.city, state: business.state, phone: business.phone, address: business.address, email: business.email, hours: business.hours, rating: business.rating, reviewCount: business.reviewCount, placeId: business.placeId, profileUrl: business.profileUrl, mobile: Boolean(business.mobile), towns: file.areas, style: isPlayful(file) ? 'playful' : undefined }
    await follow(job, shop, 1, work, started, mine)
    setWish('')
  })

  const publish = (replace = false) => guard(async () => {
    if (dirty) await save(work)
    setStep('Publishing')
    const answer = await ask<{ conflict?: boolean; slug: string; handmade: boolean; url: string; updated: boolean; error?: string; findings?: Finding[] }>({ step: 'publish', file: work.file, logoUrl: work.logoUrl, heroUrl: work.heroUrl, replace })
    if (answer.conflict) { setConflict({ slug: answer.slug, handmade: answer.handmade }); return }
    if (answer.error) { keep({ ...work, findings: answer.findings || work.findings }); throw new Error(answer.error) }
    setPublished({ url: answer.url, updated: answer.updated })
    keep({ ...work, draft: undefined })
    onPublished()
  })

  const upload = (kind: 'logo' | 'hero', chosen?: File) => chosen && guard(async () => {
    setStep('Uploading the picture')
    let data = await picture(chosen)
    // Logos off Facebook sit in a flat square. This takes the square away.
    if (kind === 'logo') {
      try { data = ((await new Function(`return ${CUT_LOGO.replace('SOURCE', () => JSON.stringify(data))}`)()) as { url: string } | null)?.url || data } catch { /* keep it as it is */ }
    }
    if (data.length > 4_000_000) throw new Error('The picture is over 3 MB. Make it smaller first.')
    const { url } = await ask<{ url: string }>({ step: 'image', kind, slug: work.draft?.replace(/-draft$/, '') || 'uploads', data })
    let next: Work = { ...work, [kind === 'logo' ? 'logoUrl' : 'heroUrl']: url }
    if (kind === 'logo') {
      const colors = await logoColors(data).catch(() => [])
      next = { ...next, colors, file: next.file && inLogoColors(next.file, colors) }
    }
    keep(next)
    if (next.file) await save(next)
  })

  const set = (path: Array<string | number>, value: unknown) => {
    if (!file) return
    setWork({ ...work, file: put(file, path, value) }); setDirty(true); setPublished(null)
  }
  const restart = () => { run.current++; setStep(''); setError(''); setNotVehicle(false); setPublished(null); setConflict(null); setDirty(false); keep(EMPTY) }

  const open = findings.filter((item) => item.level === 'fix')
  const hints = findings.filter((item) => item.level === 'warn')
  const at = (where: string) => open.filter((item) => item.where === where).map((item) => item.text)
  const field = (label: string, path: Array<string | number>, options: { long?: boolean; max?: number; optional?: boolean; number?: boolean } = {}) => {
    const value = path.reduce<unknown>((item, key) => (item as Record<string | number, unknown> | undefined)?.[key], file)
    const shown = value === undefined ? '' : String(value)
    const wrong = at(path.join('.'))
    const onChange = (next: string) => set(path, options.number ? (next ? Number(next) : undefined) : options.optional && !next ? undefined : next)
    const props = { value: shown, className: `${input} ${wrong.length ? 'border-red-400/70' : ''}`, 'aria-label': label, disabled: busy }
    return (
      <label className="block" key={path.join('.')}>
        <span className="mb-1 flex justify-between text-xs text-[#A8A5AE]">{label}{options.max && <span className={shown.length > options.max ? 'text-red-300' : ''}>{shown.length}/{options.max}</span>}</span>
        {options.long ? <textarea {...props} rows={3} onChange={(event) => onChange(event.target.value)} /> : <input {...props} type={options.number ? 'number' : 'text'} step="any" onChange={(event) => onChange(event.target.value)} />}
        {wrong.map((item) => <span key={item} className="mt-1 block text-xs text-red-300">{item}</span>)}
      </label>
    )
  }
  const group = (title: string, children: ReactNode, wrong = false, start = false) => (
    <details className={box} open={start || wrong || undefined}>
      <summary className="cursor-pointer text-sm font-semibold text-white">{title}{wrong && <span className="ml-2 text-xs font-medium text-red-300">needs a fix</span>}</summary>
      <div className="mt-4 space-y-3">{children}</div>
    </details>
  )
  const wrongIn = (...names: string[]) => open.some((item) => names.some((name) => item.where === name || item.where.startsWith(`${name}.`)))
  const usable = (what: string): 'address' | 'hours' | 'email' | undefined => (what === 'address' || what === 'hours' || what === 'email' ? what : undefined)
  const preset = file && TRADES[file.trade]

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] xl:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
      <div className="min-w-0 space-y-4">
        <div className={box}>
          <textarea value={work.text} disabled={busy} onChange={(event) => setWork({ ...work, text: event.target.value })} rows={file ? 4 : 11} placeholder={PLACEHOLDER} aria-label="What you know about the business" className={input} />
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-[#CFCDD4]">
            <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={search} disabled={busy} onChange={(event) => setSearch(event.target.checked)} className="h-4 w-4 accent-[#FF6A55]" />Look them up online</label>
            <label className="flex items-center gap-2">Trade
              <select value={trade} disabled={busy} onChange={(event) => setTrade(event.target.value as TradeKey | '')} className="max-w-[220px] rounded-lg border border-white/15 bg-[#0C0B0E] px-2 py-1.5 text-sm text-white">
                <option value="">Pick it for me</option>
                {([['Cleaning', true], ['Vehicles and machines', false]] as const).map(([name, cleans]) => (
                  <optgroup key={name} label={name}>{TRADE_KEYS.filter((key) => Boolean((TRADES[key] as TradePreset).cleaning) === cleans).map((key) => <option key={key} value={key}>{TRADES[key].label}</option>)}</optgroup>
                ))}
              </select>
            </label>
            {(!trade || canPlay(trade)) && <label className="flex items-center gap-2">Cleaner design
              <select value={playful ? 'playful' : ''} disabled={busy} onChange={(event) => setPlayful(event.target.value === 'playful')} className="rounded-lg border border-white/15 bg-[#0C0B0E] px-2 py-1.5 text-sm text-white">
                <option value="">Classic</option><option value="playful">Playful (v2)</option>
              </select>
            </label>}
            <label className={`${quiet} cursor-pointer`}><ImagePlus className="h-4 w-4" />{work.logoUrl ? 'Change logo' : 'Add their logo'}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(event) => { upload('logo', event.target.files?.[0]); event.target.value = '' }} />
            </label>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {work.logoUrl && <span className="flex items-center gap-2"><img src={work.logoUrl} alt="Their logo" className="h-9 max-w-[120px] rounded bg-[#2A2830] object-contain p-1" /><button type="button" className="text-xs underline" disabled={busy} onClick={() => { keep({ ...work, logoUrl: undefined, colors: undefined }); setDirty(true) }}>Remove</button></span>}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className={main} disabled={busy || work.text.trim().length < 20} onClick={generate}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{file ? 'Generate again' : 'Generate the website'}
            </button>
            {(file || work.text) && !busy && <button type="button" className={quiet} onClick={restart}>Start a new one</button>}
            {busy && <button type="button" className={quiet} onClick={() => { run.current++; setStep('') }}>Stop</button>}
            <span role="status" className="text-sm text-[#CFCDD4]">{step ? `${step}…` : work.seconds ? `Took ${work.seconds} s and about $${work.cost.toFixed(2)}` : ''}</span>
          </div>
          {error && <p role="alert" className="mt-3 flex gap-2 rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
          {notVehicle && <p role="alert" className="mt-3 rounded-lg border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-100">This doesn’t look like a vehicle, machine or cleaning business. <button type="button" className="font-semibold underline" onClick={onOther}>Use the older generator</button>, or pick the trade above if that’s wrong.</p>}
        </div>

        {facts && !notVehicle && (facts.online.length > 0 || facts.conflicts.length > 0 || facts.notes.length > 0) && (
          <div className={box}>
            <h3 className="text-sm font-semibold text-white">Found online</h3>
            <p className="mt-1 text-xs text-[#A8A5AE]">Not on the page unless you use it. Open the link and check first.</p>
            <ul className="mt-3 space-y-2 text-sm text-[#CFCDD4]">
              {[...facts.notes, ...facts.conflicts].map((item) => <li key={item} className="text-amber-200">{item}</li>)}
              {facts.online.map((item) => {
                const target = usable(item.what)
                return (
                  <li key={item.what + item.value} className="flex items-start justify-between gap-3">
                    <span className="min-w-0"><span className="text-[#A8A5AE]">{item.what}</span> {item.value} <a href={item.source} target="_blank" rel="noreferrer" className="whitespace-nowrap text-[#FF9A8A] underline">source</a></span>
                    {target && file && !file.business[target] && <button type="button" className={`${quiet} shrink-0 py-1`} disabled={busy} onClick={() => set(['business', target], item.value)}>Use</button>}
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {file && preset && (
          <>
            {(open.length > 0 || hints.length > 0) && (
              <div className={box}>
                {open.length > 0 && <><h3 className="text-sm font-semibold text-red-300">Fix before publishing</h3><ul className="mt-2 space-y-1 text-sm text-[#CFCDD4]">{open.map((item) => <li key={item.where + item.text}><b className="font-medium text-white">{item.where}</b> {item.text}</li>)}</ul></>}
                {hints.length > 0 && <details className={open.length ? 'mt-3' : ''}><summary className="cursor-pointer text-sm text-[#CFCDD4]">{hints.length} {hints.length === 1 ? 'thing' : 'things'} that would make it better</summary><ul className="mt-2 space-y-1 text-sm text-[#A8A5AE]">{hints.map((item) => <li key={item.where + item.text}>{item.text}</li>)}</ul></details>}
              </div>
            )}
            <div className={box}>
              <label className="text-sm font-semibold text-white" htmlFor="site-wish">Ask for a change</label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input id="site-wish" value={wish} disabled={busy} onChange={(event) => setWish(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && wish.trim().length > 2 && !busy) change() }} placeholder="Make the headline about Sundays" className={input} />
                <button type="button" className={`${quiet} shrink-0`} disabled={busy || wish.trim().length < 3 || !work.job} onClick={change}><Wand2 className="h-4 w-4" />Change it</button>
              </div>
            </div>
            {group('First screen', <>
              {file.hero.lines.map((_, index) => field(`Headline, line ${index + 1}${index ? '' : ' (stars give the color)'}`, ['hero', 'lines', index], { max: 26 }))}
              {at('hero.lines').map((item) => <p key={item} className="text-xs text-red-300">{item}</p>)}
              {field('Text under it', ['hero', 'text'], { long: true, max: 200 })}
              {field('Button', ['hero', 'button'], { max: 24, optional: true })}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {(isPlayful(file) ? splashHeroes(file.trade, preset.heroes) : preset.heroes).map((photo) => (
                  <button key={photo.id} type="button" title={photo.label} aria-label={photo.label} aria-pressed={!work.heroUrl && file.hero.photo === photo.id} disabled={busy} onClick={() => { setWork({ ...work, heroUrl: undefined, file: put(file, ['hero', 'photo'], photo.id) }); setDirty(true) }} className={`overflow-hidden rounded-lg border-2 ${!work.heroUrl && file.hero.photo === photo.id ? 'border-[#FF6A55]' : 'border-transparent'}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={pexels(photo.id, 240)} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                  </button>
                ))}
              </div>
              <label className={`${quiet} cursor-pointer`}><ImagePlus className="h-4 w-4" />{work.heroUrl ? 'Their own photo is used. Change it' : 'Use their own photo'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(event) => { upload('hero', event.target.files?.[0]); event.target.value = '' }} />
              </label>
            </>, wrongIn('hero'), true)}
            {group('Colors and letters', <div className="grid gap-3 sm:grid-cols-3">
              {canPlay(file.trade) && <div className="sm:col-span-3">
                <div className="flex gap-2" role="group" aria-label="Design">
                  {([['Classic', false], ['Playful (v2)', true]] as const).map(([label, on]) => <button key={label} type="button" aria-pressed={isPlayful(file) === on} disabled={busy} onClick={() => { if (isPlayful(file) === on) return; setWork({ ...work, file: restyled(file, on, work.colors) }); setDirty(true); setPublished(null) }} className={`${quiet} ${isPlayful(file) === on ? 'border-[#FF6A55] bg-white/10' : ''}`}>{label}</button>)}
                </div>
                {isPlayful(file) && <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Color set">
                  {SPLASH_KEYS.map((key) => { const { name, mood, brand, palette } = SPLASH_LOOKS[key]; const on = splashKeyOf(file.look.palette) === key; return <button key={key} type="button" title={mood} aria-pressed={on} disabled={busy} onClick={() => { setWork({ ...work, file: inSet(file, key) }); setDirty(true); setPublished(null) }} className={`${quiet} ${on ? 'border-[#FF6A55] bg-white/10' : ''}`}><span aria-hidden className="flex -space-x-1">{[palette.block, palette.pop, brand].map((color) => <span key={color} style={{ background: color }} className="h-4 w-4 rounded-full" />)}</span>{name}</button> })}
                </div>}
              </div>}
              <label className="block text-xs text-[#A8A5AE]">{ownDesign(file) ? 'Main color' : 'Buttons'}<input type="color" value={file.look.brand} disabled={busy} onChange={(event) => set(['look', 'brand'], event.target.value)} className="mt-1 h-10 w-full cursor-pointer rounded-lg border border-white/15 bg-[#0C0B0E]" /></label>
              {!ownDesign(file) && ([['block', 'Big color field'], ['pop', 'Second color field'], ['paper', 'Page']] as const).map(([key, label]) => <label key={key} className="block text-xs text-[#A8A5AE]">{label}<input type="color" value={colorsOf(file)[key]} disabled={busy} onChange={(event) => set(['look', 'palette'], { ...colorsOf(file), [key]: event.target.value })} className="mt-1 h-10 w-full cursor-pointer rounded-lg border border-white/15 bg-[#0C0B0E]" />{at(`look.palette.${key}`).map((item) => <span key={item} className="mt-1 block text-red-300">{item}</span>)}</label>)}
              {preset.cleaning && !isPlayful(file) && <label className="block text-xs text-[#A8A5AE]">First screen<select value={file.look.layout || ''} disabled={busy} onChange={(event) => set(['look', 'layout'], (event.target.value || undefined) as LayoutKey | undefined)} className={`${input} mt-1`}><option value="">picked for you</option>{Object.entries(LAYOUTS).map(([key, mood]) => <option key={key} value={key}>{key}: {mood}</option>)}</select></label>}
              {!file.look.palette && !isBright(preset) && <label className="block text-xs text-[#A8A5AE]">Background<select value={file.look.base} disabled={busy} onChange={(event) => set(['look', 'base'], event.target.value)} className={`${input} mt-1`}>{basesFor(isBright(preset)).map((key) => <option key={key} value={key}>{key}: {BASES[key].mood}</option>)}</select></label>}
              <label className="block text-xs text-[#A8A5AE]">Letters<select value={file.look.font} disabled={busy} onChange={(event) => set(['look', 'font'], event.target.value)} className={`${input} mt-1`}>{fontsFor(isBright(preset)).map((key) => <option key={key} value={key}>{key}: {FONTS[key].mood}</option>)}</select></label>
              {Boolean(work.colors?.length) && <button type="button" disabled={busy} onClick={() => { setWork({ ...work, file: inLogoColors(file, work.colors) }); setDirty(true); setPublished(null) }} className={`${quiet} self-end`}>{work.colors!.map((item) => <span key={item} style={{ background: item }} className="h-4 w-4 rounded-full" />)}Use the logo’s colors</button>}
              {at('look.palette').map((item) => <p key={item} className="text-xs text-red-300 sm:col-span-3">{item}</p>)}
              {at('look').map((item) => <p key={item} className="text-xs text-red-300 sm:col-span-3">{item}</p>)}
            </div>, wrongIn('look'))}
            {group('Business facts', <div className="grid gap-3 sm:grid-cols-2">
              {field('Name', ['business', 'name'], { max: 60 })}{field('Phone', ['business', 'phone'])}{field('Address', ['business', 'address'], { optional: true })}{field('Hours', ['business', 'hours'], { optional: true })}
              {field('Google stars', ['business', 'rating'], { number: true })}{field('Number of reviews', ['business', 'reviewCount'], { number: true })}{field('Google Place ID', ['business', 'placeId'], { optional: true })}{field('Email', ['business', 'email'], { optional: true })}
              <label className="flex items-center gap-2 text-sm text-[#CFCDD4]"><input type="checkbox" checked={Boolean(file.business.mobile)} disabled={busy} onChange={(event) => set(['business', 'mobile'], event.target.checked || undefined)} className="h-4 w-4 accent-[#FF6A55]" />They drive to the customer</label>
              <label className="block text-xs text-[#A8A5AE] sm:col-span-2">Towns, with commas<input value={file.areas.join(',')} disabled={busy} onChange={(event) => set(['areas'], event.target.value.split(','))} onBlur={() => set(['areas'], file.areas.map((item) => item.trim()).filter(Boolean))} className={`${input} mt-1`} /></label>
            </div>, wrongIn('business', 'areas'))}
            {group('Services', file.services.map((_, index) => (
              <div key={index} className="space-y-2 border-b border-white/10 pb-3 last:border-0">
                <div className="flex items-end gap-2"><div className="flex-1">{field(`Service ${index + 1}`, ['services', index, 'name'], { max: 34 })}</div>
                  <button type="button" className={quiet} aria-label={`Remove service ${index + 1}`} disabled={busy || file.services.length <= 4} onClick={() => set(['services'], file.services.filter((_item, other) => other !== index))}><Trash2 className="h-4 w-4" /></button></div>
                {field('Text', ['services', index, 'text'], { long: true, max: 170 })}
              </div>
            )), wrongIn('services'))}
            {group('What customers say', file.problems.map((_, index) => field(`Problem ${index + 1}`, ['problems', index, 'says'], { max: 52 })), wrongIn('problems'))}
            {group('About, facts and closing', <>
              {[0, 1].map((index) => field(`About title, part ${index + 1}`, ['about', 'title', index], { max: 28 }))}
              {file.about.text.map((_, index) => field(`About, paragraph ${index + 1}`, ['about', 'text', index], { long: true, max: 420 }))}
              {file.facts.map((_, index) => field(`Fact ${index + 1}`, ['facts', index], { max: 34 }))}
              {field('Last headline', ['closing'], { max: 44 })}{field('Footer line', ['slogan'], { max: 70 })}
            </>, wrongIn('about', 'facts', 'closing', 'slogan'))}
            {group('Messages in the demo', <>{field('A customer writes', ['demo', 'request'], { max: 90 })}{field('The shop texts back', ['demo', 'question'], { max: 70 })}{field('The customer answers', ['demo', 'reply'], { max: 100 })}</>, wrongIn('demo'))}
          </>
        )}
      </div>

      <div className="h-fit min-w-0 lg:sticky lg:top-6">
        <div className={box}>
          {work.draft && file ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1" role="group" aria-label="Screen size">
                  <button type="button" aria-pressed={size === 'phone'} className={`${quiet} ${size === 'phone' ? 'bg-white/10' : ''}`} onClick={() => setSize('phone')}><Smartphone className="h-4 w-4" />Phone</button>
                  <button type="button" aria-pressed={size === 'laptop'} className={`${quiet} ${size === 'laptop' ? 'bg-white/10' : ''}`} onClick={() => setSize('laptop')}><Monitor className="h-4 w-4" />Laptop</button>
                </div>
                <a href={`/p/${work.draft}`} target="_blank" rel="noreferrer" className={quiet}>Open <ArrowUpRight className="h-4 w-4" /></a>
              </div>
              <Frame src={`/p/${work.draft}?v=${version}`} phone={size === 'phone'} />
              {dirty && <button type="button" className={`${quiet} mt-4 w-full`} disabled={busy} onClick={() => guard(() => save(work))}>Save my changes and show them</button>}
              <button type="button" className={`${main} mt-3 w-full`} disabled={busy || (open.length > 0 && !dirty)} onClick={() => publish()}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Publish</button>
              <p className="mt-2 text-center text-xs text-[#A8A5AE]">Use the tool and open the demo once before you send the link.</p>
              {conflict && (
                <div role="alert" className="mt-3 rounded-lg border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-100">
                  <p>{conflict.handmade ? 'This business already has a preview with an older or hand-made design. Replacing it can’t be undone.' : 'This business already has a preview. The link and its numbers stay the same.'} <a className="underline" href={`/p/${conflict.slug}`} target="_blank" rel="noreferrer">Look at it</a></p>
                  <div className="mt-3 flex gap-2"><button type="button" className={quiet} disabled={busy} onClick={() => publish(true)}>Replace it</button><button type="button" className={quiet} onClick={() => setConflict(null)}>Keep the old one</button></div>
                </div>
              )}
            </>
          ) : published ? (
            <div className="py-8 text-center">
              <Check className="mx-auto h-8 w-8 text-green-400" />
              <p className="mt-3 font-semibold text-white">{published.updated ? 'Updated' : 'Published'}</p>
              <a href={published.url} target="_blank" rel="noreferrer" className="mt-2 block break-all text-sm text-[#FF9A8A] underline">{published.url}</a>
              <button type="button" className={`${main} mt-5`} onClick={() => { navigator.clipboard.writeText(published.url); setCopied(true); setTimeout(() => setCopied(false), 2000) }}><Copy className="h-4 w-4" />{copied ? 'Copied' : 'Copy the link'}</button>
            </div>
          ) : (
            <div className="py-16 text-center text-sm text-[#A8A5AE]">{busy ? `${step}…` : 'The website shows up here as a draft. Nobody sees it until you publish.'}
              {file && !busy && <button type="button" className={`${quiet} mt-4 w-full`} onClick={() => guard(() => save(work))}>Show it as a draft</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** The real page at its real width, made smaller to fit the column. */
function Frame({ src, phone }: { src: string; phone: boolean }) {
  const holder = useRef<HTMLDivElement>(null)
  const [space, setSpace] = useState(0)
  useEffect(() => {
    if (!holder.current) return
    const watcher = new ResizeObserver(([entry]) => setSpace(entry.contentRect.width))
    watcher.observe(holder.current)
    return () => watcher.disconnect()
  }, [])
  const width = phone ? 390 : 1366
  const height = phone ? 760 : 860
  const scale = Math.min(1, space / width)
  return (
    <div ref={holder} className="mt-4 w-full overflow-hidden" style={{ height: height * scale }}>
      {space > 0 && <iframe key={src + phone} src={src} title="Draft of the website" className="origin-top-left rounded-xl border-0 bg-white" style={{ width, height, transform: `translateX(${Math.max(0, (space - width * scale) / 2)}px) scale(${scale})` }} />}
    </div>
  )
}
