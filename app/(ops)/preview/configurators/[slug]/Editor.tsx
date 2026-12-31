'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { checkBusiness, type Campaign, type FenceBusiness, type PagesMode, type PricingMode } from '@/lib/fence/business'
import { FAMILIES, GATE_KINDS, GATES, STYLE_IDS, styleName, STYLES, type FinishId, type GateKind, type HeightFt, type StyleId } from '@/lib/fence/catalog'
import { offeredGates, offeredStyle, plainDesign, type Look } from '@/lib/fence/design'
import type { Setting } from '@/lib/fence/server/readiness'
import { noticeProblem, withMode, withoutUnoffered } from '@/lib/fence/server/templates'
import { publishProblems, readSettings, type FenceSettings, type Office } from '@/lib/fence/settings'
import { quiet, Section, soft, strong } from '../../ai-chat/ui'
import { publish, saveSettings } from '../actions'
import { Copy } from '../buttons'
import { Chips, List, Num, Pick, Switch, Text } from './fields'
import { Prices } from './Prices'
import { Sandbox } from './Sandbox'

interface Props {
  company: { slug: string; name: string; mode: string; status: string; draft_id: string | null; published_id: string | null }
  initial: FenceSettings; draft: number | null; published: number | null; settingsReady: Setting[]; fictional: boolean; site: string
}
const SECTIONS = [['pages', 'Page and campaigns'], ['business', 'Business'], ['look', 'Look'], ['products', 'Products'], ['features', 'Features'], ['prices', 'Prices'], ['delivery', 'Delivery'], ['privacy', 'Privacy and limits'], ['embed', 'Embed']] as const
type SectionId = (typeof SECTIONS)[number][0]

/** Which part of the page a problem from the schema belongs to. */
function placeOf(path: string): SectionId {
  if (/^site → (pages|mainSite|landing|campaigns|ads|nextStep)/.test(path)) return 'pages'
  if (/^office → rates|^site → pricing/.test(path)) return 'prices'
  if (/^office → delivery/.test(path)) return 'delivery'
  if (/^office → (privacy|limits)/.test(path)) return 'privacy'
  if (/^office → embedHosts/.test(path)) return 'embed'
  if (/^site → (brand|hero |logo|wordmark|heroLooks|gallery)/.test(path)) return 'look'
  if (/^site → (styles|offers|gates|extras|example)/.test(path)) return 'products'
  return 'business'
}

function problemsOf(settings: FenceSettings): Partial<Record<SectionId, string[]>> {
  const found: Partial<Record<SectionId, string[]>> = {}
  const add = (section: SectionId, text: string) => { (found[section] ??= []).push(text) }
  const read = readSettings(settings)
  if (!read.ok) for (const problem of read.problems) add(placeOf(problem), problem.replace(/^(site|office) → /, '').replace(/ → (\d+)/g, (_, i) => ` ${Number(i) + 1}`).replace(/ → /g, ', '))
  else {
    const products = checkBusiness(settings.site), notice = noticeProblem(settings.site)
    if (notice) add('business', notice)
    for (const problem of publishProblems(settings)) add(/campaign/i.test(problem) ? 'pages' : products.includes(problem) ? 'products' : /price|rates|request-only/i.test(problem) ? 'prices' : 'delivery', problem)
  }
  return found
}

