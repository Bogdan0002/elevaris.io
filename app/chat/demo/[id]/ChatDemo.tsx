'use client'

import { ArrowRight, ArrowUp, Check, HelpCircle, PhoneCall, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Job } from '@/lib/ai-chat/knowledge'
import { leadStatus, type Lead } from '@/lib/ai-chat/lead'
import type { Look } from '@/lib/ai-chat/look'
import type { From } from '@/lib/ai-chat/track-list'
import { Sell, START } from './Sell'
import { Start } from './Start'
import { useChat, type Language, type Message } from './use-chat'
import css from './chat.module.css'

interface Field { key: string; label: string; needed: boolean }
interface Props {
  demo: string; business: string; domain: string; logo?: string; plate: 'light' | 'dark'; look: Look
  greeting: Record<Language, string>; questions: Array<Record<Language, string>>; fields: Field[]
  read: { services: number; prices: number }; job?: Job; owner: { name: string; ending: string }; partner?: string
}

const TEXT = {
  en: { role: 'AI assistant', write: 'Write as a customer would', send: 'Send', again: 'Start over', failed: 'That answer didn’t come through. Please send it once more.', note: 'Demo only. Nothing is sent to',
    limits: { session: 'This demo chat is as long as it gets. Start over to try another customer.', demo: 'This demo has used up its messages. We can switch it back on for you.', day: 'The demo is resting for today. Please come back tomorrow.', gone: 'This demo has been switched off.' } },
  es: { role: 'Asistente de IA', write: 'Escriba como un cliente', send: 'Enviar', again: 'Empezar de nuevo', failed: 'La respuesta no llegó. Envíela otra vez, por favor.', note: 'Solo una demostración. No se envía nada a',
    limits: { session: 'Este chat de demostración llegó a su límite. Empiece de nuevo para probar otro cliente.', demo: 'Esta demostración ya usó todos sus mensajes. Podemos activarla de nuevo.', day: 'La demostración descansa por hoy. Vuelva mañana, por favor.', gone: 'Esta demostración está desactivada.' } },
}

const count = (number: number, one: string, many: string) => (number ? [`${number} ${number === 1 ? one : many}`] : [])
const first = (name: string) => name.trim().split(/\s+/)[0] || ''

