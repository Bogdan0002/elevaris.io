'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { summary, type Concept } from './options'
import s from './edition.module.css'

export default function Inquiry({ build, dealer, change }: { build: Concept; dealer: boolean; change: (dealer: boolean) => void }) {
  const [ticket, setTicket] = useState<[string,string][]>()
  useEffect(() => setTicket(undefined), [dealer, build])
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const rows: [string,string][] = []
    new FormData(event.currentTarget).forEach((value,key) => {
      if (typeof value === 'string' && value.trim()) rows.push([key, value.trim()])
    })
    setTicket(rows)
    requestAnimationFrame(() => document.getElementById('inquiry-preview')?.focus())
  }
  return <section id="inquiry" className={s.inquiry}>
    <div className={s.wrap}>
      <div>
        <p className={s.eyebrow}>Tecstar Automotive</p>
        <h2>{dealer ? 'Dealer inquiry' : 'Ask about your build.'}</h2>
        <p>{dealer ? 'Tell us about your dealership and which RAM configurations interest your customers.' : 'Tell us which RAM you’re considering and where you’d like to connect with a participating dealer.'}</p>
        <p>Concept preview. Your details stay on this page. Nothing is sent.</p>
      </div>
      <form onSubmit={submit} onInput={() => setTicket(undefined)}>
        <div className={s.buyer} role="group" aria-label="Inquiry type">
          {['Individual buyer','Dealership'].map((name,i) => <button key={name} type="button" aria-pressed={dealer === Boolean(i)} onClick={() => {setTicket(undefined);change(Boolean(i))}}>{name}</button>)}
          <input type="hidden" name="Inquiry type" value={dealer ? 'Dealership' : 'Individual buyer'}/>
        </div>
        <label className={s.wide}>Preferred configuration<textarea name="Preferred configuration" value={summary(build)} readOnly rows={7}/></label>
        {dealer && <label className={s.wide}>Dealership name<input name="Dealership" autoComplete="organization" required/></label>}
        <label>Name<input name="Name" autoComplete="name" required maxLength={100}/></label>
        <label>Phone<input name="Phone" type="tel" autoComplete="tel" required minLength={7} maxLength={25}/></label>
        <label>Email<input name="Email" type="email" autoComplete="email" required/></label>
        <label>ZIP code<input name="ZIP code" inputMode="numeric" autoComplete="postal-code" required pattern="[0-9]{5}" maxLength={5} title="Five-digit ZIP code"/></label>
        <label>Interested RAM model<input name="RAM model" defaultValue="RAM 1500" required maxLength={100}/></label>
        <label>Purchase timeframe<select name="Timeframe" defaultValue="" required>
          <option value="" disabled>Choose timeframe</option>
          {['Within 30 days','1–3 months','3–6 months','6+ months','Researching options'].map(t => <option key={t}>{t}</option>)}
        </select></label>
        <label className={s.wide}>Additional information (optional)<textarea name="Additional information" rows={3} maxLength={1200}/></label>
        <button className={s.primary} type="submit">Preview {dealer ? 'dealer' : 'buyer'} inquiry <ArrowRight/></button>
        <a href="#builder" className={s.secondary}>Edit build</a>
        {ticket && <div className={s.ticket} id="inquiry-preview" tabIndex={-1} role="status">
          <h3><Check size={18}/> Inquiry preview</h3>
          <p>Nothing was sent. Contact Tecstar directly to discuss this build.</p>
          <dl>{ticket.map(([key,text]) => <div key={key}><dt>{key}</dt><dd>{text}</dd></div>)}</dl>
        </div>}
      </form>
    </div>
  </section>
}
