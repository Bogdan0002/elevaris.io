import { designImage, fencePhrase } from './design'
import { planPng, type PlanPicture } from './plan-png'
import { SAMPLE_LABEL, gateRow, missingInfo, planLines, requestRows, requestSentence, requestText, requestedLook, type FenceRequest } from './request'

/**
 * The email an estimator gets. One function for the real thing, for the sandbox in Ops and for the demo, so a preview
 * can never look better than what is sent. It has no server parts, because the demo runs it in the browser.
 */

export interface MailColors { ink: string; action: string; accent: string }
export interface Mail {
  subject: string
  html: string
  text: string
  /** The homeowner, when they left a proper address. They are never the sender. */
  replyTo: string | null
  /** Pictures inside the email, named by `cid:` in the HTML. */
  pictures: { id: string; name: string; type: 'image/png' | 'image/jpeg'; base64: string }[]
}

/** Nothing someone typed may become markup, a new header line or a hidden direction change. */
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g
export const oneLine = (text: string, most: number) => { const clean = text.replace(CONTROL, ' ').replace(/\s+/g, ' ').trim(); return clean.length > most ? `${clean.slice(0, most - 1).trimEnd()}…` : clean }
const esc = (text: string) => text.replace(/[&<>"']/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[sign]!)
const lines = (text: string) => esc(text.replace(/\r\n?/g, '\n')).replace(/\n/g, '<br>')

/** Stricter than the form, because this one ends up in a header. */
export const mailAddress = (text: string): string | null => { const clean = text.trim(); return clean.length <= 160 && /^[A-Za-z0-9.!#$%&*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$/.test(clean) ? clean : null }

/** "New fence request · 6 ft white vinyl privacy · 33602". Only what they gave: the ZIP is never turned into a city. */
export function mailSubject(request: FenceRequest): string {
  const look = requestedLook(request)
  return oneLine([request.mode === 'sample' ? 'Sample fence request' : 'New fence request', look ? fencePhrase(look.design) : 'style not decided', request.contact.zip].filter(Boolean).join(' · '), 140)
}

export function estimatorMail(input: { request: FenceRequest; company: string; colors?: MailColors; projectUrl: string; pdfUrl: string; linkDays: number; site: string }): Mail {
  const { request, company, projectUrl, pdfUrl, linkDays, site } = input
  const { ink, action, accent } = input.colors ?? { ink: '#1f2a28', action: '#115644', accent: '#a05a2c' }
  const { contact, yard, plan } = request
  const sample = request.mode === 'sample', example = plan?.origin === 'sample'
  const look = requestedLook(request)
  const name = oneLine([contact.firstName, contact.lastName].filter(Boolean).join(' '), 120)
  const email = mailAddress(contact.email)
  const digits = contact.phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')
  const phone = digits.length === 10 ? { href: `tel:+1${digits}`, text: `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` } : null
  const byPhone = contact.method === 'phone' && phone
  const drawing: PlanPicture | null = plan ? planPng(request, { ink, action, accent }) : null
  const picture = look && designImage(look)

  const button = (href: string, text: string, strong: boolean) => `<a href="${esc(href)}" style="display:inline-block;padding:14px 22px;border:1px solid ${action};border-radius:4px;background:${strong ? action : '#ffffff'};color:${strong ? '#ffffff' : action};font-size:16px;font-weight:bold;line-height:20px;text-decoration:none">${esc(text)}</a>`
  const heading = (text: string) => `<h2 style="margin:0 0 8px;font-size:17px;line-height:24px;color:${ink}">${esc(text)}</h2>`
  const block = (html: string, top = 24) => `<tr><td style="padding:${top}px 24px 0;font-size:16px;line-height:24px;color:${ink}">${html}</td></tr>`
  const other = byPhone ? email && `<a href="mailto:${esc(email)}" style="color:${action}">${esc(email)}</a>` : phone && `<a href="${phone.href}" style="color:${action}">${phone.text}</a>`
  // Length, gates, the old fence and the timing have their own order here. The rest comes from the shared list.
  const rows = requestRows(request).filter(([label]) => label !== 'Gates')
  const gates = request.gates.map((gate) => gateRow(gate, Boolean(plan)))
  const after = rows.findIndex(([label]) => label === 'Remove old fence')
  const facts: [string, string][] = [...rows.slice(0, after), ...(request.design ? [['Gates', gates.length ? gates.join('\n') : 'None'] as [string, string]] : []), ...rows.slice(after)]

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(mailSubject(request))}</title></head>
<body style="margin:0;padding:0;background:#efece4;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden">${esc(`${name}, ZIP ${contact.zip}. ${requestSentence(request)}`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efece4"><tr><td align="center" style="padding:16px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:6px">
${sample ? `<tr><td style="padding:9px 24px;background:${ink};border-radius:6px 6px 0 0;color:#ffffff;font-size:14px;line-height:20px">Sample. A made-up request, no real customer.</td></tr>` : ''}
${block(`<p style="margin:0;font-size:14px;line-height:20px;color:#5b6462">${esc(company)}, request ${esc(request.reference)}</p><h1 style="margin:4px 0 0;font-size:25px;line-height:31px;color:${ink}">${esc(name)} wants a fence estimate</h1>`, 22)}
${block(`${byPhone ? button(phone.href, `Call ${phone.text}`, true) : email ? button(`mailto:${email}?subject=${encodeURIComponent(`Your fence request ${request.reference}`)}`, `Email ${oneLine(contact.firstName, 30)}`, true) : ''}
<p style="margin:12px 0 0">${byPhone ? 'Prefers a call.' : `Prefers email${email ? `: <a href="mailto:${esc(email)}" style="color:${action}">${esc(email)}</a>` : ''}.`}${other ? ` Also left: ${other}` : ''}<br><strong>ZIP ${esc(contact.zip)}</strong>${contact.address ? `<br>${esc(contact.address)}` : ''}</p>`, 18)}
${picture ? `<tr><td style="padding:24px 0 0"><img src="${esc(site + picture.src)}" width="600" alt="${esc(`${request.design!.style.label}, ${request.design!.finish.label}, ${request.design!.heightFt} ft`)}" style="display:block;width:100%;height:auto;border:0"></td></tr>` : ''}
${block(`${heading('What they want')}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${facts.map(([label, value]) => `<tr><td width="38%" valign="top" style="padding:8px 12px 8px 0;border-top:1px solid #dcd8cd;font-size:15px;line-height:22px;color:#5b6462">${esc(label)}</td><td valign="top" style="padding:8px 0;border-top:1px solid #dcd8cd;font-size:16px;line-height:22px;color:${ink}">${lines(value)}</td></tr>`).join('')}</table>`)}
${yard.comments ? block(`${heading('Their notes')}<p style="margin:0;padding:2px 0 2px 14px;border-left:3px solid ${accent}">${lines(yard.comments)}</p>`) : ''}
${drawing ? block(`${heading('The line')}${example ? `<p style="margin:0 0 10px;padding:9px 12px;background:#f6e9de;color:${ink};font-size:15px;line-height:21px"><strong>${esc(SAMPLE_LABEL)}.</strong> Not their yard. Please measure.</p>` : ''}<img src="cid:plan" width="${drawing.width}" alt="${esc(planLines(request).slice(1, 3).join(' '))}" style="display:block;width:100%;max-width:${drawing.width}px;height:auto;border:0">
<p style="margin:8px 0 0;font-size:14px;line-height:20px;color:#5b6462">${example ? '' : `${esc(planLines(request)[1])} `}North is up. Not a survey.</p>`) : ''}
${block(`${heading('Still to ask')}<ul style="margin:0;padding:0 0 0 20px">${missingInfo(request).map((item) => `<li style="margin:0 0 4px">${esc(item)}</li>`).join('')}</ul>`)}
${block(`${button(pdfUrl, 'Open the PDF', false)}<p style="margin:12px 0 0"><a href="${esc(projectUrl)}" style="color:${action}">Open the request in the browser</a></p>`)}
${block(`<p style="margin:0;padding:14px 0 22px;border-top:1px solid #dcd8cd;font-size:13px;line-height:19px;color:#5b6462">Both links work without a login for ${linkDays} days. Please don’t forward them. ${email ? `Answering this email writes to ${esc(oneLine(contact.firstName, 40))}.` : 'They left no email address, so please don’t answer this email.'}</p>`)}
</table></td></tr></table></body></html>`

  return {
    subject: mailSubject(request), html, replyTo: email,
    text: [
      ...(sample ? ['SAMPLE. A made-up request, no real customer.', ''] : []),
      `${name} wants a fence estimate.`, `${byPhone ? `Call ${phone.text}` : `Email ${email ?? 'not given'}`}, ZIP ${contact.zip}`, '',
      requestText(request), '', `PDF: ${pdfUrl}`, `Request: ${projectUrl}`, `Both links work for ${linkDays} days. Please don’t forward them.`,
    ].join('\n'),
    pictures: drawing ? [{ id: 'plan', name: 'plan.png', type: 'image/png', base64: drawing.base64 }] : [],
  }
}

/** For a preview in a browser, where `cid:` means nothing. */
export const mailPreview = (mail: Mail) => mail.pictures.reduce((html, picture) => html.replaceAll(`cid:${picture.id}`, `data:${picture.type};base64,${picture.base64}`), mail.html)
