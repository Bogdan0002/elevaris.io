'use client'

import { BookOpen, Globe, SlidersHorizontal, ArrowRight, Check, Minus, Phone, Plus, Share2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Job } from '@/lib/ai-chat/knowledge'
import { REASONS, type BrowserEvent, type Click, type From, type Reason, type Section } from '@/lib/ai-chat/track-list'
import css from './chat.module.css'

export const START = 'Start my 30-day free trial'
export const PRICE = 59
export type Track = (event: BrowserEvent, details?: Record<string, string | number>) => void

interface Props { business: string; domain: string; job?: Job; read: { services: number; prices: number }; accepted: boolean; onStart: (from: From) => void; track: Track }

const QUESTIONS: Array<[Click, string, string]> = [
  ['wrong', 'What if it says something wrong?', 'It uses your website, what we add for this trade, and anything you give us. If it doesn’t know a price or an answer, it says so and passes the question to you.'],
  ['change', 'Do I have to change my website?', 'No. It’s one line of code on the website you already have. We can add it, your website person can, or you can.'],
  ['after', 'What happens after 30 days?', `Around day 28 we ask if you want to keep it. If yes, it’s $${PRICE} a month and you can cancel anytime. If no, we switch it off and you owe nothing.`],
  ['myself', 'Can I answer customers myself?', 'Yes. Every chat shows up in the app on your phone, and you can step in and reply yourself.'],
  ['booking', 'Does it book jobs on its own?', 'It finds out what the customer needs and which day they want, then hands that to you. You confirm the job.'],
  ['nobody', 'What if nobody writes?', 'Then your reports will show that, and you can let the trial end without paying a cent.'],
]

/** Reports a part of the page once it has been on screen. */
function useSeen(track: Track) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!root.current) return
    const watch = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      watch.unobserve(entry.target)
      const name = (entry.target as HTMLElement).dataset.section
      if (name === 'offer') track('chat_pricing_viewed'); else track('chat_section_seen', { section: name as Section })
    }), { rootMargin: '0px 0px -35% 0px' })
    root.current.querySelectorAll('[data-section]').forEach((item) => watch.observe(item))
    return () => watch.disconnect()
  }, [track])
  return root
}

export function Sell({ business, domain, job, read, accepted, onStart, track }: Props) {
  const root = useSeen(track)
  const button = (from: From) => (accepted ? <p className={css.yes}><Check size={20} strokeWidth={3} />Request received. We’ll text you to get started.</p> : <button type="button" className={css.primary} onClick={() => onStart(from)}>{START} <ArrowRight size={17}/></button>)
  const sources = [
    { Icon: Globe, title: 'Your website', copy: `We start with ${domain}, including ${read.services > 1 ? read.services + ' listed services' : 'your services'} and ${read.prices > 1 ? read.prices + ' listed prices' : 'any prices you publish'}.` },
    { Icon: BookOpen, title: 'Industry knowledge', copy: 'We add trade-specific questions and reference material to the knowledge base so it knows which details to ask for.' },
    { Icon: SlidersHorizontal, title: 'Your instructions', copy: 'Give us policies, service limits or answers to common questions. You choose what it can share without adding a page to your site.' },
  ]
  return (
    <div ref={root}>
      <section className={css.inner}>
        <p className={css.kicker}>Behind the answers</p>
        <h2>How your assistant knows what to say</h2>
        <div className={css.sources}>{sources.map(({ Icon, title, copy }) => <article key={title}><Icon size={24}/><h3>{title}</h3><p>{copy}</p></article>)}</div>
      </section>
      <section className={`${css.inner} ${css.math}`} data-section="math"><Money job={job} track={track} /></section>
      <section className={`${css.inner} ${css.offer}`} data-section="offer" data-has-start>
        <div>
          <p className={css.kicker}>For {business}</p>
          <h2>Try it on your own website.</h2>
          <ul>{['Setup and installation included', '24/7 chat in English and Spanish', 'Lead details and conversations on your phone', 'Take over a conversation anytime', 'Weekly reports on questions and leads'].map(item => <li key={item}><Check size={17}/>{item}</li>)}</ul>
        </div>
        <div className={css.total}>
          <h3><strong>$0</strong> for 30 days</h3>
          <p>Then ${PRICE}/month only if you choose to continue.</p>
          {button('offer')}
          <small>No credit card required. Cancel anytime.</small>
        </div>
      </section>
      <section className={css.days} data-section="days">
        <div className={css.inner}>
          <h2>What happens after you sign up?</h2>
          <ol>
            <li><b>Before launch</b><span>We text you to arrange setup. You check the assistant before it goes live on {domain}.</span></li>
            <li><b>Every 7 days</b><span>See who wrote, what they wanted and which leads came in. Your 30 days start at launch.</span></li>
            <li><b>Day 28</b><span>We ask if you want to keep it. If you don’t opt in, your trial ends at no charge.</span></li>
          </ol>
        </div>
      </section>

      <section className={`${css.inner} ${css.questions}`} data-section="questions">
        <h2>What shop owners ask us</h2>
        <div>{QUESTIONS.map(([id, question, answer]) => <details key={id} onToggle={(event) => { if (event.currentTarget.open) track('chat_clicked', { what: id }) }}><summary>{question}<Plus size={20} /></summary><p>{answer}</p></details>)}</div>
      </section>

      <section className={css.end} data-section="end" data-has-start>
        <div className={css.inner}>
          <h2>Let it answer for 30 days. Then decide.</h2>
          <div className={css.act}>
            {button('end')}
            <div className={css.pair}>
              <a href="tel:+18555327511" onClick={() => track('chat_clicked', { what: 'call' })}><Phone size={18} />Call us</a>
              <Share track={track} />
            </div>
          </div>
          {accepted ? null : <Decline track={track} />}
        </div>
      </section>
    </div>
  )
}

