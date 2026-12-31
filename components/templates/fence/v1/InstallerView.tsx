'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, Copy, Download, Loader2, RotateCcw, X } from 'lucide-react'
import type { FenceBusiness } from '@/lib/fence/business'
import { designImage } from '@/lib/fence/design'
import type { Track } from '@/lib/fence/events'
import { gateRow, missingInfo, planLines, requestRows, requestSentence, requestText, requestedLook, type FenceRequest } from '@/lib/fence/request'
import { rootOf } from './brand'
import { MailView } from './MailView'
import { PlanDrawing } from './PlanDrawing'
import s from './fence.module.css'
import r from './request.module.css'

/** What lands on the installer's side. Every line is read from the stored request, like in the real one. */
export function InstallerView({ business, requests, onRestart, onClose, track }: { business: FenceBusiness; requests: FenceRequest[]; onRestart: () => void; onClose: () => void; track: Track }) {
  useEffect(() => track('installer_preview_viewed'), [track])
  return (
    <Dialog.Root open={requests.length > 0} onOpenChange={(next) => { if (!next) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className={s.overlay} />
        <Dialog.Content {...rootOf(business, `${s.dialog} ${r.inbox}`)} aria-describedby={undefined}>
          {requests[0] && <Inbox {...{ business, requests, onRestart }} />}
          <Dialog.Close className={s.dialogClose} aria-label="Close"><X size={22} aria-hidden /></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** The document only takes JPEG and PNG, and our pictures are WebP. */
async function asJpeg(src: string) {
  if (/^data:image\/(jpeg|png)/.test(src)) return src
  const image = new Image()
  image.src = src
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  canvas.getContext('2d')!.drawImage(image, 0, 0)
  return canvas.toDataURL('image/jpeg', 0.88)
}

function Inbox({ business, requests, onRestart }: { business: FenceBusiness; requests: FenceRequest[]; onRestart: () => void }) {
  const [picked, setPicked] = useState(requests[0].reference)
  const [tab, setTab] = useState<'email' | 'request' | 'compare'>('email')
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [broken, setBroken] = useState(false)
  const request = requests.find((item) => item.reference === picked) ?? requests[0]
  useEffect(() => { setNote(null); setBroken(false) }, [request.reference])
  const look = requestedLook(request)
  const { contact } = request
  const ask = missingInfo(request)
  const lines = planLines(request)
  const when = new Date(request.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

  async function copy() {
    try { await navigator.clipboard.writeText(requestText(request)); setNote('Summary copied.') } catch { setNote('Your browser didn’t allow copying.') }
  }
  async function save() {
    setBusy(true)
    try {
      const { renderRequestPdf } = await import('@/lib/fence/pdf')
      const src = request.picture && (broken && look ? designImage(look).src : request.picture.src)
      const picture = src && request.picture ? await asJpeg(src).then((jpeg) => ({ ...request.picture!, src: jpeg })).catch(() => null) : null
      const bytes = await renderRequestPdf({ request: { ...request, picture }, company: business })
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }))
      const link = Object.assign(document.createElement('a'), { href: url, download: `${request.reference}.pdf` })
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
      setNote('PDF saved.')
    } catch (error) {
      if (process.env.NODE_ENV !== 'production') console.warn('No PDF:', error)
      setNote('The PDF didn’t work here. You can copy the summary instead.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className={r.inboxBody}>
        <p className={r.tag}>What {business.name} receives <span>Sample, {request.reference}, {when}</span></p>
        <Dialog.Title className={r.inboxTitle}>{requestSentence(request)}</Dialog.Title>
        <div className={r.tabs} role="tablist" aria-label="What they receive">
          {([['email', 'The email'], ['request', 'The full request'], ...(look ? [['compare', 'Compared with a form']] : [])] as [typeof tab, string][]).map(([id, text]) => <button type="button" role="tab" key={id} id={`inbox-${id}`} aria-selected={tab === id} aria-controls="inbox-panel" onClick={() => setTab(id)}>{text}</button>)}
        </div>
        {requests.length > 1 && <div className={s.choices} role="group" aria-label="Requests in this tab">{requests.map((item, i) => <button type="button" key={item.reference} className={s.choice} aria-pressed={item === request} onClick={() => setPicked(item.reference)}>{i ? `Earlier ${i}` : 'Latest'}</button>)}</div>}

        <div id="inbox-panel" role="tabpanel" aria-labelledby={`inbox-${tab}`} className={r.panel}>
        {tab === 'email' && <MailView {...{ business, request, when }} />}
        {tab === 'request' && <>
        <div className={r.lead} data-plan={Boolean(request.plan) || undefined}>
          {look && request.picture ? (
            <figure>
              <img src={broken ? designImage(look).src : request.picture.src} onError={() => setBroken(true)} width={1200} height={800} alt={`The requested fence: ${requestSentence(request)}`} />
              <figcaption>{request.picture.kind === 'live' && !broken ? 'The design as it was sent' : designImage(look).exact ? 'Picture of this design' : `Picture of this style at ${designImage(look).height} ft`}</figcaption>
            </figure>
          ) : <div className={r.none}><h3>No design attached</h3><p>They asked for an estimate without choosing a style.</p></div>}
          {request.plan && <figure className={r.planSheet}><PlanDrawing request={request} /><figcaption>North is up. Not a survey.</figcaption></figure>}
        </div>

        <div className={r.columns}>
          <section>
            <h3>Next step</h3>
            <p className={r.next}><strong>{contact.method === 'email' ? 'Write to' : 'Call'} {contact.firstName}</strong><br />{contact.method === 'email' ? contact.email : contact.phone}<br />ZIP {contact.zip}</p>
            <h4>Still to ask</h4>
            <ul>{ask.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
          <section>
            <h3>The job</h3>
            <dl>{requestRows(request).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            {request.yard.comments && <blockquote>{request.yard.comments}</blockquote>}
          </section>
          {(request.plan || request.gates.length > 0) && (
            <section>
              <h3>{request.plan ? 'The line' : 'Gates'}</h3>
              {(request.plan ? lines : request.gates.map((gate) => gateRow(gate, false))).map((line) => <p key={line}>{line}</p>)}
            </section>
          )}
        </div>

        </>}

        {tab === 'compare' && look && (
          <section className={r.compare}>
            <div><h3>The usual website form</h3><blockquote>“Hi, how much for a fence? Need it in back. Call me.”</blockquote><p>Style, height, length and gates are all still open. The first call is spent on questions.</p></div>
            <div><h3>This request</h3><blockquote>{requestSentence(request)}</blockquote><p>{ask.length > 2 ? 'The style is settled. The call can go to what is left on the list above.' : 'Enough to prepare a rough material list before the visit.'}</p></div>
          </section>
        )}
        </div>
      </div>
      <footer className={r.inboxEnd}>
        <button type="button" className={s.button} data-small disabled={busy} onClick={save}>{busy ? <Loader2 size={18} className={s.spin} aria-hidden /> : <Download size={18} aria-hidden />} Download PDF</button>
        <button type="button" className={s.buttonLine} data-small onClick={copy}>{note === 'Summary copied.' ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />} Copy summary</button>
        <button type="button" className={s.link} onClick={onRestart}><RotateCcw size={17} aria-hidden /> Restart the demo</button>
        <p role="status">{note ?? 'Simulated. Not emailed, texted or saved to a CRM.'}</p>
      </footer>
    </>
  )
}