export function Editor({ company, initial, draft, published, settingsReady, fictional, site: address }: Props) {
  const router = useRouter()
  const [now, setNow] = useState(initial)
  // What the server has. A save moves it on, so typing can go on while the page catches up.
  const [kept, setKept] = useState({ id: company.draft_id, settings: initial })
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)
  const { site, office } = now
  const dirty = useMemo(() => JSON.stringify(now) !== JSON.stringify(kept.settings), [now, kept])
  const problems = useMemo(() => problemsOf(now), [now])
  const count = Object.values(problems).reduce((sum, list) => sum + list.length, 0)
  const setSite = (patch: Partial<FenceBusiness>) => { setMessage(null); setNow((old) => ({ ...old, site: { ...old.site, ...patch } })) }
  const setAds = (patch: Partial<NonNullable<FenceBusiness['ads']>>) => setSite({ ads: { on: false, ...site.ads, ...patch } })
  const setOffice = (patch: Partial<Office>) => { setMessage(null); setNow((old) => ({ ...old, office: { ...old.office, ...patch } })) }

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const save = async (andPublish: boolean) => {
    setBusy(true); setAsking(false); setMessage({ text: 'Saving' })
    try {
      let version = kept.id
      if (dirty || !version) {
        const saved = await saveSettings(company.slug, { settings: now, base: kept.id })
        if (!saved.ok) return setMessage({ text: saved.error, bad: true })
        version = saved.version
        setKept({ id: version, settings: now })
      }
      if (andPublish) {
        const answer = await publish(company.slug, version)
        if (!answer.ok) return setMessage({ text: answer.error, bad: true })
        if (answer.problems.length) return setMessage({ text: answer.problems.join(' '), bad: true })
      }
      setMessage({ text: andPublish ? 'Published' : 'Draft saved' })
      router.refresh()
    } catch { setMessage({ text: 'That did not work. Your changes are still here.', bad: true }) } finally { setBusy(false) }
  }

  const Problems = ({ of }: { of: SectionId }) => (problems[of]?.length ? <ul role="alert" className="mb-4 grid gap-1 rounded-lg border border-[#FF6A55]/50 p-3 text-sm text-[#FF8F7E]">{problems[of]!.map((text) => <li key={text} className="break-words">{text}</li>)}</ul> : null)
  const unpublished = kept.id !== company.published_id
  const status = message?.text ?? (dirty ? 'Not saved yet' : company.status === 'live' ? (unpublished ? `Version ${draft} is a draft. The public page shows ${published ? `version ${published}` : 'the settings from the code'}.` : published ? `Version ${published} is live` : 'The settings from the code are live') : `Version ${draft ?? 1}, only visible here`)

  return (
    <>
      <nav aria-label="Sections" className="-mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm text-[#B4B1BB] hover:bg-white/5 hover:text-white">{label}{problems[id] ? <span className="ml-1.5 text-[#FF8F7E]" aria-label="has problems">{problems[id]!.length}</span> : null}</a>)}
      </nav>

      <div id="pages" className="scroll-mt-24"><Section title="Page and campaigns" hint="What homeowners open, and what an ad or a button on another website leads to.">
        <Problems of="pages" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Pick name="What they get" value={site.pages ?? 'website'} options={[['landing', 'Fence designer next to their own website'], ['website', 'A full website with the designer'], ['both', 'Both']] as [PagesMode, string][]} onChange={(pages) => setSite({ pages })} />
          <Text name="Their own website" value={site.mainSite} max={300} placeholder="https://www.example.com" onChange={(mainSite) => setSite({ mainSite: mainSite.trim() || undefined })} hint={fictional ? 'A made-up company leads to a made-up website.' : 'The logo and “Back to” lead there from every step.'} />
        </div>
        {(site.pages ?? 'website') === 'website' ? null : <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Text name="Title" value={site.landing?.title} max={90} onChange={(title) => setSite({ landing: title || site.landing?.text ? { text: '', ...site.landing, title } : undefined })} hint="Empty means the standard words." />
            <Text name="Text under it" value={site.landing?.text} onChange={(text) => setSite({ landing: text || site.landing?.title ? { title: '', ...site.landing, text } : undefined })} />
          </div>
          <div className="mt-6 border-t border-white/10 pt-4"><List title="Campaigns" hint="The same page with other words and another fence to start with. One for each ad or button." items={site.campaigns ?? []} most={12} blank={() => ({ slug: '', title: '', text: '', look: { design: site.example, gates: [] } }) as Campaign} onChange={(campaigns) => setSite({ campaigns: campaigns.length ? campaigns : undefined })}>{(item, change) => <>
            <div className="grid gap-3 sm:grid-cols-2"><Text name="End of the address" value={item.slug} max={40} placeholder="vinyl-privacy" onChange={(slug) => change({ slug: slug.toLowerCase().replace(/[^a-z0-9]+/g, '-') })} hint={`/design/${company.slug}/${item.slug || 'vinyl-privacy'}`} /><Text name="Title" value={item.title} max={80} onChange={(title) => change({ title })} /></div>
            <Text name="Text under it" value={item.text} onChange={(text) => change({ text })} />
            <LookFields site={site} look={item.look} onChange={(look) => change({ look })} />
            <Text name="Main button" value={item.action} max={40} placeholder="Request an estimate" onChange={(action) => change({ action: action || undefined })} hint="Optional" />
            <details><summary className="cursor-pointer text-sm">Examples on this page</summary><div className="mt-3"><List title="Examples" hint="Without any, the page takes the company’s own examples of the same material." items={item.gallery ?? []} most={3} blank={() => ({ title: '', text: '', look: item.look })} onChange={(gallery) => change({ gallery: gallery.length ? gallery : undefined })}>{(entry, set) => <><div className="grid gap-3 sm:grid-cols-2"><Text name="Title" value={entry.title} max={80} onChange={(title) => set({ title })} /><Text name="Text" value={entry.text} max={160} onChange={(text) => set({ text })} /></div><LookFields site={site} look={entry.look} onChange={(look) => set({ look })} /></>}</List></div></details>
            {!dirty && item.slug ? <a className={`${quiet} justify-self-start`} href={`/preview/configurators/${company.slug}/draft?campaign=${item.slug}`} target="_blank" rel="noreferrer">Preview this campaign</a> : null}
          </>}</List></div>
        </>}
        <div className="mt-6 border-t border-white/10 pt-4"><Text long name="What happens after a request" value={site.nextStep} max={240} placeholder="We call you within one business day to set up a visit." onChange={(nextStep) => setSite({ nextStep: nextStep || undefined })} hint="Homeowners read this as a promise. Only what the company really does. Empty means that nothing is promised." /></div>
        <details className="mt-5 border-t border-white/10 pt-4"><summary className="cursor-pointer text-sm font-semibold">Ad measurement, {site.ads?.on ? 'on' : 'off'}</summary><div className="mt-4 grid gap-4 sm:grid-cols-2">
          <p className={`sm:col-span-2 ${soft}`}>Tells Google Ads or Meta that a real request was saved. Nothing else and no personal details. It also needs FENCE_ADS on the server, a live company and a yes from the visitor.</p>
          <div className="sm:col-span-2"><Switch name="Measure real requests" on={site.ads?.on ?? false} onChange={(on) => setSite({ ads: { ...site.ads, on } })} /></div>
          <Text name="Google conversion ID" value={site.ads?.google?.id} max={20} placeholder="AW-123456789" onChange={(id) => setAds({ google: id || site.ads?.google?.label ? { label: '', ...site.ads?.google, id } : undefined })} />
          <Text name="Google conversion label" value={site.ads?.google?.label} max={40} onChange={(label) => setAds({ google: label || site.ads?.google?.id ? { id: '', ...site.ads?.google, label } : undefined })} />
          <Text name="Meta pixel" value={site.ads?.meta?.pixel} max={20} placeholder="1234567890" onChange={(pixel) => setAds({ meta: pixel ? { pixel } : undefined })} />
        </div></details>
        {!dirty && site.pages !== 'website' && site.pages ? <a className={`${quiet} mt-5 inline-block`} href={`/preview/configurators/${company.slug}/draft?page=landing`} target="_blank" rel="noreferrer">Preview the landing page</a> : null}
      </Section></div>

      <div id="business" className="scroll-mt-24"><Section title="Business" hint="Only what the company confirmed. Empty parts are left out of the page.">
        <Problems of="business" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Text name="Company name" value={site.name} max={120} onChange={(name) => setSite({ name })} />
          <Text name="Area" value={site.area} max={120} onChange={(area) => setSite({ area })} />
          <Pick name="Mode" value={site.mode} disabled={fictional} options={[['demo', 'Demo: sends nothing'], ['live', 'Live: takes real requests']]} onChange={(mode) => setSite(withMode(site, mode))} hint={fictional ? 'This company is made up, so it always stays a demo.' : 'Nothing in a link can change this. Only publishing does.'} />
          <Text name="Line above the header" value={site.notice} max={120} onChange={(notice) => setSite({ notice })} hint="A demo has to say what it is." />
          <Text name="Phone" type="tel" value={site.phone} max={40} onChange={(phone) => setSite({ phone: phone || undefined })} />
          <Text name="Email" type="email" value={site.email} onChange={(email) => setSite({ email: email || undefined })} />
          <Text name="Address" value={site.address} onChange={(value) => setSite({ address: value || undefined })} />
          <Text name="License" value={site.license} max={120} onChange={(license) => setSite({ license: license || undefined })} hint="Only with a number you have checked." />
          <Text name="Insurance" value={site.insurance} onChange={(insurance) => setSite({ insurance: insurance || undefined })} />
          <Text name="Financing" value={site.financing} max={400} onChange={(financing) => setSite({ financing: financing || undefined })} />
          <Text name="Service areas" value={site.serviceAreas?.join(', ')} max={2000} onChange={(value) => setSite({ serviceAreas: value ? value.split(/,\s?/) : undefined })} hint="Separate them with commas." />
        </div>
        <details className="mt-5 border-t border-white/10 pt-4"><summary className="cursor-pointer text-sm font-semibold">Texts on the homepage</summary><div className="mt-4 grid gap-6">
          <List title="Services" items={site.services} most={8} blank={() => ({ title: '', text: '' })} onChange={(services) => setSite({ services })}>{(item, change) => <><Text name="Title" value={item.title} max={80} onChange={(title) => change({ title })} /><Text long name="Text" value={item.text} max={400} onChange={(text) => change({ text })} /></>}</List>
          <List title="Steps" items={site.process} most={8} blank={() => ({ title: '', text: '' })} onChange={(process) => setSite({ process })}>{(item, change) => <><Text name="Title" value={item.title} max={80} onChange={(title) => change({ title })} /><Text long name="Text" value={item.text} max={400} onChange={(text) => change({ text })} /></>}</List>
          <List title="Questions" items={site.faq} most={16} blank={() => ({ question: '', answer: '' })} onChange={(faq) => setSite({ faq })}>{(item, change) => <><Text name="Question" value={item.question} max={160} onChange={(question) => change({ question })} /><Text long name="Answer" value={item.answer} max={800} onChange={(answer) => change({ answer })} /></>}</List>
          <List title="Commercial work" items={site.commercial ? [site.commercial] : []} most={1} blank={() => ({ title: '', text: '' })} onChange={([commercial]) => setSite({ commercial })}>{(item, change) => <><Text name="Title" value={item.title} max={80} onChange={(title) => change({ title })} /><Text long name="Text" value={item.text} max={400} onChange={(text) => change({ text })} /></>}</List>
          <List title="About the company" items={site.story ? [site.story] : []} most={1} blank={(): NonNullable<FenceBusiness['story']> => ({ title: '', text: '' })} onChange={([story]) => setSite({ story })}>{(item, change) => <><Text name="Title" value={item.title} max={120} onChange={(title) => change({ title })} /><Text long name="Text" value={item.text} max={1200} onChange={(text) => change({ text })} /><Photo value={item.photo} onChange={(photo) => change({ photo })} /></>}</List>
          <List title="Reviews" hint="Real ones, word for word, with where they come from." items={site.reviews ?? []} most={12} blank={(): NonNullable<FenceBusiness['reviews']>[number] => ({ quote: '', name: '', source: '' })} onChange={(reviews) => setSite({ reviews: reviews.length ? reviews : undefined })}>{(item, change) => <><Text long name="Quote" value={item.quote} max={600} onChange={(quote) => change({ quote })} /><div className="grid gap-3 sm:grid-cols-3"><Text name="Name" value={item.name} max={80} onChange={(name) => change({ name })} /><Text name="Source" value={item.source} max={80} onChange={(source) => change({ source })} /><Text name="Link" value={item.url} max={500} onChange={(url) => change({ url: url || undefined })} /></div></>}</List>
          <List title="Finished projects" hint="Only the company’s own photos, with its permission. Pictures from the designer don’t belong here." items={site.projects ?? []} most={24} blank={() => ({ title: '', place: '', photo: { src: '', alt: '' } })} onChange={(projects) => setSite({ projects: projects.length ? projects : undefined })}>{(item, change) => <><div className="grid gap-3 sm:grid-cols-2"><Text name="Title" value={item.title} max={120} onChange={(title) => change({ title })} /><Text name="Place" value={item.place} max={80} onChange={(place) => change({ place })} /></div><Photo value={item.photo} onChange={(photo) => change({ photo: photo ?? { src: '', alt: '' } })} /></>}</List>
        </div></details>
      </Section></div>

      <div id="look" className="scroll-mt-24"><Section title="Look">
        <Problems of="look" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Text name="Name in the header, first line" value={site.wordmark.main} max={60} onChange={(main) => setSite({ wordmark: { ...site.wordmark, main } })} />
          <Text name="Second line" value={site.wordmark.sub} max={60} onChange={(sub) => setSite({ wordmark: { ...site.wordmark, sub } })} />
          <div className="sm:col-span-2"><p className="mb-2 text-sm">Logo</p><Photo value={site.logo} onChange={(logo) => setSite({ logo })} /></div>
          <Text name="Small line above the title" value={site.hero.eyebrow} max={80} onChange={(eyebrow) => setSite({ hero: { ...site.hero, eyebrow } })} />
          <Text name="Title" value={site.hero.title} max={90} onChange={(title) => setSite({ hero: { ...site.hero, title } })} />
          <div className="sm:col-span-2"><Text long name="Text under the title" value={site.hero.text} max={220} onChange={(text) => setSite({ hero: { ...site.hero, text } })} /></div>
          <Pick name="Headings" value={site.brand.type} options={[['editorial', 'Serif'], ['plain', 'Sans serif']]} onChange={(type) => setSite({ brand: { ...site.brand, type } })} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {([['ink', 'Text'], ['action', 'Buttons'], ['paper', 'Background'], ['tint', 'Soft areas'], ['accent', 'Accent']] as const).map(([key, label]) => (
            <div key={key} className="grid gap-1.5 text-sm"><span>{label}</span><div className="flex items-center gap-2"><input type="color" aria-label={`${label}, color picker`} className="h-10 w-10 shrink-0 rounded border border-white/15 bg-transparent" value={/^#[0-9a-f]{6}$/i.test(site.brand[key]) ? site.brand[key] : '#000000'} onChange={(event) => setSite({ brand: { ...site.brand, [key]: event.target.value } })} /><input aria-label={`${label}, color code`} className="w-full min-w-0 rounded-lg border border-white/15 bg-[#0C0B0E] px-2 py-2 text-sm" maxLength={7} value={site.brand[key]} onChange={(event) => setSite({ brand: { ...site.brand, [key]: event.target.value } })} /></div></div>
          ))}
        </div>
        <Contrast brand={site.brand} />
        <details className="mt-5 border-t border-white/10 pt-4"><summary className="cursor-pointer text-sm font-semibold">Example fences on the homepage</summary><div className="mt-4 grid gap-6">
          <List title="Under the first picture" items={site.heroLooks} most={4} blank={() => ({ label: '', look: { design: site.example, gates: [] } as Look })} onChange={(heroLooks) => setSite({ heroLooks })}>{(item, change) => <><Text name="Label" value={item.label} max={40} onChange={(label) => change({ label })} /><LookFields site={site} look={item.look} onChange={(look) => change({ look })} /></>}</List>
          <List title="Further down" items={site.gallery} most={16} blank={() => ({ title: '', text: '', look: { design: site.example, gates: [] } as Look })} onChange={(gallery) => setSite({ gallery })}>{(item, change) => <><div className="grid gap-3 sm:grid-cols-2"><Text name="Title" value={item.title} max={80} onChange={(title) => change({ title })} /><Text name="Text" value={item.text} max={160} onChange={(text) => change({ text })} /></div><LookFields site={site} look={item.look} onChange={(look) => change({ look })} /></>}</List>
        </div></details>
      </Section></div>

      <div id="products" className="scroll-mt-24"><Section title="Products" hint="What the company really installs. Visitors can’t pick anything else.">
        <Problems of="products" />
        {problems.products?.some((text) => /that (is|are) not offered/.test(text)) ? <button type="button" className={`${quiet} mb-4`} onClick={() => setSite(withoutUnoffered(site, firstOffered(site)))}>Take out examples that don’t fit any more</button> : null}
        <Styles site={site} onChange={setSite} />
        <div className="mt-5 grid gap-5 border-t border-white/10 pt-4 sm:grid-cols-2">
          <div className="grid content-start gap-2 text-sm"><span>Gates</span><Chips name="Gates" options={GATE_KINDS.map((kind) => [kind, GATES[kind].label] as const)} chosen={site.gates} onChange={(gates) => setSite({ gates })} /></div>
          <div><p className="text-sm">Extras</p>{([['caps', 'Post caps'], ['lights', 'Solar post lights'], ['toppers', 'Lattice toppers'], ['hardware', 'Hinge and latch choices'], ['openers', 'Gate openers']] as const).map(([key, label]) => <Switch key={key} name={label} on={site.extras[key]} onChange={(on) => setSite({ extras: { ...site.extras, [key]: on } })} />)}</div>
        </div>
        <div className="mt-5 border-t border-white/10 pt-4"><p className="mb-3 text-sm">The designer opens with</p><LookFields site={site} look={{ design: site.example, gates: [] }} noGate onChange={({ design }) => setSite({ example: design })} /></div>
      </Section></div>

      <div id="features" className="scroll-mt-24"><Section title="Features and services">
        <div className="grid gap-x-6 sm:grid-cols-2">
          {([['planner', 'Yard plan', 'Draw the fence line, with a sample yard or a blank page.'], ['addressSearch', 'Address search', 'Optional. Needs a Google Maps key. Without it people use a rough length or ask for help with measuring.'], ['lotLines', 'Lot outlines from the county', 'Only where a county source covers the address. Elsewhere people draw by hand.'], ['terrain', 'Slope from public height data', 'A rough guide, not a survey.'], ['streetView3d', 'Real surroundings in 3D', 'Paid Google service. Off unless the company asks for it.'], ['sharing', 'Share a style', 'The link holds the style, never an address or a name.']] as const).map(([key, label, hint]) => {
            const needsPlanner = key !== 'planner' && key !== 'sharing' && !site.features.planner, needsSearch = (key === 'lotLines' || key === 'streetView3d') && !site.features.addressSearch
            return <Switch key={key} name={label} hint={needsPlanner ? 'Needs the yard plan.' : needsSearch ? 'Needs the address search.' : hint} disabled={needsPlanner || needsSearch} on={site.features[key] && !needsPlanner && !needsSearch} onChange={(on) => setSite({ features: { ...site.features, [key]: on } })} />
          })}
        </div>
        <h3 className="mb-2 mt-5 border-t border-white/10 pt-4 text-sm font-semibold">Settings on this server</h3>
        <p className={`mb-3 ${soft}`}>Only the names are shown. Values are set at the hosting provider and never appear here. The list follows the last saved draft.</p>
        <ul className="grid gap-2 text-sm">
          {settingsReady.map((item) => <li key={item.name} className="grid gap-0.5 border-b border-white/5 pb-2 last:border-0"><span className="flex flex-wrap justify-between gap-2"><code className="break-all">{item.name}</code><span className={item.ready ? 'text-[#6FDC9C]' : item.needed ? 'text-[#F5C26B]' : 'text-[#B4B1BB]'}>{item.ready ? 'Set' : item.needed ? 'Missing' : 'Not set, not needed now'}</span></span><span className="text-xs text-[#B4B1BB]">{item.purpose}</span></li>)}
        </ul>
      </Section></div>

      <div id="prices" className="scroll-mt-24"><Section title="Prices" hint="What homeowners see. This has nothing to do with what Elevaris charges the company.">
        <Problems of="prices" />
        <Pick name="Price mode" value={site.pricing} options={[['request-only', 'No price, only a request'], ['instant-range', 'A rough range after enough details'], ['email-range', 'A rough range by email']] as [PricingMode, string][]} onChange={(pricing) => setSite({ pricing })} hint={site.pricing === 'request-only' ? 'Rates below stay on the server and are not used.' : 'A line on the sample yard never gets a price.'} />
        <Prices site={site} rates={office.rates} savedVersion={kept.settings.office.rates?.version ?? 0} onChange={(rates) => setOffice({ rates })} />
      </Section></div>

      <div id="delivery" className="scroll-mt-24"><Section title="Delivery" hint={site.mode === 'demo' ? 'A demo never sends anything. These settings count once the company is live.' : 'A request is always saved in the inbox first. Then it is sent on.'}>
        <Problems of="delivery" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Text name="Email new requests to" value={office.delivery.emails.join(', ')} max={1000} onChange={(value) => setOffice({ delivery: { ...office.delivery, emails: value ? value.split(/,\s?/) : [] } })} hint="Separate addresses with commas. A new one has to be confirmed under “Setup and links”." />
          <Pick name="CRM, optional" hint="Most companies need none. The email and the inbox here hold everything." value={office.delivery.crm} options={[['none', 'None'], ['leadconnector', 'LeadConnector (GoHighLevel)'], ['webhook', 'Webhook']]} onChange={(crm) => setOffice({ delivery: { ...office.delivery, crm } })} />
          {office.delivery.crm !== 'none' ? <Text name="Name of the setting with the key" value={office.delivery.crmSecretName} max={61} placeholder="FENCE_CRM_COMPANY" onChange={(value) => setOffice({ delivery: { ...office.delivery, crmSecretName: value.toUpperCase().replace(/[^A-Z0-9_]/g, '_') || null } })} hint="Starts with FENCE_. Never paste the key itself here." /> : null}
          {office.delivery.crm === 'leadconnector' ? ([['crmLocation', 'Location ID'], ['crmPipeline', 'Pipeline ID'], ['crmStage', 'Stage ID, optional']] as const).map(([key, label]) => <Text key={key} name={label} value={office.delivery[key]} max={120} onChange={(value) => setOffice({ delivery: { ...office.delivery, [key]: value || null } })} />) : null}
        </div>
        <Sandbox slug={company.slug} dirty={dirty} nothing={!office.delivery.emails.length && office.delivery.crm === 'none'} />
      </Section></div>

      <div id="privacy" className="scroll-mt-24"><Section title="Privacy and limits">
        <Problems of="privacy" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Num name="Delete requests after, in days" value={office.privacy.keepRequestsDays} min={7} max={1095} onChange={(keepRequestsDays) => setOffice({ privacy: { ...office.privacy, keepRequestsDays } })} hint="From 7 days to 3 years. Needs the timer." />
          <Switch name="Count how the designer is used" on={office.privacy.analytics} onChange={(analytics) => setOffice({ privacy: { ...office.privacy, analytics } })} hint="No cookies, no names, no addresses. A browser that asks not to be tracked is never counted." />
          <Num name="Requests a day" value={office.limits.requests} min={1} max={1000} onChange={(requests) => setOffice({ limits: { ...office.limits, requests } })} />
          <Num name="Map loads a day" value={office.limits.mapLoads} max={5000} onChange={(mapLoads) => setOffice({ limits: { ...office.limits, mapLoads } })} hint="0 switches the map off." />
          <Num name="Lot lookups a day" value={office.limits.lotLookups} max={5000} onChange={(lotLookups) => setOffice({ limits: { ...office.limits, lotLookups } })} />
          <Num name="3D surroundings a day" value={office.limits.views3d} max={1000} onChange={(views3d) => setOffice({ limits: { ...office.limits, views3d } })} />
        </div>
        <div className="mt-4"><Text long name="Notes, only for us" value={office.notes} max={2000} onChange={(notes) => setOffice({ notes })} /></div>
      </Section></div>

      <div id="embed" className="scroll-mt-24"><Section title="Embed" hint="Puts the designer into the company’s own website.">
        <Problems of="embed" />
        <Text name="Websites that may show it" value={office.embedHosts.join(', ')} max={2000} placeholder="https://www.example.com" onChange={(value) => setOffice({ embedHosts: value ? value.split(/,\s?/).map((host) => host.replace(/^(https?:\/\/[^/]+)\/$/, '$1')) : [] })} hint="Separate them with commas. With and without www are two addresses. An empty list means nobody can embed it." />
        <EmbedCode slug={company.slug} name={site.name} address={address} />
        <p className={`mt-3 ${soft}`}>The new list counts after publishing, within a minute.</p>
      </Section></div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-[#141216] px-4 py-3">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 sm:gap-3">
          <p className={`w-full min-w-0 text-sm sm:w-auto sm:flex-1 ${message?.bad ? 'text-[#FF8F7E]' : 'text-[#CFCBD8]'}`} role="status">{asking ? (site.mode === 'live' && company.mode !== 'live' ? 'From now on this page takes real requests. Publish it?' : company.status === 'disabled' ? 'This also switches the page back on. Publish it?' : 'Everyone with the link sees this version. Publish it?') : status}{count && !message && !asking ? <span className="text-[#FF8F7E]"> · {count} {count === 1 ? 'problem' : 'problems'}</span> : null}</p>
          {asking ? <><button type="button" className={strong} onClick={() => void save(true)}>Yes, publish</button><button type="button" className={quiet} onClick={() => setAsking(false)}>Cancel</button></>
            : <><a className={quiet} href={`/preview/configurators/${company.slug}/draft`} target="_blank" rel="noreferrer">Preview draft</a><button type="button" className={quiet} disabled={busy || !dirty} onClick={() => void save(false)}>Save draft</button><button type="button" className={strong} disabled={busy || count > 0 || (!dirty && !unpublished && Boolean(company.published_id))} onClick={() => { setMessage(null); setAsking(true) }}>Publish</button></>}
        </div>
      </div>
    </>
  )
}

