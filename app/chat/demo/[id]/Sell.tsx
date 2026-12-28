'use client'

import { Check, Minus, Phone, Plus, Share2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Job } from '@/lib/ai-chat/knowledge'
import { REASONS, type BrowserEvent, type Click, type From, type Reason, type Section } from '@/lib/ai-chat/track-list'
import css from './chat.module.css'

export const START = 'Start my 30 free days'
export const PRICE = 59
export type Track = (event: BrowserEvent, details?: Record<string, string | number>) => void

interface Props { business: string; domain: string; job?: Job; read: { services: number; prices: number }; accepted: boolean; onStart: (from: From) => void; track: Track }

const QUESTIONS: Array<[Click, string, string]> = [
  ['wrong', 'What if it says something wrong?', 'It uses your website, what we add for this trade, and anything you give us. If it doesn’t know a price or an answer, it says so and passes the question to you.'],
  ['change', 'Do I have to change my website?', 'No. It’s one line of code on the website you already have. We can add it, your website person can, or you can.'],
  ['after', 'What happens after 30 days?', `Around day 28 we ask if you want to keep it. If yes, it’s $${PRICE} a month and you can cancel anytime. If no, we switch it off and you owe nothing.`],
  ['myself', 'Can I answer customers myself?', 'Yes. Every chat shows up in the app on your phone, and you can step in and reply yourself.'],
  ['booking', 'Does it book jobs on its own?', 'It finds out what the customer needs and which day they want, then hands that to you. You confirm the job.'],
  ['nobody', 'What if nobody writes?', 'Then your reports will show that, and you switch it off on day 28 without paying a cent.'],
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
  const button = (from: From) => (accepted ? <p className={css.yes}><Check size={20} strokeWidth={3} />You’re in. We’ll text you to get started.</p> : <button type="button" className={css.primary} onClick={() => onStart(from)}>{START}</button>)
  const included = [
    ['Knows your shop', `Your website${read.services > 1 ? `, ${read.services} services` : ''}${read.prices > 1 ? `, ${read.prices} prices` : ''}, plus how this trade works, plus anything you tell us that you don’t want on the website`],
    ['Answers day and night', 'Also while you work, drive or sleep'],
    ['Put on your website', 'By us, by your website person, or by you'],
    ['App on your phone', 'Every chat and lead. Reply yourself whenever you want'],
    ['Customer list', 'Each new contact is saved with what they asked for'],
    ['Report every 7 days', 'Who wrote, what they wanted, what came of it'],
  ]
  return (
    <div ref={root}>
      {job ? <section className={`${css.inner} ${css.math}`} data-section="math"><Money job={job} track={track} /></section> : null}

      <section className={`${css.inner} ${css.offer}`} data-section="offer" data-has-start>
        <div className={css.paper}>
          <header><h2>Everything you get</h2><p>For {business}</p></header>
          <ul>{included.map(([title, more]) => <li key={title}><span><b>{title}</b><small>{more}</small></span><em>included</em></li>)}</ul>
          <div className={css.total}>
            <dl>
              <div><dt>Setup and installation</dt><dd>$0</dd></div>
              <div><dt>Card needed</dt><dd>No</dd></div>
              <div data-big><dt>First 30 days</dt><dd>$0</dd></div>
              <div><dt>After that, only if you keep it</dt><dd>${PRICE} a month</dd></div>
            </dl>
            {button('offer')}
            <p>Who installs it, then your name, email and phone. That’s it.</p>
          </div>
        </div>
      </section>

      <section className={css.days} data-section="days">
        <div className={css.inner}>
          <h2>You decide on day 28, with the numbers in front of you.</h2>
          <ol>
            <li><b>Day 1</b><span>We set it up and it goes on {domain}. You check it first.</span></li>
            <li><b>Days 7, 14, 21, 28</b><span>You get a report: who wrote, what they wanted, which leads came in.</span></li>
            <li><b>Day 28</b><span>One question: keep it, or shut it down? Shutting it down costs nothing.</span></li>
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
  const [price, setPrice] = useState(String(job?.amount || ''))
  const [jobs, setJobs] = useState(1)
  const told = useRef(false)
  const tell = () => { if (!told.current) { told.current = true; track('chat_clicked', { what: 'math' }) } }
  const step = (by: number) => { tell(); setJobs((now) => Math.min(30, Math.max(1, now + by))) }
  const monthJobs = jobs * 4, extra = (Number(price) || 0) * monthJobs, left = extra - PRICE
  const usd = (value: number) => `${value < 0 ? '−' : ''}$${Math.abs(value).toLocaleString('en-US')}`
  return (
    <>
      <div className={css.words}>
        <h2>One extra job pays for it.</h2>
        <p>{job ? <>We started with {job.from ? 'the starting price' : 'your price'} for “{job.name}”{job.size ? ` (${job.size})` : ''}. </> : null}Put in your own numbers. Nobody can promise how many customers will write, so the first 30 days are on us.</p>
      </div>
      <div className={css.sum}>
        <div className={css.line}><span id="jobs">Extra jobs a week</span><span className={css.step} role="group" aria-labelledby="jobs"><button type="button" aria-label="One less" disabled={jobs <= 1} onClick={() => step(-1)}><Minus size={18} /></button><output aria-live="polite">{jobs}</output><button type="button" aria-label="One more" onClick={() => step(1)}><Plus size={18} /></button></span></div>
        <label className={css.line}><span>What a job brings in</span><span className={css.money}>$<input inputMode="numeric" value={price} maxLength={5} onChange={(event) => { tell(); setPrice(event.target.value.replace(/\D/g, '')) }} /></span></label>
        <div className={css.line}><span>That is about {monthJobs} jobs a month</span><span>{usd(extra)}</span></div>
        <div className={css.line}><span>The assistant</span><span>−${PRICE}</span></div>
        <div className={css.left}><span>{left >= 0 ? 'Left for you each month' : 'Short each month'}</span><strong key={left}>{usd(left)}</strong></div>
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