function Money({ job, track }: { job?: Job; track: Track }) {
  const [price, setPrice] = useState(String(job?.amount ?? 150))
  const [jobs, setJobs] = useState(1)
  const told = useRef(false)
  const tell = () => { if (!told.current) { told.current = true; track('chat_clicked', { what: 'math' }) } }
  const step = (by: number) => { tell(); setJobs((now) => Math.min(30, Math.max(1, now + by))) }
  const monthJobs = jobs * 52 / 12
  const extra = Math.round(Number(price) * monthJobs), left = extra - PRICE
  const usd = (value: number) => `${value < 0 ? '−' : ''}$${Math.abs(value).toLocaleString('en-US')}`
  return (
    <>
      <div className={css.words}>
        <p className={css.kicker}>Revenue calculator</p><h2>What could an extra job be worth?</h2>
        <p>{job ? <>We used {job.from ? 'the starting price' : 'your price'} for “{job.name}”{job.size ? ` (${job.size})` : ''}. </> : 'We used $150 as an example. '}Adjust both numbers to see a monthly estimate based on 52 weeks a year. Actual bookings and costs vary.</p>
      </div>
      <div className={css.sum}>
        <div className={css.line}><span id="jobs">Extra jobs a week</span><span className={css.step} role="group" aria-labelledby="jobs"><button type="button" aria-label="One less" disabled={jobs <= 1} onClick={() => step(-1)}><Minus size={18} /></button><output aria-live="polite">{jobs}</output><button type="button" aria-label="One more" disabled={jobs >= 30} onClick={() => step(1)}><Plus size={18} /></button></span></div>
        <label className={css.line}><span>Average job value</span><span className={css.money}>$<input inputMode="numeric" value={price} maxLength={5} onChange={(event) => { tell(); setPrice(event.target.value.replace(/\D/g, '')) }} /></span></label>
        <div className={css.line}><span>≈ {Number(monthJobs.toFixed(1))} jobs/month</span><span>{usd(extra)}</span></div>
        <div className={css.line}><span>Monthly fee after trial</span><span>−${PRICE}</span></div>
        <div className={css.left}><span>Monthly revenue after the fee<br/><small>Before other costs</small></span><strong aria-live="polite">{price ? usd(left) : '—'}</strong></div>
      </div>
    </>
  )
}

function Share({ track }: { track: Track }) {
  const [note, setNote] = useState('')
  const share = async () => {
    track('chat_clicked', { what: 'share' })
    const url = window.location.href.split(/[?#]/)[0]
    try {
      if (navigator.share) await navigator.share({ title: document.title, url })
      else { await navigator.clipboard.writeText(url); setNote('Link copied') }
    } catch { /* closed again */ }
  }
  return <button type="button" onClick={() => void share()}><Share2 size={18} />{note || 'Show a partner'}</button>
}

function Decline({ track }: { track: Track }) {
  const [reason, setReason] = useState<Reason>()
  if (reason) return <p className={css.no} role="status">Thanks for telling us. The demo stays here if you change your mind.</p>
  return (
    <details className={css.no}>
      <summary>Not for you? Tell us why in one tap</summary>
      <div>{(Object.keys(REASONS) as Reason[]).map((key) => <button key={key} type="button" onClick={() => { setReason(key); track('chat_declined', { reason: key }) }}>{{ price: 'Too expensive', work: 'I have enough work', visitors: 'Few people visit my website', self: 'I answer customers myself', later: 'Maybe later' }[key]}</button>)}</div>
    </details>
  )
}
