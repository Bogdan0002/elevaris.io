'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type Dispatch } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, Check, X } from 'lucide-react'
import type { FenceBusiness } from '@/lib/fence/business'
import { designImage, designPhrase, type FenceDesign } from '@/lib/fence/design'
import {
  REMOVAL_LABELS, SAMPLE_CONTACT, TIMING_LABELS, buildRequest, emptyYard, readLength, requestSentence, setNeedsMeasuring,
  type SampleRequest, type YardForm,
} from '@/lib/fence/request'
import type { Project, ProjectAction } from '@/lib/fence/project'
import { ROOT } from './brand'
import { PlanLength } from './PlanLength'
import s from './fence.module.css'

/**
 * The short step between a design and a request. The design is shown, never asked again.
 * `design` is null for someone who hasn't chosen anything; nothing is filled in on their behalf.
 */
export function Estimate({ open, business, design, chosen, quick, takePicture, onUseExample, onEdit, plan, onSend, onSeeRequest, onClose }: {
  open: boolean
  business: FenceBusiness
  design: FenceDesign
  /** False while the design is still our example. */
  chosen: boolean
  /** Came in through "Just get an estimate". */
  quick: boolean
  takePicture: () => string | null
  onUseExample: () => void
  onEdit: () => void
  /** The yard planner's side of the story, where that experiment is on. The answers are kept with it then. */
  plan?: { project: Project; dispatch: Dispatch<ProjectAction>; onEdit: () => void }
  onSend: (request: SampleRequest) => void
  onSeeRequest: () => void
  onClose: () => void
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className={s.overlay} />
        <Dialog.Content className={`${ROOT} ${s.sheet}`} aria-describedby={undefined} tabIndex={-1}
          // Not the first field: on a phone that would open the keyboard over the form.
          onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement | null)?.focus() }}>
          <EstimateForm {...{ business, design, chosen, quick, takePicture, onUseExample, onEdit, plan, onSend, onSeeRequest }} />
          <Dialog.Close className={s.sheetClose} aria-label="Close"><X size={22} aria-hidden /></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

type FormProps = Omit<Parameters<typeof Estimate>[0], 'open' | 'onClose'>

