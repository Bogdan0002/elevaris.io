'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, Copy, X } from 'lucide-react'
import { designImage } from '@/lib/fence/design'
import { missingInfo, planLines, requestRows, requestSentence, requestText, requestedDesign, type SampleRequest } from '@/lib/fence/request'
import { ROOT } from './brand'
import { PlanDrawing } from './PlanDrawing'
import s from './fence.module.css'

/** What lands on the installer's side. Every line is read from the stored request. */
export function InstallerView({ open, requests, onAnother, onReset, onClose }: {
  open: boolean
  requests: SampleRequest[]
  onAnother: () => void
  onReset: () => void
  onClose: () => void
}) {
  return (
    <Dialog.Root open={open && requests.length > 0} onOpenChange={(next) => { if (!next) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className={s.overlay} />
        <Dialog.Content className={`${ROOT} ${s.installer}`} aria-describedby={undefined}>
          <Inbox requests={requests} onAnother={onAnother} onReset={onReset} />
          <Dialog.Close className={s.sheetClose} aria-label="Close installer view"><X size={22} aria-hidden /></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Inbox({ requests, onAnother, onReset }: { requests: SampleRequest[]; onAnother: () => void; onReset: () => void }) {
  const [picked, setPicked] = useState(requests[0]?.reference)
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const [broken, setBroken] = useState(false)
  const request = requests.find((item) => item.reference === picked) ?? requests[0]
  useEffect(() => { setCopied(null); setBroken(false) }, [request?.reference])
  if (!request) return null

  const design = requestedDesign(request)
  const { contact } = request
  const when = new Date(request.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

  async function copy() {
    try {
      await navigator.clipboard.writeText(requestText(request))
      setCopied('yes')
    } catch {
      setCopied('no')
    }
  }

  return (
    <div className={s.inbox}>
      <header>
        <p className={s.inboxTag}>Installer view · sample request</p>
        <p className={s.inboxMeta}>{request.reference} · {when}</p>
      </header>

      {requests.length > 1 && (
        <div className={s.inboxList} role="group" aria-label="Requests in this session">
          {requests.map((item, i) => <button type="button" key={item.reference} aria-pressed={item.reference === request.reference} onClick={() => setPicked(item.reference)}>{i === 0 ? 'Latest' : `Earlier ${i}`}<small>{item.reference.replace('DEMO-', '')}</small></button>)}
        </div>
      )}

      <Dialog.Title className={s.inboxSentence}>{requestSentence(request)}</Dialog.Title>

      {request.plan && (
        <section className={s.inboxPlan} aria-label="Drawn plan">
          <PlanDrawing plan={request.plan} />
          <div>
            <h3>{planLines(request)[0]}</h3>
            {planLines(request).slice(1).map((line) => <p key={line}>{line}</p>)}
            <p className={s.help}>Drawn by the homeowner. North is up. Not a survey and not a property line.</p>
          </div>
        </section>
      )}

      <div className={s.inboxGrid}>
        {design && request.picture ? (
          <figure>
            <img src={broken ? designImage(design) : request.picture.src} onError={() => setBroken(true)} width={720} height={480} alt={`The requested fence: ${requestSentence(request)}`} />
            <figcaption>{request.picture.kind === 'live' && !broken ? 'Picture of the design as it was sent' : 'Matching picture of this design'}</figcaption>
          </figure>
        ) : (
          <div className={s.inboxEmpty}><p>No design attached.</p><p>They asked for an estimate without choosing a style.</p></div>
        )}

        <div className={s.inboxContact}>
          <h3>Contact</h3>
          <p><strong>{contact.firstName}</strong>, ZIP {contact.zip}</p>
          <p>{contact.value}</p>
          <p className={s.help}>Prefers {contact.method === 'email' ? 'email' : 'a call'}. Sample person, not a real customer.</p>
        </div>

        <div className={s.inboxFacts}>
          <h3>Project</h3>
          <dl>{requestRows(request).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </div>

        <div className={s.inboxAsk}>
          <h3>Still to ask</h3>
          <ul>{missingInfo(request).map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      </div>

      <footer>
        <div>
          <button type="button" className={s.button} onClick={copy}>{copied === 'yes' ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />} Copy project summary</button>
          <button type="button" className={s.buttonLine} onClick={onAnother}>Try another design</button>
          <button type="button" className={s.textButton} onClick={onReset}>Reset demo</button>
        </div>
        <p role="status">{copied === 'yes' ? 'Summary copied.' : copied === 'no' ? 'Your browser didn’t allow copying. Select the text above instead.' : 'This request is simulated. It was not emailed, texted or saved to a CRM.'}</p>
      </footer>
    </div>
  )
}
