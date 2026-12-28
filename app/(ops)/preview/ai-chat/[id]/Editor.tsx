'use client'

import { ArrowLeft, Copy, ExternalLink, Loader2, Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Brand, Knowledge } from '@/lib/ai-chat/knowledge'
import { checkReading, readWebsite, saveDemo, setDemoStatus, uploadLogo } from '../actions'
import { box, field, quiet, Section, soft, strong } from '../ui'

interface Props {
  id: string; status: string; domain: string; source: string; pages: number; knowledge: Knowledge | null; brand: Brand; notes: string[]; path: string; approvedOnce: boolean; test: boolean; budget: number
  used: { messages: number; most: number; spent: number; reading: number }
}

/** Makes the logo small before it is sent. A chat header never needs more. */
async function smaller(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const picture = await new Promise<HTMLImageElement>((done, fail) => { const image = new Image(); image.onload = () => done(image); image.onerror = () => fail(new Error('The picture could not be read')); image.src = url })
    const scale = Math.min(1, 480 / Math.max(picture.naturalWidth, picture.naturalHeight, 1)), canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale))
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } finally { URL.revokeObjectURL(url) }
}

/** White logos made for a dark page would vanish on white. */
async function needsDark(logo: string): Promise<boolean> {
  const picture = await new Promise<HTMLImageElement | undefined>((done) => { const image = new Image(); image.crossOrigin = 'anonymous'; image.onload = () => done(image); image.onerror = () => done(undefined); image.src = logo })
  if (!picture) return false
  const canvas = document.createElement('canvas'), size = 64
  canvas.width = size; canvas.height = size
  const paper = canvas.getContext('2d')
  if (!paper) return false
  paper.drawImage(picture, 0, 0, size, size)
  try {
    const { data } = paper.getImageData(0, 0, size, size)
    let seen = 0, bright = 0, clear = 0
    for (let at = 0; at < data.length; at += 4) {
      if (data[at + 3] < 128) { clear += 1; continue }
      seen += 1
      if (0.299 * data[at] + 0.587 * data[at + 1] + 0.114 * data[at + 2] > 175) bright += 1
    }
    return clear > size * size * 0.1 && seen > 0 && bright / seen > 0.5
  } catch { return false }
}

export function Editor(props: Props) {
  if (props.knowledge) return <Form {...props} knowledge={props.knowledge} />
  return <Reading {...props} />
}

function Shell({ domain, source, pages, children }: Pick<Props, 'domain' | 'source' | 'pages'> & { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-[#0C0B0E] px-4 pb-32 pt-8 text-white sm:px-8">
      <div className="mx-auto grid max-w-4xl gap-5">
        <header>
          <Link href="/preview/ai-chat" className={`inline-flex items-center gap-2 hover:text-white ${soft}`}><ArrowLeft size={16} />All demos</Link>
          <h1 className="mt-3 break-words text-3xl font-semibold">{domain}</h1>
          <p className={`mt-1 ${soft}`}>{pages} {pages === 1 ? 'page' : 'pages'} read from <a className="underline underline-offset-4" href={source} target="_blank" rel="noreferrer">{source}</a></p>
        </header>
        {children}
      </div>
    </main>
  )
}

function Reading({ id, status, domain, source, pages }: Props) {
  const router = useRouter()
  const [error, setError] = useState(status === 'failed' ? 'The reading did not finish.' : '')
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (status === 'failed') return
    let stop = false
    const clock = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    void (async () => {
      while (!stop) {
        const answer = await checkReading(id).catch(() => undefined)
        if (stop) return
        if (answer && !answer.ok) { setError(answer.error); window.clearInterval(clock); return }
        if (answer?.ok && answer.status !== 'extracting') { router.refresh(); return }
        await new Promise((done) => window.setTimeout(done, 2500))
      }
    })()
    return () => { stop = true; window.clearInterval(clock) }
  }, [id, router, status])
  const again = async () => { setError(''); const answer = await readWebsite({ url: source, industry: '', again: true }); if (answer.ok && answer.id) router.push(`/preview/ai-chat/${answer.id}`); else if (!answer.ok) setError(answer.error) }
  return (
    <Shell domain={domain} source={source} pages={pages}>
      <div className={box} role="status">
        {error ? <><p className="text-[#FF8F7E]">{error}</p><button type="button" className={`mt-4 ${quiet}`} onClick={() => void again()}>Read the website again</button></>
          : <p className="flex items-center gap-3"><Loader2 size={18} className="animate-spin" />Writing down services, prices and answers. {seconds} s</p>}
      </div>
    </Shell>
  )
}

