// npx -y tsx lib/fence/pdf.test.ts            add a folder name to keep the documents: npx -y tsx lib/fence/pdf.test.ts out
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib'
import { mangroveLine, type FenceBusiness } from './business'
import { MAX_GATES, STYLE_IDS } from './catalog'
import { plainDesign, type FenceDesign } from './design'
import { newGate, type FenceGate } from './gates'
import { renderRequestPdf } from './pdf'
import { drawPlan, planRoute, type PaperPlan } from './plan-drawing'
import type { Estimate } from './pricing'
import { buildRequest, emptyYard, type FenceRequest, type YardForm } from './request'
import { MAX_POINTS, type Sketch } from './route'
import { publicPicture } from './server/picture-file'

const keep = process.argv[2]
const live: FenceBusiness = { ...mangroveLine, mode: 'live', slug: 'test-live-company', name: 'Test Fence Company' }
const form: YardForm = { ...emptyYard, removal: 'yes', timing: 'few-months', contact: { firstName: 'Taylor', lastName: 'Example', zip: '33602', email: 'taylor@example.com', phone: '(813) 555-0142', address: '100 Example Street, Tampa' } }
const spot = (id: string, kind: FenceGate['kind'], widthFt: number, at?: [number, number, number], more: Partial<FenceGate> = {}): FenceGate => ({ ...newGate(id, kind, widthFt), ...more, placement: at ? { fromId: `p${at[0]}`, toId: `p${at[1]}`, centerFromStartFt: at[2] } : null })
const line = (points: number[][], more: Partial<Sketch> = {}): Sketch => ({ source: 'live-map', closed: false, skipped: [], gates: [], points: points.map(([eastFt, northFt], i) => ({ id: `p${i}`, eastFt, northFt })), ...more })
const U = [[0, 0], [0, 60], [80, 60], [80, 0]]
function ask(sketch: Sketch | null, more: { business?: FenceBusiness; design?: FenceDesign | null; form?: Partial<YardForm>; picture?: FenceRequest['picture']; reference?: string } = {}) {
  return buildRequest({ business: more.business ?? live, design: more.design === undefined ? plainDesign('horizontal-wood') : more.design, form: { ...form, ...more.form }, picture: more.picture ?? null, sketch, accepted: Boolean(sketch?.points.length), reference: more.reference ?? 'F-TEST01', now: new Date('2026-12-31T18:00:00Z') })
}

/** Everything written on each page, read back out of the file. */
async function wordsOf(bytes: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(bytes)
  return doc.getPages().map((page) => {
    const contents = page.node.normalizedEntries().Contents!
    const streams = Array.from({ length: contents.size() }, (_, i) => contents.lookup(i)).filter((item): item is PDFRawStream => item instanceof PDFRawStream)
    const code = streams.map((stream) => Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1')).join('\n')
    return Array.from(code.matchAll(/<([0-9A-Fa-f]+)> Tj/g), ([, text]) => Buffer.from(text, 'hex').toString('latin1')).join(' ')
  })
}
async function make(name: string, request: FenceRequest, more: Partial<Parameters<typeof renderRequestPdf>[0]> = {}) {
  const bytes = await renderRequestPdf({ request, company: { name: live.name, phone: '(813) 555-0100', email: 'office@example.com' }, picture: publicPicture, ...more })
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), '%PDF-')
  if (keep) { mkdirSync(keep, { recursive: true }); writeFileSync(join(keep, `${name}.pdf`), bytes) }
  const pages = await wordsOf(bytes)
  pages.forEach((page, i) => assert.ok(page.includes(`Page ${i + 1} of ${pages.length}`), name))
  const doc = await PDFDocument.load(bytes)
  for (const page of doc.getPages()) assert.deepEqual([page.getWidth(), page.getHeight()], [612, 792], 'US Letter')
  return { pages, all: pages.join(' '), doc }
}

const overlaps = (a: PaperPlan['labels'][number], b: PaperPlan['labels'][number]) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
/** No label over another one, over a post or outside the paper, and every corner has its letter. */
function tidy(request: FenceRequest, width = 516, most = 262) {
  const plan = drawPlan(request, width, most, (text, size) => text.length * size * 0.56)!
  const { height } = plan
  assert.ok(height <= most)
  plan.labels.forEach((a, i) => plan.labels.slice(i + 1).forEach((b) => assert.ok(!overlaps(a, b), `${a.text} over ${b.text}`)))
  for (const label of plan.labels) {
    assert.ok(label.x >= 0 && label.y >= 0 && label.x + label.width <= width && label.y + label.height <= height, `${label.text} leaves the paper`)
    for (const [x, y] of plan.posts) assert.ok(x < label.x || x > label.x + label.width || y < label.y || y > label.y + label.height, `${label.text} over a post`)
  }
  const letters = plan.labels.filter((label) => label.kind === 'corner').map((label) => label.text)
  assert.deepEqual([...letters].sort(), request.plan!.points.map((point) => point.name).sort(), 'every corner has its letter')
  assert.equal(plan.labels.filter((label) => label.kind === 'gate').length, request.gates.filter((gate) => gate.position).length, 'every placed gate has its number')
  assert.equal(plan.labels.filter((label) => label.kind === 'length').length + plan.left.length, request.plan!.runs.length)
  return plan
}

