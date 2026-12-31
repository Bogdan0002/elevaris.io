'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, Check, Loader2, X } from 'lucide-react'
import type { FenceBusiness } from '@/lib/fence/business'
import { designImage, designPhrase } from '@/lib/fence/design'
import type { FenceDetails, Track } from '@/lib/fence/events'
import { gateLabel } from '@/lib/fence/gates'
import { layoutOf, layoutReview, lookOf, type Project, type ProjectAction } from '@/lib/fence/project'
import type { XY } from '@/lib/fence/route'
import { feet, isExample, readRoute } from '@/lib/fence/route'
import { REMOVAL_LABELS, SAMPLE_CONTACT, SAMPLE_LABEL, TIMING_LABELS, buildRequest, checkContact, readLength, requestSentence, setNeedsMeasuring, type Contact, type ContactErrors, type ContactField, type FenceRequest } from '@/lib/fence/request'
import { visitOf } from '@/lib/fence/track'
import { rootOf } from './brand'
import { LayoutReview } from './LayoutReview'
import { SketchDrawing } from './PlanDrawing'
import s from './fence.module.css'
import r from './request.module.css'

interface Props {
  business: FenceBusiness
  project: Project
  act: (action: ProjectAction) => void
  /** Came in without designing anything. */
  quick: boolean
  /** Only one the homeowner confirmed. */
  address?: string
  house: readonly XY[] | null
  takePicture: () => string | null
  onEdit: (what: 'fence' | 'yard') => void
  /** A demo request, for the tab's own inbox. */
  onSent: (request: FenceRequest) => void
  onSeeRequest: () => void
  onClose: () => void
  track: Track
  /** A real request was stored. The only moment that may count as a conversion. */
  onSaved?: (id: string) => void
  /** The company's own website, for the way back. */
  mainSite?: string
}
type Answer = { request: FenceRequest; reference: string; estimate?: { lowCents: number; highCents: number } | null }
const ISSUE: Record<ContactField | 'length', NonNullable<FenceDetails['issue']>> = { firstName: 'first-name', zip: 'zip', email: 'email', phone: 'phone', length: 'length' }
const money = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

/**
 * The same request keeps its number, so a second try after a lost answer can't become a second lead. That also holds when
 * the form was closed in between. Another answer or another design makes it another request.
 */
function keyFor(slug: string, content: unknown): string {
  // Only a fingerprint is kept, never what someone typed.
  let print = 5381
  for (const letter of JSON.stringify(content)) print = (Math.imul(print, 33) ^ letter.charCodeAt(0)) >>> 0
  const name = `fence-request:${slug}`
  try {
    const kept = JSON.parse(sessionStorage.getItem(name) ?? 'null') as { print: number; key: string } | null
    if (kept?.print === print && kept.key) return kept.key
    const made = { print, key: crypto.randomUUID() }
    sessionStorage.setItem(name, JSON.stringify(made))
    return made.key
  } catch { return keys.get(print) ?? (keys.set(print, crypto.randomUUID()), keys.get(print)!) }
}
/** For browsers that block storage. */
const keys = new Map<number, string>()