function Form({ id, status, domain, source, pages, knowledge: given, brand: givenBrand, notes, path, approvedOnce, test: givenTest, budget: givenBudget, used }: Props & { knowledge: Knowledge }) {
  const router = useRouter()
  const [knowledge, setKnowledge] = useState(given)
  const [brand, setBrand] = useState(givenBrand)
  const [test, setTest] = useState(givenTest)
  const [budget, setBudget] = useState(givenBudget)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; bad?: boolean }>()
  const [areas, setAreas] = useState(given.areas.join(', '))
  const file = useRef<HTMLInputElement>(null)
  const live = status === 'approved'

  const edit = (change: (draft: Knowledge) => void) => { setKnowledge((now) => { const draft = structuredClone(now); change(draft); return draft }); setDirty(true); setMessage(undefined) }
  const look = (change: Partial<Brand>) => { setBrand((now) => ({ ...now, ...change })); setDirty(true); setMessage(undefined) }
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // Only before the first approval. After that the choice is the operator's.
  const { logo: shown } = brand
  useEffect(() => { if (shown && !approvedOnce) void needsDark(shown).then((dark) => { if (dark) setBrand((now) => (now.logo === shown ? { ...now, plate: 'dark' } : now)) }) }, [shown, approvedOnce])

  const save = async (approve: boolean) => {
    setBusy(true)
    const answer = await saveDemo(id, { knowledge, brand, approve, test, budget }).catch(() => ({ ok: false as const, error: 'Not saved. Please try again.' }))
    setBusy(false)
    if (!answer.ok) { setMessage({ text: answer.error, bad: true }); return }
    setDirty(false)
    setMessage({ text: approve ? 'Approved. The demo link works now.' : live ? 'Saved. The live demo uses it already.' : 'Saved.' })
    router.refresh()
  }
  const change = async (next: 'archived' | 'approved') => { setBusy(true); const answer = await setDemoStatus(id, next); setBusy(false); if (answer.ok) router.refresh(); else setMessage({ text: answer.error, bad: true }) }
  const logo = async (picked?: File) => {
    if (!picked) return
    try { const answer = await uploadLogo(await smaller(picked)); if (answer.ok) look({ logo: answer.url }); else setMessage({ text: answer.error, bad: true }) } catch (error) { setMessage({ text: error instanceof Error ? error.message : 'The picture could not be read', bad: true }) }
  }
  const link = () => { void navigator.clipboard.writeText(`${window.location.origin.replace('//ops.', '//www.')}${path}`).then(() => setMessage({ text: 'Link copied' }), () => setMessage({ text: 'Copying was blocked by the browser', bad: true })) }

  const { business } = knowledge
  const input = (label: string, value: string, set: (draft: Knowledge, next: string) => void, wide = false) => (
    <label className={`grid gap-1.5 text-sm ${wide ? 'sm:col-span-2' : ''}`}>{label}<input className={field} value={value} onChange={(event) => edit((draft) => set(draft, event.target.value))} /></label>
  )

  return (
    <Shell domain={domain} source={source} pages={pages}>
      {notes.length ? <div className={`${box} border-[#F5C26B]/40`}><h2 className="font-semibold text-[#F5C26B]">Please check</h2><ul className="mt-2 grid gap-1.5 text-sm">{notes.map((note) => <li key={note}>{note}</li>)}</ul></div> : null}

      <Section title="Brand">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <div className={`grid h-24 place-items-center rounded-xl p-3 ${brand.plate === 'dark' ? 'bg-[#11151b]' : 'bg-white'}`}>{brand.logo ? <img src={brand.logo} alt="Logo" className="max-h-full max-w-full object-contain" /> : <span className={brand.plate === 'dark' ? 'text-white' : 'text-black'}>No logo found</span>}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={quiet} onClick={() => look({ plate: brand.plate === 'dark' ? 'light' : 'dark' })}>{brand.plate === 'dark' ? 'White background' : 'Dark background'}</button>
              <button type="button" className={quiet} onClick={() => file.current?.click()}>Upload logo</button>
              {brand.logo ? <button type="button" className={quiet} onClick={() => look({ logo: undefined })}>Remove</button> : null}
              <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => { void logo(event.target.files?.[0]); event.target.value = '' }} />
            </div>
          </div>
          <div>
            <label className="grid gap-1.5 text-sm">Main color<span className="flex gap-2"><input type="color" className="h-10 w-14 rounded-lg border border-white/15 bg-transparent" value={brand.color} onChange={(event) => look({ color: event.target.value })} /><input className={field} value={brand.color} onChange={(event) => look({ color: event.target.value })} aria-label="Color code" /></span></label>
            {brand.colors.length ? <div className="mt-3"><p className={soft}>Found on the website</p><div className="mt-2 flex flex-wrap gap-2">{brand.colors.map((color) => <button key={color} type="button" aria-label={`Use ${color}`} aria-pressed={brand.color === color} onClick={() => look({ color })} className="h-10 w-10 rounded-lg border-2 aria-pressed:border-white" style={{ background: color, borderColor: brand.color === color ? undefined : 'transparent' }} />)}</div></div> : null}
            <label className="mt-4 grid gap-1.5 text-sm">Owner’s first name<input className={field} value={brand.owner?.name || ''} maxLength={40} onChange={(event) => look({ owner: { name: event.target.value, phone: brand.owner?.phone || '' } })} /></label>
            <label className="mt-3 grid gap-1.5 text-sm">Mobile we texted<input className={field} value={brand.owner?.phone || ''} maxLength={30} inputMode="tel" onChange={(event) => look({ owner: { name: brand.owner?.name || '', phone: event.target.value } })} /><span className={soft}>The page only shows the last four digits, and offers to text that number.</span></label>
            <label className="mt-3 grid gap-1.5 text-sm">Also for<input className={field} value={brand.partner || ''} maxLength={40} placeholder="A partner, if you send it to two people" onChange={(event) => look({ partner: event.target.value || undefined })} /></label>
            <label className="mt-3 grid gap-1.5 text-sm">Not on the website<textarea className={`${field} min-h-[90px]`} value={brand.extra || ''} maxLength={2000} placeholder="Prices, rules or answers the owner told you, that are not on the website" onChange={(event) => look({ extra: event.target.value || undefined })} /></label>
          </div>
        </div>
      </Section>

      <Section title="Business">
        <div className="grid gap-3 sm:grid-cols-2">
          {input('Name', business.name, (draft, next) => { draft.business.name = next })}
          {input('Phone', business.phone, (draft, next) => { draft.business.phone = next })}
          {input('City', business.city, (draft, next) => { draft.business.city = next })}
          {input('State', business.state, (draft, next) => { draft.business.state = next })}
          {input('Address', business.address, (draft, next) => { draft.business.address = next })}
          {input('Email', business.email, (draft, next) => { draft.business.email = next })}
          <label className="grid gap-1.5 text-sm">Comes to the customer<select className={field} value={business.mobile} onChange={(event) => edit((draft) => { draft.business.mobile = event.target.value as 'yes' | 'no' | 'unknown' })}><option value="yes">Yes</option><option value="no">No</option><option value="unknown">Not known</option></select></label>
          {input('Booking link', knowledge.booking, (draft, next) => { draft.booking = next })}
          {input('About', business.about, (draft, next) => { draft.business.about = next }, true)}
          <Entry item={knowledge.hours} onUse={(use) => edit((draft) => { draft.hours.use = use })} wide>{input('Opening hours', knowledge.hours.text, (draft, next) => { draft.hours.text = next })}</Entry>
          <label className="grid gap-1.5 text-sm sm:col-span-2">Areas served, separated by commas<textarea className={`${field} min-h-[70px]`} value={areas} onChange={(event) => { setAreas(event.target.value); edit((draft) => { draft.areas = event.target.value.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 50) }) }} /></label>
          <Lines label="Vehicle sizes, one per line. Examples after a colon" value={knowledge.sizes.map((item) => (item.examples ? `${item.name}: ${item.examples}` : item.name))} onChange={(rows) => edit((draft) => { draft.sizes = rows.slice(0, 12).map((row) => { const [name, ...rest] = row.split(':'); return { name: name.trim(), examples: rest.join(':').trim() } }) })} />
        </div>
      </Section>

      <Section title={`Services and prices (${knowledge.offers.filter((offer) => offer.use).length})`} hint="Only entries that are switched on are told to customers. Compare the prices with the page they came from."
        action={<button type="button" className={quiet} onClick={() => edit((draft) => { draft.offers.unshift({ kind: 'service', name: '', description: '', includes: [], prices: [], duration: '', source, use: true }) })}><Plus size={16} />Add</button>}>
        <div className="grid gap-4">
          {knowledge.offers.map((offer, index) => (
            <Entry key={index} item={offer} onUse={(use) => edit((draft) => { draft.offers[index].use = use })} onRemove={() => edit((draft) => { draft.offers.splice(index, 1) })}>
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_150px]">
                <input aria-label="Name" className={`${field} font-semibold`} value={offer.name} placeholder="Name" onChange={(event) => edit((draft) => { draft.offers[index].name = event.target.value })} />
                <select aria-label="Kind" className={field} value={offer.kind} onChange={(event) => edit((draft) => { draft.offers[index].kind = event.target.value as 'service' })}><option value="service">Service</option><option value="package">Package</option><option value="add-on">Add-on</option></select>
                <input aria-label="Duration" className={field} value={offer.duration} placeholder="How long" onChange={(event) => edit((draft) => { draft.offers[index].duration = event.target.value })} />
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {offer.prices.map((price, at) => (
                  <span key={at} className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#0C0B0E] pl-2">
                    <input aria-label="Size or level" className="bg-transparent py-2 text-sm text-[#CFCBD8] focus:outline-none" style={{ width: `${Math.max(9, Math.min(34, price.for.length + 1))}ch` }} value={price.for} placeholder="Every size" onChange={(event) => edit((draft) => { draft.offers[index].prices[at].for = event.target.value })} />
                    <input aria-label="Price" className="bg-transparent py-2 text-sm font-semibold text-white focus:outline-none" style={{ width: `${Math.max(7, Math.min(24, price.price.length + 2))}ch` }} value={price.price} placeholder="$" onChange={(event) => edit((draft) => { draft.offers[index].prices[at].price = event.target.value })} />
                    <button type="button" aria-label="Remove price" className="grid h-9 w-9 place-items-center text-[#B4B1BB] hover:text-white" onClick={() => edit((draft) => { draft.offers[index].prices.splice(at, 1) })}><Trash2 size={14} /></button>
                  </span>
                ))}
                <button type="button" className={quiet} onClick={() => edit((draft) => { draft.offers[index].prices.push({ for: '', price: '' }) })}><Plus size={14} />Price</button>
              </div>
              <details className="mt-2"><summary className={`cursor-pointer ${soft}`}>{offer.description || 'Description'}{offer.includes.length ? ` (${offer.includes.length} included)` : ''}</summary>
                <div className="mt-2 grid gap-2"><textarea aria-label="Description" className={field} value={offer.description} onChange={(event) => edit((draft) => { draft.offers[index].description = event.target.value })} /><Lines label="Included, one per line" value={offer.includes} onChange={(rows) => edit((draft) => { draft.offers[index].includes = rows.slice(0, 30) })} /></div>
              </details>
            </Entry>
          ))}
        </div>
      </Section>

      <Section title="Policies" action={<button type="button" className={quiet} onClick={() => edit((draft) => { draft.policies.unshift({ topic: '', text: '', source, use: true }) })}><Plus size={16} />Add</button>}>
        <div className="grid gap-4">{knowledge.policies.length ? knowledge.policies.map((item, index) => (
          <Entry key={index} item={item} onUse={(use) => edit((draft) => { draft.policies[index].use = use })} onRemove={() => edit((draft) => { draft.policies.splice(index, 1) })}>
            <input aria-label="Topic" className={`${field} mb-2 font-semibold`} value={item.topic} placeholder="Deposit, cancellation, weather" onChange={(event) => edit((draft) => { draft.policies[index].topic = event.target.value })} />
            <textarea aria-label="Policy" className={field} value={item.text} onChange={(event) => edit((draft) => { draft.policies[index].text = event.target.value })} />
          </Entry>
        )) : <p className={soft}>None on the website.</p>}</div>
      </Section>

      <Section title={`Questions and answers (${knowledge.faqs.filter((item) => item.use).length})`} action={<button type="button" className={quiet} onClick={() => edit((draft) => { draft.faqs.unshift({ q: '', a: '', source, use: true }) })}><Plus size={16} />Add</button>}>
        <div className="grid gap-4">{knowledge.faqs.map((item, index) => (
          <Entry key={index} item={item} onUse={(use) => edit((draft) => { draft.faqs[index].use = use })} onRemove={() => edit((draft) => { draft.faqs.splice(index, 1) })}>
            <input aria-label="Question" className={`${field} mb-2 font-semibold`} value={item.q} placeholder="Question" onChange={(event) => edit((draft) => { draft.faqs[index].q = event.target.value })} />
            <textarea aria-label="Answer" className={field} value={item.a} onChange={(event) => edit((draft) => { draft.faqs[index].a = event.target.value })} />
          </Entry>
        ))}</div>
      </Section>

      <Section title={`Other facts (${knowledge.facts.filter((item) => item.use).length})`} action={<button type="button" className={quiet} onClick={() => edit((draft) => { draft.facts.unshift({ text: '', source, use: true }) })}><Plus size={16} />Add</button>}>
        <div className="grid gap-4">{knowledge.facts.map((item, index) => (
          <Entry key={index} item={item} onUse={(use) => edit((draft) => { draft.facts[index].use = use })} onRemove={() => edit((draft) => { draft.facts.splice(index, 1) })}>
            <textarea aria-label="Fact" className={field} value={item.text} onChange={(event) => edit((draft) => { draft.facts[index].text = event.target.value })} />
          </Entry>
        ))}</div>
      </Section>

      <Section title="First message and suggested questions">
        <div className="grid gap-3 sm:grid-cols-2">
          {input('Greeting', knowledge.greeting.en, (draft, next) => { draft.greeting.en = next })}
          {input('Greeting in Spanish', knowledge.greeting.es, (draft, next) => { draft.greeting.es = next })}
          {knowledge.questions.map((item, index) => [
            <input key={`en${index}`} aria-label={`Question ${index + 1}`} className={field} value={item.en} onChange={(event) => edit((draft) => { draft.questions[index].en = event.target.value })} />,
            <input key={`es${index}`} aria-label={`Question ${index + 1} in Spanish`} className={field} value={item.es} onChange={(event) => edit((draft) => { draft.questions[index].es = event.target.value })} />,
          ])}
        </div>
      </Section>

      <Section title="Limits" hint={`Reading this website cost $${used.reading.toFixed(4)}. Chats so far: ${used.messages} of ${used.most} messages, $${used.spent.toFixed(4)}.`}>
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <label className="flex items-center gap-2">Most this demo may spend on chats, in dollars<input type="number" min={0.05} max={5} step={0.05} className={`${field} !w-24`} value={budget} onChange={(event) => { setBudget(Number(event.target.value)); setDirty(true) }} /></label>
          <label className="flex min-h-[40px] items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[#FF6A55]" checked={test} onChange={(event) => { setTest(event.target.checked); setDirty(true) }} />Test demo, leave it out of the numbers</label>
          {live ? <button type="button" className={quiet} disabled={busy} onClick={() => void change('archived')}>Switch the demo off</button> : status === 'archived' && approvedOnce ? <button type="button" className={quiet} disabled={busy} onClick={() => void change('approved')}>Switch it on again</button> : null}
        </div>
      </Section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-[#141216] px-4 py-3">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3">
          <p className={`min-w-0 flex-1 text-sm ${message?.bad ? 'text-[#FF8F7E]' : 'text-[#CFCBD8]'}`} role="status">{message?.text || (dirty ? 'Not saved yet' : live ? 'This demo is live' : status === 'archived' ? 'This demo is switched off' : 'Check the entries, then approve')}</p>
          {live ? <><button type="button" className={quiet} onClick={link}><Copy size={16} />Copy link</button><a className={quiet} href={path} target="_blank" rel="noreferrer"><ExternalLink size={16} />Open demo</a><Link className={quiet} href={`/preview/ai-chat/${id}/activity`}>What happened</Link></> : null}
          <button type="button" className={live ? strong : quiet} disabled={busy || !dirty} onClick={() => void save(false)}>Save</button>
          {!live ? <button type="button" className={strong} disabled={busy} onClick={() => void save(true)}>Approve and create the link</button> : null}
        </div>
      </div>
    </Shell>
  )
}