function EstimateForm({ business, design, chosen, quick, takePicture, onUseExample, onEdit, plan, onSend, onSeeRequest }: FormProps) {
  const [attach, setAttach] = useState(!quick)
  const [own, setOwn] = useState<YardForm>(emptyYard)
  const form = plan ? plan.project.yard : own
  const setForm = plan ? (yard: YardForm) => plan.dispatch({ type: 'yard', yard }) : setOwn
  const drawn = plan?.project.plan.status === 'accepted' ? plan.project.plan.sketch : null
  const [tried, setTried] = useState(false)
  const [sent, setSent] = useState<SampleRequest | null>(null)
  const sending = useRef(false)
  const picture = useRef<string | null>(null)
  const lengthInput = useRef<HTMLInputElement>(null)
  const sentTitle = useRef<HTMLHeadingElement>(null)

  const asking = attach && !chosen
  const included = attach && chosen ? design : null
  const length = drawn ? { feet: null, error: null } : readLength(form, included)
  const error = tried ? length.error : null

  // Taken while the sheet is open, so sending doesn't have to wait for it.
  useEffect(() => {
    if (!attach) return
    const timer = window.setTimeout(() => { picture.current = takePicture() }, 350)
    return () => clearTimeout(timer)
    // The design can't change while the sheet is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attach])

  useEffect(() => { if (sent) sentTitle.current?.focus() }, [sent])

  function send() {
    if (sending.current) return
    if (length.error) {
      setTried(true)
      lengthInput.current?.focus()
      return
    }
    sending.current = true
    const request = buildRequest({
      business,
      design: included,
      form,
      sketch: drawn,
      picture: included && (picture.current ? { src: picture.current, kind: 'live' } : { src: designImage(included), kind: 'matching-render' }),
    })
    onSend(request)
    setSent(request)
  }

  if (sent) return (
    <div className={s.sent}>
      <span className={s.sentMark} aria-hidden><Check size={26} strokeWidth={2.5} /></span>
      <Dialog.Title ref={sentTitle} tabIndex={-1}>Sample request ready</Dialog.Title>
      <p className={s.sentSentence}>{requestSentence(sent)}</p>
      <p>Nothing was sent and no contractor was contacted. The request only exists in this browser tab.</p>
      <button type="button" className={s.button} onClick={onSeeRequest}>See what the installer receives <ArrowRight size={18} aria-hidden /></button>
    </div>
  )

  if (asking) return (
    <div className={s.asking}>
      <Dialog.Title>Is this the look you want?</Dialog.Title>
      <img src={designImage(design)} width={1200} height={800} alt={`Our example: ${designPhrase(design)}`} />
      <p>This is still our example: {designPhrase(design)}. Send it as it is, or let us help you choose.</p>
      <div className={s.askingButtons}>
        <button type="button" className={s.button} onClick={onUseExample}>Use this example</button>
        <button type="button" className={s.buttonLine} onClick={() => setAttach(false)}>Help me choose</button>
      </div>
    </div>
  )

  return (
    <form className={s.form} onSubmit={(event) => { event.preventDefault(); send() }} noValidate>
      <div className={s.formBody}>
        <Dialog.Title>{included ? 'Your fence so far' : 'Get an estimate'}</Dialog.Title>

        {included ? (
          <div className={s.chosen}>
            <img src={designImage(included, 'small')} width={360} height={240} alt="" />
            <p>{designPhrase(included)}</p>
            <button type="button" className={s.textButton} onClick={onEdit}>Edit</button>
          </div>
        ) : (
          <div className={s.undecided}>
            <p>No style chosen yet. That’s fine, we can go through the options together.</p>
            {chosen && <button type="button" className={s.textButton} onClick={() => setAttach(true)}>Add the fence I designed</button>}
          </div>
        )}

        {plan && <PlanLength {...plan} />}
        {!drawn && <fieldset className={s.field}>
          <legend>How long is the fence? <small>Optional</small></legend>
          <div className={s.lengthRow}>
            <label className={s.lengthInput} data-off={form.needsMeasuring || undefined}>
              <span className={s.hiddenText}>Approximate length in feet, gates included</span>
              <input ref={lengthInput} inputMode="decimal" autoComplete="off" placeholder="120" value={form.length} disabled={form.needsMeasuring}
                aria-invalid={Boolean(error)} aria-describedby={error ? 'fence-length-error' : 'fence-length-help'}
                onChange={(event) => setForm({ ...form, length: event.target.value })} />
              <span aria-hidden>ft</span>
            </label>
            <label className={s.tick}>
              <input type="checkbox" checked={form.needsMeasuring} onChange={(event) => { setTried(false); setForm(setNeedsMeasuring(form, event.target.checked)) }} />
              <span aria-hidden>{form.needsMeasuring && <Check size={15} strokeWidth={3} />}</span>
              I need help measuring
            </label>
          </div>
          {error ? <p className={s.error} id="fence-length-error" role="alert">{error}</p> : <p className={s.help} id="fence-length-help">A rough number is enough. Include any gates.</p>}
        </fieldset>}

        <Segments label="Is there an old fence to remove?" name="removal" options={REMOVAL_LABELS} value={form.removal} onChange={(removal) => setForm({ ...form, removal })} />
        <Segments label="When would you like it built?" name="timing" options={TIMING_LABELS} value={form.timing} onChange={(timing) => setForm({ ...form, timing })} />

        <fieldset className={s.field}>
          <legend>How can we reach you?</legend>
          <div className={s.contact}>
            <label><span>First name</span><input readOnly value={SAMPLE_CONTACT.firstName} /></label>
            <label><span>ZIP code</span><input readOnly value={SAMPLE_CONTACT.zip} /></label>
            <label><span>{form.contact === 'email' ? 'Email' : 'Phone'}</span><input readOnly value={form.contact === 'email' ? SAMPLE_CONTACT.email : SAMPLE_CONTACT.phone} /></label>
          </div>
          <div className={s.segments} role="radiogroup" aria-label="Contact by">
            {(['email', 'phone'] as const).map((method) => (
              <label key={method}><input type="radio" name="contact" checked={form.contact === method} onChange={() => setForm({ ...form, contact: method })} /><span>{form.contact === method && <Check size={14} strokeWidth={3} aria-hidden />}{method === 'email' ? 'Email me' : 'Call me'}</span></label>
            ))}
          </div>
          <p className={s.help}>Sample details, so nobody’s real information ends up in the demo.</p>
        </fieldset>
      </div>

      <div className={s.formEnd}>
        <p>Demo only. No contractor will be contacted.</p>
        <button type="submit" className={s.button}>Preview estimate request</button>
      </div>
    </form>
  )
}

function Segments<T extends string>({ label, name, options, value, onChange }: { label: string; name: string; options: Record<T, string>; value: T | null; onChange: (value: T | null) => void }) {
  return (
    <fieldset className={s.field}>
      <legend>{label} <small>Optional</small></legend>
      <div className={s.segments}>
        {(Object.entries(options) as [T, string][]).map(([key, text]) => (
          <label key={key}>
            {/* Clicking the chosen answer again takes it back. */}
            <input type="radio" name={name} checked={value === key} onChange={() => onChange(key)} onClick={() => { if (value === key) onChange(null) }} />
            <span>{value === key && <Check size={14} strokeWidth={3} aria-hidden />}{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
