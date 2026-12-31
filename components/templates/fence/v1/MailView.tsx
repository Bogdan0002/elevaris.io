'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { FenceBusiness } from '@/lib/fence/business'
import { estimatorMail, mailPreview } from '@/lib/fence/mail'
import type { FenceRequest } from '@/lib/fence/request'
import r from './request.module.css'

/** The email as an estimator opens it on a phone. Made by the same function that writes the real one. */
export function MailView({ business, request, when }: { business: FenceBusiness; request: FenceRequest; when: string }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(1500)
  const mail = useMemo(() => estimatorMail({ request, company: business.name, colors: business.brand, projectUrl: '#', pdfUrl: '#', linkDays: 30, site: location.origin }), [business, request])
  // Scripts stay off in there. Reading the height is all that the same origin is for.
  const html = useMemo(() => mailPreview(mail).replace('<head>', '<head><style>a{pointer-events:none}body>table>tbody>tr>td{padding:0!important}</style>'), [mail])
  const fit = () => { const page = frame.current?.contentDocument?.documentElement; if (page) setHeight(page.scrollHeight) }
  useEffect(() => {
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return (
    <div className={r.mail}>
      <div className={r.mailHead}>
        <p className={r.mailSubject}>{mail.subject}</p>
        <p><strong>{business.name} fence designer</strong> <span>{when}</span></p>
        <p>to estimator@example.com{mail.replyTo && <>, answers go to {mail.replyTo}</>}</p>
      </div>
      <iframe ref={frame} title="The email to the estimator" sandbox="allow-same-origin" srcDoc={html} style={{ height }} onLoad={() => { fit(); window.setTimeout(fit, 600) }} tabIndex={-1} />
    </div>
  )
}