function Entry({ item, onUse, onRemove, wide, children }: { item: { source: string; use: boolean; issue?: string }; onUse: (use: boolean) => void; onRemove?: () => void; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`border-t border-white/10 pt-4 ${wide ? 'sm:col-span-2' : ''}`}>
      <div className={item.use ? '' : 'opacity-55'}>{children}</div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <label className="flex min-h-[36px] items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[#FF6A55]" checked={item.use} onChange={(event) => onUse(event.target.checked)} />Tell customers</label>
        {/^https?:\/\//.test(item.source) ? <a className="min-w-0 truncate text-[#B4B1BB] underline underline-offset-4 hover:text-white" href={item.source} target="_blank" rel="noreferrer">{new URL(item.source).pathname === '/' ? 'Home page' : new URL(item.source).pathname}</a> : null}
        {item.issue ? <span className="text-[#F5C26B]">{item.issue}</span> : null}
        {onRemove ? <button type="button" className="ml-auto inline-flex min-h-[36px] items-center gap-1.5 text-[#B4B1BB] hover:text-white" onClick={onRemove}><Trash2 size={15} />Remove</button> : null}
      </div>
    </div>
  )
}

/** A list written as lines. Keeps what is being typed until it is a finished line. */
function Lines({ label, value, onChange }: { label: string; value: string[]; onChange: (rows: string[]) => void }) {
  const [text, setText] = useState(value.join('\n'))
  return <label className="grid gap-1.5 text-sm sm:col-span-2">{label}<textarea className={`${field} min-h-[90px]`} value={text} onChange={(event) => { setText(event.target.value); onChange(event.target.value.split('\n').map((row) => row.trim()).filter(Boolean)) }} /></label>
}
