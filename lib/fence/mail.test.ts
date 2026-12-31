import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { mangroveLine } from './business'
import { estimatorMail, mailAddress, mailPreview, mailSubject } from './mail'
import { buildRequest, emptyYard, type FenceRequest } from './request'
import { plainDesign } from './design'
import { lookOf, projectReducer, startProject, type ProjectAction } from './project'

const contact = { firstName: 'Test', lastName: 'Person', zip: '33602', email: 'test.person@example.com', phone: '(813) 555-0199', address: '' }
const live = { ...mangroveLine, mode: 'live' as const }
const made = (form = {}, more = {}): FenceRequest => buildRequest({ business: live, design: plainDesign('vinyl-privacy'), form: { ...emptyYard, length: '120', contact, ...form }, picture: null, reference: 'F-TEST01', ...more })
const mailOf = (request: FenceRequest) => estimatorMail({ request, company: live.name, projectUrl: 'https://example.com/p', pdfUrl: 'https://example.com/pdf', linkDays: 30, site: 'https://example.com' })

function samplePlan(): FenceRequest {
  const reduce = projectReducer(mangroveLine)
  let project = startProject(mangroveLine)
  const act = (action: ProjectAction) => { project = reduce(project, action) }
  act({ type: 'load-sample' }); act({ type: 'gate-add', kind: 'walk', widthFt: 4 })
  const [gate] = project.sketch.gates, [a, b] = project.sketch.points
  act({ type: 'gate-place', id: gate.id, run: `${a.id}>${b.id}`, centerFt: 15 }); act({ type: 'accept' })
  return buildRequest({ business: mangroveLine, design: lookOf(project).design, sketch: project.sketch, accepted: true, form: { ...emptyYard, comments: 'The old fence leans near the back corner.', removal: 'yes', timing: 'soon' }, picture: null, reference: 'DEMO-TEST01' })
}

// The subject only has what they gave.
assert.equal(mailSubject(made()), 'New fence request · 6 ft white vinyl privacy · 33602')
assert.equal(mailSubject(made({}, { design: null })), 'New fence request · style not decided · 33602')

// Everything typed stays text: no markup, no second header, no hidden direction signs.
{
  const nasty = made({ contact: { ...contact, firstName: 'Al<img src=x onerror=alert(1)>\r\nBcc: a@b.co', zip: '33602' }, comments: '</p><script>alert(1)</script>\nSecond "line" \u202e' })
  const mail = mailOf(nasty)
  assert.ok(!/<script|<img src=x/i.test(mail.html)); assert.ok(mail.html.includes('&lt;script&gt;')); assert.ok(mail.html.includes('<br>Second &quot;line&quot;'))
  assert.ok(!/[\r\n]/.test(mail.subject))
  const evil = mailSubject({ ...nasty, contact: { ...nasty.contact, zip: '33602\r\nBcc: a@b.co' } })
  assert.ok(!/[\r\n]/.test(evil)); assert.ok(evil.length <= 140)
}
for (const bad of ['a@b.co\r\nBcc: c@d.co', 'a@b', 'Name <a@b.co>', 'a@b.co,c@d.co', '', 'a b@c.co']) assert.equal(mailAddress(bad), null, bad)
assert.equal(mailAddress(' test.person@example.com '), 'test.person@example.com')

// The preferred way to answer is the button, and a missing address is said out loud.
{
  const byMail = mailOf(made({ method: 'email' }))
  assert.equal(byMail.replyTo, contact.email); assert.ok(byMail.html.includes('>Email Test</a>')); assert.ok(byMail.html.indexOf('mailto:') < byMail.html.indexOf('tel:'))
  const byPhone = mailOf(made({ method: 'phone', contact: { ...contact, email: '' } }))
  assert.equal(byPhone.replyTo, null); assert.ok(byPhone.html.includes('href="tel:+18135550199"')); assert.ok(byPhone.html.includes('They left no email address')); assert.ok(!byPhone.html.includes('mailto:'))
  assert.ok(byPhone.text.includes('Call (813) 555-0199'))
}

// The order an estimator reads in, the same facts in both versions, and the example line is never a measurement.
{
  const request = samplePlan(), mail = mailOf(request)
  const spots = ['wants a fence estimate', '<strong>ZIP ', 'What they want', '>Length<', '>Gates<', '>Remove old fence<', '>Timing<', 'Their notes', 'The line', 'Still to ask', 'Open the PDF'].map((text) => mail.html.indexOf(text))
  assert.ok(spots.every((spot, i) => spot > (spots[i - 1] ?? 0)), spots.join())
  for (const text of ['Actual length unknown', 'Sample yard · illustrative only']) { assert.ok(mail.html.includes(text)); assert.ok(mail.text.includes(text)) }
  assert.ok(mail.html.includes('Sample. A made-up request')); assert.ok(mail.html.length < 100_000, 'Gmail cuts longer ones')
  assert.ok(mailPreview(mail).includes('data:image/png;base64,')); assert.ok(!mailPreview(mail).includes('cid:'))

  // A real PNG: signature, size, and data that unpacks to exactly the rows it promises.
  const file = Buffer.from(mail.pictures[0].base64, 'base64')
  assert.equal(file.toString('hex', 0, 8), '89504e470d0a1a0a')
  const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)]
  const at = file.indexOf('IDAT'), data = inflateSync(file.subarray(at + 4, at + 4 + file.readUInt32BE(at - 4)))
  assert.equal(data.length, (Math.ceil(width / 2) + 1) * height); assert.ok(file.length < 80_000, `${file.length}`)
  if (process.env.MAIL_OUT) { mkdirSync(process.env.MAIL_OUT, { recursive: true }); writeFileSync(`${process.env.MAIL_OUT}/plan.png`, file) }
}

console.log('fence mail: all tests passed')