export function RequestForm(props: Props) {
  const { onClose, business, project, act, onEdit, track } = props
  // Every way to a request ends up here, so this is the one place that asks about the line.
  const review = layoutReview(project)
  const [answered, setAnswered] = useState<{ at: number; include: boolean } | null>(null)
  // Whoever changed something gets it attached, whichever button they used. One tap takes it off again.
  const [worked] = useState(project.chosen || layoutOf(project) === 'confirmed')
  const look = rootOf(business, `${s.dialog} ${review ? r.ask : r.request}`)
  const decide = (include: boolean, help = false) => {
    act(include ? { type: 'accept' } : { type: 'exclude', help })
    track(include ? 'layout_confirmed' : 'layout_skipped')
    setAnswered({ at: performance.now(), include })
  }
  return (
    <Dialog.Root open onOpenChange={(next) => { if (!next) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className={s.overlay} />
        <Dialog.Content {...look} aria-describedby={undefined} tabIndex={-1}
          // Not the first field: on a phone that would open the keyboard over the form.
          onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement | null)?.focus() }}>
          {review
            ? <LayoutReview project={project} review={review} onInclude={() => decide(true)} onSkip={() => decide(false)} onHelp={() => decide(false, true)} onEdit={() => onEdit('yard')} />
            : <Form {...props} quick={props.quick && !worked && !answered?.include} answered={answered?.at} />}
          <Dialog.Close className={s.dialogClose} aria-label="Close"><X size={22} aria-hidden /></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Form({ business, project, act, quick, address, house, takePicture, onEdit, onSent, onSeeRequest, track, answered, onSaved, mainSite }: Props & { answered?: number }) {
  const demo = business.mode === 'demo'
  const { design, sketch, yard: form } = project
  const [attach, setAttach] = useState(!quick)
  const [errors, setErrors] = useState<ContactErrors & { length?: string }>({})
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const body = useRef<HTMLFormElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const picture = useRef<string | null>(null)
  const trap = useRef<HTMLInputElement>(null)
  const accepted = attach && layoutOf(project) === 'confirmed'
  /** A line on the sample yard goes along, but the length of the real one is still open. */
  const example = isExample(sketch)
  const route = readRoute(sketch)
  const contact = demo ? SAMPLE_CONTACT : form.contact
  const set = (patch: Partial<typeof form>) => act({ type: 'yard', yard: { ...form, ...patch } })
  const setContact = (patch: Partial<Contact>) => { setErrors({}); set({ contact: { ...form.contact, ...patch } }) }

  useEffect(() => { track('request_started', { path: quick ? 'quick' : 'design' }) }, [quick, track])
  useEffect(() => { if (!demo && address && !form.contact.address) set({ contact: { ...form.contact, address } }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Taken while the form is open, so sending doesn't wait for it.
  useEffect(() => {
    if (!attach) return
    const timer = window.setTimeout(() => { picture.current = takePicture() }, 350)
    return () => clearTimeout(timer)
    // The design can't change while the form is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attach])
  useEffect(() => { if (answer) title.current?.focus() }, [answer])
  useEffect(() => { if (answered) title.current?.focus({ preventScroll: true }) }, [answered])

  function show(found: ContactErrors & { length?: string }) {
    setErrors(found)
    for (const field of Object.keys(found) as (ContactField | 'length')[]) track('validation_issue', { issue: ISSUE[field] })
    window.setTimeout(() => {
      const first = body.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
      first?.focus({ preventScroll: true })
      first?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }, 0)
  }

  async function send() {
    // The second half of a double tap on "Include my layout" lands on the button that took its place.
    if (sending || (answered && performance.now() - answered < 600)) return
    const length = accepted && !example ? null : readLength(form, attach ? sketch.gates : []).error
    const found = { ...(length ? { length } : {}), ...(demo ? {} : checkContact(form.contact, form.method)) }
    if (Object.keys(found).length) return show(found)
    setFailed(null)
    const image = designImage(lookOf(project))
    const request = buildRequest({
      business, form, house, accepted, suggested: Boolean(project.proposal), design: attach ? design : null, sketch: attach ? sketch : null,
      picture: attach ? (picture.current ? { src: picture.current, kind: 'live' } : { src: image.src, kind: 'matching-render' }) : null,
    })
    if (demo) {
      onSent(request)
      track('submit_succeeded', { path: attach ? 'design' : 'quick', length: request.yard.lengthStatus })
      return setAnswer({ request, reference: request.reference })
    }
    setSending(true)
    const key = keyFor(business.slug, { design: attach ? design : null, sketch: attach ? sketch : null, accepted, form })
    try {
      const response = await fetch('/api/fence/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: business.slug, key, request, website: trap.current?.value ?? '', visit: visitOf(business.slug) }) })
      const reply = await response.json() as { ok: true; reference: string; estimate?: Answer['estimate']; measure?: boolean } | { ok: false; code: 'invalid' | 'limited' | 'closed' | 'server'; fields?: ContactErrors }
      if (reply.ok && reply.measure) onSaved?.(key)
      if (reply.ok) return setAnswer({ request, reference: reply.reference, estimate: reply.estimate })
      track('submit_failed', { reason: reply.code === 'closed' ? 'unavailable' : reply.code })
      if (reply.fields && Object.keys(reply.fields).length) return show(reply.fields)
      setFailed(reply.code === 'limited' ? 'That was a lot of requests in a short time. Please try again in a few minutes.' : reply.code === 'closed' ? 'This company isn’t taking requests here right now.' : reply.code === 'invalid' ? 'Something in the request wasn’t accepted. Please check your answers and send it again.' : 'It didn’t go through. Nothing is lost, please send it again.')
    } catch {
      track('submit_failed', { reason: 'offline' })
      setFailed('No connection. Your answers are still here, so you can send it again in a moment.')
    } finally {
      setSending(false)
    }
  }

  if (answer) return (
    <div className={r.done} data-picture={Boolean(answer.request.picture) || undefined}>
      {answer.request.picture && <img src={designImage(lookOf(project)).src} width={1200} height={800} alt="" />}
      <span className={r.tick} aria-hidden><Check size={28} strokeWidth={2.4} /></span>
      <Dialog.Title ref={title} tabIndex={-1}>{demo ? 'Sample request ready' : 'Request received'}</Dialog.Title>
      <p className={r.sentence}>{requestSentence(answer.request)}</p>
      {answer.estimate && <p className={r.range}><strong>{money(answer.estimate.lowCents)} to {money(answer.estimate.highCents)}</strong><br />A first range only. The price is confirmed after a visit.</p>}
      {business.pricing === 'instant-range' && !demo && !answer.estimate && <p>{business.name} needs to look at this one before giving a price.</p>}
      {demo
        ? <><p>Nothing was sent. This request only exists in this browser tab.</p><button type="button" className={s.button} onClick={onSeeRequest}>See what the installer receives <ArrowRight size={18} aria-hidden /></button></>
        : <><p>{business.name} has your request and knows that you prefer {form.method === 'email' ? 'email' : 'a phone call'}. Your number is <strong>{answer.reference}</strong>.</p>{business.nextStep && <p>{business.nextStep}</p>}</>}
      {mainSite && <a className={r.site} href={mainSite} onClick={() => track('main_site_clicked')}>Back to the {business.wordmark.main} website</a>}
    </div>
  )

  const text = (field: ContactField | 'lastName' | 'address', label: string, props: React.InputHTMLAttributes<HTMLInputElement>, optional = false) => {
    const error = errors[field as ContactField]
    return (
      <div className={r.text}>
        <label className={s.label} htmlFor={`request-${field}`}>{label}{optional && <small> Optional</small>}</label>
        <input id={`request-${field}`} name={field} className={s.input} readOnly={demo} value={contact[field]} aria-invalid={Boolean(error)} aria-describedby={error ? `request-${field}-error` : undefined} onChange={(event) => setContact({ [field]: event.target.value })} {...props} />
        {error && <p className={s.error} id={`request-${field}-error`}>{error}</p>}
      </div>
    )
  }
  const email = text('email', 'Email', { type: 'email', autoComplete: 'email', inputMode: 'email', required: form.method === 'email' }, form.method !== 'email')
  const phone = text('phone', 'Phone', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', required: form.method === 'phone' }, form.method !== 'phone')

  return (
    <form ref={body} className={r.form} noValidate onSubmit={(event) => { event.preventDefault(); void send() }}>
      <div className={r.body}>
        <Dialog.Title ref={title} tabIndex={-1}>{attach ? 'Send my design' : 'Request a free estimate'}</Dialog.Title>
        <p className={r.intro}>{demo ? 'This is what a homeowner fills in. The company is made up and nothing is sent.' : `This goes to ${business.name}. ${business.nextStep ?? 'You don’t need measurements, and nothing here is an order.'}`}{!demo && business.pricing === 'email-range' && ' You also get a first price range by email.'}</p>

        {attach ? (
          <section className={r.summary} aria-label="Your design">
            <img src={designImage(lookOf(project)).src} width={1200} height={800} alt="" />
            <div>
              <h3>{project.chosen ? 'Your fence' : 'Our example, unless you change it'}</h3>
              <p>{designPhrase(lookOf(project))}</p>
              <div className={r.links}>
                <button type="button" className={s.link} onClick={() => onEdit('fence')}>Change</button>
                <button type="button" className={s.link} onClick={() => setAttach(false)}>I’m not sure yet</button>
              </div>
            </div>
            {accepted && (
              <div className={r.line}>
                <SketchDrawing sketch={sketch} />
                <div>
                  {example && <p className={r.example}>{SAMPLE_LABEL}</p>}
                  <p><strong>{example ? '' : 'About '}{feet(route.totalFt)}</strong>{route.gates.length > 0 && `, ${feet(route.netFt)} without the gates`}</p>
                  <p className={s.help}>{example ? 'It goes along as an example. It isn’t your length.' : 'From your drawing. Checked on site.'}</p>
                  {route.unplaced.map((gate) => <p key={gate.id} className={s.help}>{gateLabel(gate)}: position decided on site.</p>)}
                  <div className={r.links}>
                    <button type="button" className={s.link} onClick={() => onEdit('yard')}>Edit</button>
                    <button type="button" className={s.link} onClick={() => { act({ type: 'exclude' }); track('layout_skipped') }}>Leave it out</button>
                  </div>
                </div>
              </div>
            )}
          </section>
        ) : (
          <section className={r.open}>
            <p>No style needed. You can go through the options together when they visit.</p>
            {(project.chosen || !quick) && <button type="button" className={s.link} onClick={() => setAttach(true)}>Add the fence I designed</button>}
          </section>
        )}

        {(!accepted || example) && (
          <fieldset className={s.field}>
            <legend>{accepted ? 'How long is your own fence line?' : 'How long is the fence?'} <small>Optional</small></legend>
            <div className={r.length}>
              <label className={r.feet}>
                <span className={s.hiddenText}>Approximate length in feet, gates included</span>
                <input className={s.input} inputMode="decimal" autoComplete="off" placeholder="120" value={form.length} disabled={form.needsMeasuring} aria-invalid={Boolean(errors.length)} aria-describedby="request-length-help" onChange={(event) => { setErrors({}); set({ length: event.target.value }) }} />
                <span aria-hidden>ft</span>
              </label>
              <label className={s.tick}><input type="checkbox" checked={form.needsMeasuring} onChange={(event) => { setErrors({}); act({ type: 'yard', yard: setNeedsMeasuring(form, event.target.checked) }) }} /><span aria-hidden>{form.needsMeasuring && <Check size={15} strokeWidth={3} />}</span>Please help me measure</label>
            </div>
            <p id="request-length-help" className={errors.length ? s.error : s.help}>{errors.length ?? 'A rough number is enough. Include any gates.'}</p>
            {attach && !accepted && business.features.planner && route.ok && <button type="button" className={s.link} onClick={() => { act({ type: 'accept' }); track('layout_confirmed') }}>Include the line I drew{example ? '' : `, ${feet(route.totalFt)}`}</button>}
          </fieldset>
        )}
        <Choice label="Is there an old fence to remove?" name="removal" options={REMOVAL_LABELS} value={form.removal} onChange={(removal) => set({ removal })} />
        <Choice label="When would you like it built?" name="timing" options={TIMING_LABELS} value={form.timing} onChange={(timing) => set({ timing })} />

        <fieldset className={`${s.field} ${r.person}`}>
          <legend>How can we reach you?</legend>
          {demo && <p className={s.help}>Sample details, so nobody’s real information ends up in the demo.</p>}
          <div className={s.choices} role="radiogroup" aria-label="Preferred contact">
            {(['email', 'phone'] as const).map((method) => <label key={method}><input type="radio" name="method" checked={form.method === method} onChange={() => { setErrors({}); set({ method }) }} /><span>{method === 'email' ? 'Email me' : 'Call me'}</span></label>)}
          </div>
          <div className={r.grid}>
            {text('firstName', 'First name', { autoComplete: 'given-name', required: true })}
            {demo && text('zip', 'ZIP code', {})}
            {!demo && text('lastName', 'Last name', { autoComplete: 'family-name' }, true)}
            {form.method === 'email' ? email : phone}
            {!demo && (form.method === 'email' ? phone : email)}
            {!demo && text('zip', 'ZIP code', { autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 10, required: true })}
            {!demo && text('address', 'Street address', { autoComplete: 'street-address' }, true)}
          </div>
        </fieldset>
        <div className={s.field}>
          <label className={s.label} htmlFor="request-comments">Anything else? <small>Optional</small></label>
          <textarea id="request-comments" className={s.input} rows={3} maxLength={2000} value={form.comments} placeholder="A dog, a pool, a tree on the line" onChange={(event) => set({ comments: event.target.value })} />
        </div>
        {!demo && <label className={s.tick}><input type="checkbox" checked={form.marketing} onChange={(event) => set({ marketing: event.target.checked })} /><span aria-hidden>{form.marketing && <Check size={15} strokeWidth={3} />}</span><span>Send me offers and news from time to time. <small className={s.help}>Not needed for the estimate.</small></span></label>}
        {!demo && <input ref={trap} className={r.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden />}
      </div>

      <div className={r.end}>
        {failed && <p className={s.error} role="alert">{failed}</p>}
        <button type="submit" className={s.button} disabled={sending}>{sending ? <><Loader2 size={18} className={s.spin} aria-hidden /> Sending</> : demo ? 'Preview my request' : attach ? 'Send my design' : 'Request a free estimate'}</button>
      </div>
    </form>
  )
}

function Choice<T extends string>({ label, name, options, value, onChange }: { label: string; name: string; options: Record<T, string>; value: T | null; onChange: (value: T | null) => void }) {
  return (
    <fieldset className={s.field}>
      <legend>{label} <small>Optional</small></legend>
      <div className={s.choices}>
        {(Object.entries(options) as [T, string][]).map(([key, text]) => (
          // Tapping the chosen answer again takes it back.
          <label key={key}><input type="radio" name={name} checked={value === key} onChange={() => onChange(key)} onClick={() => { if (value === key) onChange(null) }} /><span>{text}</span></label>
        ))}
      </div>
    </fieldset>
  )
}