/** A small real PNG, made here: a sky, a lawn and a fence. */
function png(): string {
  const [w, h] = [320, 180]
  const rows = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rows.set(y < 60 ? [198, 219, 230] : y < 140 ? (x % 20 < 2 ? [120, 78, 46] : [178, 122, 76]) : [120, 150, 90], y * (w * 3 + 1) + 1 + x * 3)
  const crc = (data: Buffer) => { let c = ~0; for (const byte of data) { c ^= byte; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1 } return ~c >>> 0 }
  const chunk = (type: string, data: Buffer) => { const body = Buffer.concat([Buffer.from(type), data]); const out = Buffer.alloc(8 + data.length + 4); out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc(body), 8 + data.length); return out }
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8)
  return `data:image/png;base64,${Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]).toString('base64')}`
}

async function main() {
  const picture = { src: png(), kind: 'live' as const }
  // The known sample: U with a walk gate 15 ft from A
  const gated = line(U, { source: 'sample', gates: [spot('g1', 'walk', 4, [0, 1, 15])] })
  const sample = ask(gated, { business: mangroveLine, reference: 'DEMO-TEST1', picture })
  const demo = await make('sample', sample, { company: { name: mangroveLine.name } })
  for (const page of demo.pages) assert.match(page, /SAMPLE\. Made up/, 'said on every page')
  for (const words of ['200 ft', '196 ft', 'A\x96B', '60 ft', '80 ft', 'On A\x96B, center 15 ft from A', 'Measured length in feet', 'DEMO-TEST1', 'December 31, 2026', 'Hinges on the left']) assert.ok(demo.all.includes(words), words)
  assert.equal(demo.pages.length, 2, 'the usual request fits on two pages')
  const plan = tidy(sample)
  assert.equal(plan.left.length, 0)
  assert.equal(plan.lines.filter((item) => item.kind === 'swing').length, 1)
  const route = planRoute(sample)!
  assert.deepEqual([route.totalFt, route.netFt, route.gates[0].centerFt], [200, 196, 15], 'the drawing reads back to the same numbers')

  // A real request, a price and a private link
  const estimate: Estimate = { status: 'ready', ratesVersion: 3, currency: 'USD', lowCents: 90_000, highCents: 130_000, lines: [{ label: 'Test panels', quantity: '184 ft', cents: 100_050 }, { label: 'Test season', quantity: '-5%', cents: -5_000 }], assumptions: ['This is a preliminary range. The final price depends on a site visit.'] }
  const url = 'https://example.com/fence/shared/0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
  const full = ask(line(U, { gates: [spot('g1', 'walk', 4, [0, 1, 15]), spot('g2', 'double', 12, [1, 2, 40])] }), { picture })
  const priced = await make('live-with-price', full, { estimate, projectUrl: url })
  assert.ok(!priced.all.includes('SAMPLE'))
  for (const words of ['$900 to $1,300', '$1,000.50', '-$50', 'version 3', '184 ft', 'North is up', '100 Example Street, Tampa', 'Taylor Example']) assert.ok(priced.all.includes(words), words)
  assert.ok(!(await make('no-price', full)).all.includes('$'), 'no price, no dollar sign')
  assert.match((await make('price-by-hand', full, { estimate: { status: 'manual', reasons: ['There is no rate for a 4 ft walk gate.'] } })).all, /needs a person/)

  // Six gates of all kinds, one of them without a place
  const six = [spot('g1', 'walk', 4, [0, 1, 8]), spot('g2', 'walk', 3, [0, 1, 50], { hinge: 'right', opens: 'out' }), spot('g3', 'double', 12, [1, 2, 14]), spot('g4', 'slide', 12, [1, 2, 45], { slides: 'left', powered: true }), spot('g5', 'walk', 5, [1, 2, 72]), spot('g6', 'double', 16)]
  assert.equal(six.length, MAX_GATES)
  const many = ask(line(U, { gates: six }))
  tidy(many)
  const gates = await make('six-gates', many)
  assert.ok(gates.all.includes('Not decided yet') && gates.all.includes('opener requested'))

  // 32 corners: a zigzag, a closed star, and a tight comb
  const zigzag = ask(line(Array.from({ length: MAX_POINTS }, (_, i) => [i * 6, i % 2 ? 9 : 0])))
  tidy(zigzag, 516, 420)
  await make('32-corners', zigzag)
  const star = ask(line(Array.from({ length: MAX_POINTS }, (_, i) => { const [a, r] = [(i / MAX_POINTS) * 2 * Math.PI, i % 2 ? 70 : 50]; return [Math.cos(a) * r, Math.sin(a) * r] }), { closed: true, gates: [spot('g1', 'walk', 4, [0, 1, 10])] }))
  tidy(star, 516, 420)
  await make('32-corners-closed', star)
  tidy(ask(line(Array.from({ length: MAX_POINTS }, (_, i) => [Math.floor(i / 2) * 5, (i + 1) % 4 < 2 ? 0 : 30]))), 516, 420)

  // Very long and thin, very small, partly open, and drawn the other way round
  for (const sketch of [line([[0, 0], [900, 4]]), line([[0, 0], [3, 0]]), line([[0, 0], [0, 400], [6, 400]]), line([...U].reverse(), { gates: [spot('g1', 'walk', 4, [0, 1, 15])] }), line([[0, 0], [30, 0], [30, 40]], { closed: true })]) tidy(ask(sketch))
  const parts = ask(line(U, { skipped: ['p1>p2'] }))
  assert.equal(tidy(parts).lines.filter((item) => item.kind === 'open').length, 1)
  assert.equal(planRoute(parts)!.totalFt, 120)
  assert.ok((await make('partly-open', parts)).all.includes('Left open'))

  // Long notes, a word without end, other alphabets, and characters that try to break things
  const notes = `${'The old fence leans near the back corner and the neighbor would like to talk about the line first. '.repeat(16)}\n\n\n${'x'.repeat(300)}\n\u0000\u0007Tab\there \\ ( ) <b>bold</b>`
  const long = await make('long-notes', ask(line(U), { form: { comments: notes, contact: { ...form.contact, address: `${'Very Long Example Boulevard '.repeat(6)}, Tampa` } } }), { company: { name: 'Hendricks & Villanueva Family Fence and Gate Company of Pinellas and Hillsborough' } })
  assert.ok(long.pages.length >= 2 && long.all.includes('<b>bold</b>'))
  const foreign = await make('other-alphabets', ask(line(U), { form: { comments: 'Łódź, naïve café, Ελλάδα, Привет мир, 你好世界, مرحبا 🏡👨‍👩‍👧', contact: { ...form.contact, firstName: 'Zoë', lastName: 'Nguyễn' } } }))
  assert.ok(foreign.all.includes('Zo\xeb Nguyen'), 'accents that the font does not know are taken off')
  assert.match(foreign.all, /show as a question mark/)
  assert.ok(!/show as a question mark/.test(priced.all))

  // No plan, no design, no picture
  const quick = await make('quick-request', ask(null, { design: null, form: { needsMeasuring: true, removal: null, timing: null } }))
  assert.ok(quick.all.includes('did not draw a line') && quick.all.includes('Not decided'))
  assert.equal(drawPlan(ask(null, { design: null }), 500, 300, () => 1), null)

  // Pictures: only from here. Anything else gives a drawing instead, and never a request to somewhere
  const before = globalThis.fetch
  globalThis.fetch = (() => { throw new Error('nothing may be fetched') }) as typeof fetch
  const hasImage = async (src: string) => { const { doc } = await make('picture', ask(line(U), { picture: { src, kind: 'matching-render' } })); return doc.context.enumerateIndirectObjects().some(([, item]) => item instanceof PDFRawStream && String(item.dict).includes('/Image')) }
  assert.equal(await hasImage(picture.src), true)
  for (const src of ['https://example.com/a.png', '//example.com/a.png', '/../package.json', '/..%2f..%2fsecret.png', '/%E0%A4%A.png', '/fence/looks/horizontal-wood-cedar.webp', '/missing.png', 'data:image/png;base64,AAAA', 'data:image/jpeg;base64,/9j/', 'data:image/svg+xml;base64,PHN2Zz4=', 'file:///c:/a.png']) assert.equal(await hasImage(src), false, src)
  globalThis.fetch = before

  // Every style has its drawing
  for (const style of STYLE_IDS) await make(`style-${style}`, ask(line(U), { design: plainDesign(style) }))
  await make('style-lattice-and-lights', ask(line(U), { design: plainDesign('wood-board-on-board', { topper: 'lattice', light: 'solar' }) }))

  console.log('fence pdf: all tests passed')
}
main().catch((error) => { console.error(error); process.exit(1) })