export function ChatDemo({ demo, business, domain, logo, plate, look, greeting, questions, fields, read, job, owner, partner }: Props) {
  const [view, setView] = useState<'customer' | 'owner'>('customer')
  const [fresh, setFresh] = useState<string[]>([])
  const [unseen, setUnseen] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [start, setStart] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [dock, setDock] = useState(false)
  const viewNow = useRef(view)
  viewNow.current = view
  const stage = useRef<HTMLDivElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const beside = () => window.matchMedia('(min-width: 1024px)').matches

  const onLead = useCallback((next: Lead, before: Lead) => {
    const changed = fields.filter(({ key }) => next.fields[key] && next.fields[key] !== before.fields[key]).map(({ key }) => key)
    if (next.question && next.question !== before.question) changed.push('question')
    if (next.person && !before.person) changed.push('person')
    setFresh(changed)
    if (!changed.length) return
    if (!beside() && viewNow.current === 'customer') setUnseen((list) => Array.from(new Set([...list, ...changed])))
  }, [fields])
  const { messages, lead, replies, language, setLanguage, busy, full, send, restart, track, visit } = useChat(demo, onLead)
  const { status, known } = leadStatus(lead, { fields: fields.map((field) => ({ ...field, hint: '' })) })
  const text = TEXT[language]
  const answers = messages.filter((message) => message.role === 'assistant' && !message.state).length
  const hello = first(owner.name)

  useEffect(() => {
    if (!known) return
    track('chat_lead_populated', { known, status })
    if (beside()) track('chat_business_view_opened', { how: 'beside' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known > 0])
  useEffect(() => { if (!fresh.length) return; const timer = window.setTimeout(() => setFresh([]), 4000); return () => window.clearTimeout(timer) }, [fresh])
  useEffect(() => { const box = log.current; if (box && messages.length) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' }) }, [messages, replies, unseen, view])
  useEffect(() => {
    const onScreen = () => {
      const starts = Array.from(document.querySelectorAll('[data-has-start]'))
      const covered = starts.some((item) => { const box = item.getBoundingClientRect(); return box.top < window.innerHeight - 80 && box.bottom > 80 })
      setDock(answers >= 1 && !covered && !accepted)
    }
    onScreen()
    window.addEventListener('scroll', onScreen, { passive: true })
    window.addEventListener('resize', onScreen)
    return () => { window.removeEventListener('scroll', onScreen); window.removeEventListener('resize', onScreen) }
  }, [answers, accepted])

  const ask = (value: string, details?: { index: number; from: string }) => {
    if (!value.trim() || busy || full) return
    if (!messages.length && !beside()) stage.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setDraft('')
    void send(value, details)
  }
  const show = (next: 'customer' | 'owner', how: 'tab' | 'notice') => {
    setView(next)
    if (next === 'owner') { setUnseen([]); track('chat_business_view_opened', { how }) }
  }
  const openStart = (from: From) => {
    track('chat_activation_clicked', { from })
    setStart(true)
  }
  const news = (unseen.some((key) => key !== 'extras') ? unseen.filter((key) => key !== 'extras') : unseen).slice(-3)
  const label = (key: string) => (key === 'question' ? 'a question for you' : key === 'person' ? 'wants a call' : fields.find((field) => field.key === key)?.label.toLowerCase() || '')
  const facts = [...count(read.services, 'service', 'services'), ...count(read.prices, 'price', 'prices')]
  const chips = !messages.length ? questions.map((item) => item[language]) : busy || full ? [] : replies

  return (
    <div className={`${css.page} ${dock ? css.docked : ''}`} style={{ '--brand': look.brand, '--on-brand': look.onBrand, '--accent': look.accent, '--soft': look.soft, '--line': look.line, '--deep': look.deep } as CSSProperties}>
      <header className={css.top}>
        <img className={css.elevaris} src="https://images.leadconnectorhq.com/image/f_webp/q_80/r_1200/u_https://assets.cdn.filesafe.space/vcgPZLa7MnNoipCvFFDA/media/48482e69-0d38-4a97-97f8-10e512f222a3.png" alt="Elevaris" />
        <span className={css.private}>Private demo</span>
      </header>

      <div className={css.hero}>
        <p className={css.kicker}>{hello ? `Hi ${hello}` : partner ? `For ${first(partner)}` : 'Made for your shop'}</p>
        <h1>See the jobs your website is missing.</h1>
        <p>Ask it what a customer would ask. Then look at what you would receive, even while you’re under a car.</p>
        <ul className={css.pills}><li>30 days free</li><li>No card</li><li>We set it up</li></ul>
        <p className={css.read}>It knows <b>{domain}</b>{facts.length ? <>, {facts.join(' and ')}</> : null}, how this trade works, and anything you add that isn’t on the website.</p>
      </div>

      <div className={css.stage} ref={stage}>
        <div className={css.switch} role="tablist" aria-label="Whose view">
          <button type="button" role="tab" id="tab-customer" aria-controls="view-customer" aria-selected={view === 'customer'} onClick={() => show('customer', 'tab')}>Customer</button>
          <button type="button" role="tab" id="tab-owner" aria-controls="view-owner" aria-selected={view === 'owner'} onClick={() => show('owner', 'tab')}>
            You receive{unseen.length ? <span key={unseen.length} className={css.badge} aria-label={`${unseen.length} new`}>{unseen.length}</span> : null}
          </button>
        </div>

        <section id="view-customer" aria-label="What your customer sees" className={`${css.card} ${css.chat} ${view === 'customer' ? '' : css.away}`}>
          <div className={css.bar}>
            {logo ? <span className={css.plate} data-plate={plate}><img src={logo} alt={`${business} logo`} /></span> : null}
            <span className={css.who}><strong>{business}</strong><small>{text.role}</small></span>
            <span className={css.languages} role="group" aria-label="Language">
              {(['en', 'es'] as const).map((item) => <button key={item} type="button" aria-pressed={language === item} aria-label={item === 'en' ? 'English' : 'Español'} onClick={() => { setLanguage(item); if (item === 'es') track('chat_clicked', { what: 'spanish' }) }}>{item.toUpperCase()}</button>)}
            </span>
            {messages.length ? <button type="button" className={css.icon} onClick={() => { restart(); setUnseen([]); setFresh([]); track('chat_clicked', { what: 'restart' }) }} aria-label={text.again} title={text.again}><RotateCcw size={17} /></button> : null}
          </div>

          <div className={css.log} ref={log} role="log" aria-live="polite" lang={language}>
            <Bubble message={{ id: 0, role: 'assistant', text: greeting[language] }} text={text} />
            {messages.map((message) => <Bubble key={message.id} message={message} text={text} />)}
            {full && !accepted ? <button type="button" className={css.inline} onClick={() => openStart('limit')}>{START}</button> : null}
            {chips.length ? (
              <div className={css.chips} data-start={!messages.length || undefined}>
                {chips.map((chip, index) => <button key={chip} type="button" onClick={() => ask(chip, { index, from: messages.length ? 'followup' : 'start' })}>{chip}</button>)}
              </div>
            ) : null}
          </div>

          {unseen.length ? (
            <button type="button" className={css.notice} onClick={() => show('owner', 'notice')}>
              <span>You just received: <b>{news.map(label).join(', ')}</b></span><ArrowRight size={17} />
            </button>
          ) : null}
          <form className={css.composer} onSubmit={(event) => { event.preventDefault(); ask(draft) }}>
            <textarea
              ref={input} rows={1} value={draft} maxLength={600} placeholder={text.write} aria-label={text.write} disabled={full} enterKeyHint="send"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); ask(draft) } }}
            />
            <button type="submit" aria-label={text.send} disabled={!draft.trim() || busy || full}><ArrowUp size={20} /></button>
          </form>
          <p className={css.small}>{text.note} {business}.</p>
        </section>

        <section id="view-owner" aria-label="What you receive" className={`${css.card} ${css.owner} ${view === 'owner' ? '' : css.away}`}>
          <Sheet lead={lead} fields={fields} fresh={fresh} status={status} known={known} spanish={language === 'es' && messages.length > 0} />
          <button type="button" className={css.back} onClick={() => show('customer', 'tab')}>Back to the chat</button>
        </section>
      </div>

      {answers >= 1 && !accepted ? (
        <div className={css.bridge} data-has-start>
          <p><b>This can answer on {domain}.</b> 30 days free. No card.</p>
          <button type="button" onClick={() => openStart('bar')}>{START}</button>
        </div>
      ) : null}
      {accepted ? <p className={css.yes}><Check size={20} strokeWidth={3} />You’re in. We’ll text you to get started.</p> : null}

      <Sell business={business} domain={domain} job={job} read={read} accepted={accepted} onStart={openStart} track={track} />

      <footer className={css.legal}>
        <p>This is an independent demonstration by Elevaris, made from public information on {domain}. {business} did not order or approve it. The contact on the lead is a sample. What you type is saved for 90 days so we can see how the demo was used, then deleted. Nothing is booked and no message is sent to the shop.</p>
      </footer>

      {dock ? <div className={css.dock}><button type="button" onClick={() => openStart('sticky')}>{START}</button><small>No card. You decide on day 28.</small></div> : null}
      <Start open={start} demo={demo} domain={domain} owner={owner} visit={visit} track={track} onClose={() => setStart(false)} onDone={() => setAccepted(true)} />
    </div>
  )
}