const firstOffered = (site: FenceBusiness) => {
  const style = offeredStyle(site, site.styles[0] ?? 'vinyl-privacy')
  return plainDesign(style.id, { finish: style.finishes[0]?.id, height: style.heights.includes(style.defaultHeight) ? style.defaultHeight : style.heights[0] })
}

function Photo({ value, onChange }: { value: { src: string; alt: string } | undefined; onChange: (value: { src: string; alt: string } | undefined) => void }) {
  const set = (patch: { src?: string; alt?: string }) => { const next = { src: '', alt: '', ...value, ...patch }; onChange(next.src || next.alt ? next : undefined) }
  return <div className="grid gap-3 sm:grid-cols-2"><Text name="Picture file" value={value?.src} max={500} placeholder="/fence/company/photo.webp" onChange={(src) => set({ src })} /><Text name="What it shows" value={value?.alt} onChange={(alt) => set({ alt })} hint="For people who can’t see it." /></div>
}

function LookFields({ site, look, onChange, noGate }: { site: FenceBusiness; look: Look; onChange: (look: Look) => void; noGate?: boolean }) {
  const { design, gates } = look
  const known = site.styles.includes(design.style), style = offeredStyle(site, design.style)
  const styles = known ? site.styles : [design.style, ...site.styles]
  const finishes = style.finishes.some((finish) => finish.id === design.finish) ? style.finishes : [...style.finishes, ...STYLES[design.style].finishes.filter((finish) => finish.id === design.finish)]
  const heights = style.heights.includes(design.height) ? style.heights : [...style.heights, design.height]
  const change = (id: StyleId) => { const next = offeredStyle(site, id); onChange({ design: plainDesign(id, { finish: next.finishes[0]?.id, height: next.heights.includes(next.defaultHeight) ? next.defaultHeight : next.heights[0] }), gates: gates.filter((gate) => offeredGates(site, id).includes(gate.kind)) }) }
  return (
    <div className={`grid gap-3 ${noGate ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}`}>
      <Pick name="Style" value={design.style} options={styles.map((id) => [id, styleName(STYLES[id]) + (site.styles.includes(id) ? '' : ', not offered')])} onChange={change} />
      <Pick name="Finish" value={design.finish} options={finishes.map((finish) => [finish.id, finish.label])} onChange={(finish) => onChange({ gates, design: { ...design, finish } })} />
      <Pick name="Height" value={String(design.height)} options={heights.map((height) => [String(height), `${height} ft`])} onChange={(height) => onChange({ gates, design: { ...design, height: Number(height) as HeightFt } })} />
      {noGate ? null : <Pick name="Gate" value={gates[0]?.kind ?? 'none'} options={[['none', 'None'], ...offeredGates(site, design.style).map((kind): [GateKind, string] => [kind, GATES[kind].label])]} onChange={(kind) => onChange({ design, gates: kind === 'none' ? [] : [{ kind, widthFt: GATES[kind].defaultWidth }] })} />}
    </div>
  )
}