function Bubble({ message, text }: { message: Message; text: typeof TEXT['en'] }) {
  if (message.role === 'user') return <p className={css.mine}>{message.text}</p>
  if (message.state === 'failed') return <p className={css.theirs} data-note>{text.failed}</p>
  if (message.state === 'limit') return <p className={css.theirs} data-note>{text.limits[message.text as keyof typeof text.limits] || text.limits.day}</p>
  if (!message.text) return <p className={css.theirs} aria-label="…"><span className={css.dots}><i /><i /><i /></span></p>
  return <p className={css.theirs}>{message.text}</p>
}

const STATUS = { new: 'Waiting for a customer', collecting: 'Collecting details', qualified: 'Qualified lead' }

function Sheet({ lead, fields, fresh, status, known, spanish }: { lead: Lead; fields: Field[]; fresh: string[]; status: keyof typeof STATUS; known: number; spanish: boolean }) {
  const car = [lead.fields.year, lead.fields.vehicle].filter(Boolean).join(' ')
  return (
    <>
      <div className={css.head}>
        <span className={css.status} data-status={status}>{status === 'qualified' ? <Check size={15} strokeWidth={3} /> : null}{STATUS[status]}</span>
        <span className={css.known}>{known} of {fields.length} details</span>
      </div>
      <div className={css.progress} role="progressbar" aria-label="Details collected" aria-valuemin={0} aria-valuemax={fields.length} aria-valuenow={known}>{fields.map((field, index) => <i key={field.key} data-on={index < known || undefined} />)}</div>
      <h2 className={css.title}>{car || lead.fields.service || 'Your next lead'}</h2>
      <p className={css.summary}>{lead.summary || 'Ask something as a customer would. This sheet fills in while you chat.'}</p>

      <dl className={css.rows}>
        <div><dt>Contact</dt><dd>Jamie Rivera, <span className={css.whole}>(555) 010-0142</span> <span className={css.sample}>sample</span></dd></div>
        {fields.map((field) => {
          const value = lead.fields[field.key]
          return <div key={field.key} data-fresh={fresh.includes(field.key) || undefined} data-empty={!value || undefined}><dt>{field.label}</dt><dd key={value}>{value || 'Not mentioned yet'}</dd></div>
        })}
      </dl>
      {lead.question || lead.person || spanish ? (
        <ul className={css.flags}>
          {lead.person ? <li data-fresh={fresh.includes('person') || undefined}><PhoneCall size={17} /><span><b>Wants to talk to a person.</b> Best to call back.</span></li> : null}
          {lead.question ? <li data-fresh={fresh.includes('question') || undefined}><HelpCircle size={17} /><span><b>Your website doesn’t answer this:</b> {lead.question}</span></li> : null}
          {spanish ? <li><Check size={17} /><span>This customer writes in Spanish. Your notes arrive in English.</span></li> : null}
        </ul>
      ) : null}
    </>
  )
}