function Styles({ site, onChange }: { site: FenceBusiness; onChange: (patch: Partial<FenceBusiness>) => void }) {
  const offer = (id: StyleId, patch: { finishes?: FinishId[]; heights?: HeightFt[] }) => {
    const all = STYLES[id], next = { ...site.offers?.[id], ...patch }
    // Everything chosen is the same as no limit, so a finish added to the catalog later is offered too.
    if (next.finishes?.length === all.finishes.length) delete next.finishes
    if (next.heights?.length === all.heights.length) delete next.heights
    const { [id]: _old, ...rest } = site.offers ?? {}
    const offers = next.finishes || next.heights ? { ...rest, [id]: next } : rest
    onChange({ offers: Object.keys(offers).length ? offers : undefined })
  }
  return (
    <div className="grid gap-5">
      {Object.values(FAMILIES).map((family) => (
        <fieldset key={family.id} className="grid min-w-0 gap-1"><legend className="mb-1 text-sm font-semibold">{family.label}</legend>
          {STYLE_IDS.filter((id) => STYLES[id].family === family.id).map((id) => {
            const on = site.styles.includes(id), offered = offeredStyle(site, id), all = STYLES[id]
            return (
              <div key={id} className="border-b border-white/5 py-1">
                <Switch name={all.label} on={on} onChange={(next) => onChange({ styles: next ? [...site.styles, id] : site.styles.filter((item) => item !== id) })} />
                {on ? <div className="mb-2 ml-8 flex flex-wrap gap-x-5 gap-y-2"><Chips name={`${all.label}, finishes`} options={all.finishes.map((finish) => [finish.id, finish.label] as const)} chosen={offered.finishes.map((finish) => finish.id)} onChange={(finishes) => offer(id, { finishes })} /><Chips name={`${all.label}, heights`} options={all.heights.map((height) => [height, `${height} ft`] as const)} chosen={offered.heights} onChange={(heights) => offer(id, { heights })} /></div> : null}
              </div>
            )
          })}
        </fieldset>
      ))}
      <details><summary className="cursor-pointer text-sm font-semibold">Order in the designer</summary><div className="mt-3"><List title="The first one comes first" items={[...site.styles]} most={0} blank={() => STYLE_IDS[0]} onChange={(styles) => onChange({ styles })}>{(id) => <span className="text-sm">{styleName(STYLES[id])}</span>}</List></div></details>
    </div>
  )
}

/** WCAG contrast. Below 4.5 to 1, normal text is hard to read for many people. */
function Contrast({ brand }: { brand: FenceBusiness['brand'] }) {
  const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const ratio = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  const weak = ([['Text on the background', brand.ink, brand.paper], ['White on buttons', '#ffffff', brand.action], ['Text on soft areas', brand.ink, brand.tint]] as const).filter(([, a, b]) => ratio(a, b) < 4.5)
  return weak.length ? <p className="mt-3 text-sm text-[#F5C26B]">Hard to read: {weak.map(([name, a, b]) => `${name.toLowerCase()} (${ratio(a, b).toFixed(1)} to 1)`).join(', ')}. It should be at least 4.5 to 1.</p> : null
}

function EmbedCode({ slug, name, address }: { slug: string; name: string; address: string }) {
  const title = `Fence designer by ${name}`.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  const code = `<script async src="${address}/fence/embed.js" data-fence="${slug}" data-title="${title}"></script>\n<noscript><a href="${address}/f/${slug}">Open the fence designer</a></noscript>`
  return <div className="mt-4 grid gap-2"><pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-black p-3 text-xs">{code}</pre><div><Copy label="Copy code" text={code} /></div></div>
}

