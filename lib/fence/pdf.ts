import { PDFDocument, PDFName, PDFString, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import { STYLES } from './catalog'
import { finishOf } from './design'
import { drawPlan } from './plan-drawing'
import type { Estimate } from './pricing'
import { SAMPLE_LABEL, gateRow, missingInfo, planLines, requestRows, requestSentence, type FenceRequest } from './request'
import { feet } from './route'

export interface PdfInput {
  request: FenceRequest
  company: { name: string; phone?: string; email?: string }
  /** Private link to the same request, for the people who may open it. */
  projectUrl?: string
  estimate?: Estimate | null
  /** Reads one of this site's own pictures. Only a server can, see server/picture-file.ts. */
  picture?: (src: string) => Promise<Uint8Array | null>
}

const [WIDTH, HEIGHT, SIDE] = [612, 792, 48]
const FULL = WIDTH - SIDE * 2
const hex = (value: string) => { const n = parseInt(value.slice(1), 16); return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255) }
const INK = hex('#0C302A')
const GREEN = hex('#115644')
const CEDAR = hex('#AE683F')
const SOFT = hex('#5A6B66')
const RULE = hex('#C9D3CB')
const TINT = hex('#EEF2EC')
const dollars = (cents: number) => `${cents < 0 ? '-' : ''}$${(Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`

const MAX_PICTURE_BYTES = 8_000_000

/** Only a picture that is already here: inside the request, or handed over by `picture`. Nothing is ever fetched. */
async function pictureBytes(src: string, own: PdfInput['picture']): Promise<Uint8Array | null> {
  const data = /^data:image\/(?:jpeg|jpg|png);base64,([A-Za-z0-9+/=\s]+)$/.exec(src)
  if (data) return data[1].length > MAX_PICTURE_BYTES * 1.4 ? null : Uint8Array.from(atob(data[1].replace(/\s/g, '')), (char) => char.charCodeAt(0))
  const bytes = own ? await own(src) : null
  return bytes && bytes.length <= MAX_PICTURE_BYTES ? bytes : null
}

async function embedPicture(doc: PDFDocument, request: FenceRequest, own: PdfInput['picture']): Promise<PDFImage | null> {
  const bytes = request.picture && (await pictureBytes(request.picture.src, own).catch(() => null))
  if (!bytes) return null
  try {
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return await doc.embedJpg(bytes)
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return await doc.embedPng(bytes)
  } catch { /* a broken picture is left out, the request is complete without it */ }
  return null
}

export async function renderRequestPdf({ request, company, projectUrl, estimate, picture: own }: PdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const [plain, bold] = [await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold)]
  const known = new Set(plain.getCharacterSet())
  const sample = request.mode === 'sample'
  const created = new Date(request.createdAt)
  const day = Number.isNaN(created.getTime()) ? '' : created.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/New_York' })
  let replaced = false

  /** The built-in fonts only know Latin letters. Accents are taken off where that helps, the rest becomes one mark per word. */
  function clean(text: string): string {
    let out = ''
    for (const char of text.normalize('NFC').replace(/[\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufe00-\ufe0f\ufeff]/g, '')) {
      const code = char.codePointAt(0)!
      if (char === '\n') { out += char; continue }
      if (/\s/.test(char)) { out += ' '; continue }
      if (code < 32 || (code > 126 && code < 160)) continue
      if (known.has(code)) { out += char; continue }
      const base = Array.from(char.normalize('NFKD')).filter((part) => known.has(part.codePointAt(0)!) && !/\p{M}/u.test(part)).join('')
      if (!base) replaced = true
      out += base || '\u0000'
    }
    return out.replace(/\u0000+/g, '?')
  }
  function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
    const lines: string[] = []
    for (const part of clean(text).split('\n')) {
      let line = ''
      for (let word of part.split(' ').filter(Boolean)) {
        if (line && font.widthOfTextAtSize(`${line} ${word}`, size) <= width) { line += ` ${word}`; continue }
        if (line) { lines.push(line); line = '' }
        // A word wider than the column, like a long link, is cut where it ends.
        while (font.widthOfTextAtSize(word, size) > width && word.length > 1) {
          let fits = word.length - 1
          while (fits > 1 && font.widthOfTextAtSize(word.slice(0, fits), size) > width) fits--
          lines.push(word.slice(0, fits))
          word = word.slice(fits)
        }
        line = word
      }
      lines.push(line)
    }
    // One empty line between paragraphs is enough.
    return lines.filter((line, i) => line || (i > 0 && lines[i - 1] && i < lines.length - 1))
  }

  // ---- A page that fills from the top ----
  let page: PDFPage = doc.addPage([WIDTH, HEIGHT])
  let y = 0
  const bottom = 58
  const at = (x: number, top: number, text: string, size: number, font = plain, color = INK) => page.drawText(text, { x, y: top - size * 0.78, size, font, color })
  function start(first: boolean) {
    if (!first) page = doc.addPage([WIDTH, HEIGHT])
    y = HEIGHT - 40
    if (sample) {
      page.drawRectangle({ x: 0, y: HEIGHT - 24, width: WIDTH, height: 24, color: CEDAR })
      const text = 'SAMPLE. Made up for a demo. No real customer and no real lot.'
      page.drawText(text, { x: (WIDTH - bold.widthOfTextAtSize(text, 9.5)) / 2, y: HEIGHT - 16, size: 9.5, font: bold, color: rgb(1, 1, 1) })
      y -= 10
    }
    if (!first) {
      const text = clean(`Fence request ${request.reference}`)
      const [name = '', more] = wrap(company.name, plain, 9, FULL - 190)
      at(SIDE, y, more ? `${name}…` : name, 9, plain, SOFT)
      at(WIDTH - SIDE - plain.widthOfTextAtSize(text, 9), y, text, 9, plain, SOFT)
      y -= 14
      page.drawLine({ start: { x: SIDE, y }, end: { x: WIDTH - SIDE, y }, thickness: 0.6, color: RULE })
      y -= 16
    }
  }
  const room = (height: number) => { if (y - height < bottom) start(false) }
  function paragraph(text: string, options: { size?: number; font?: PDFFont; color?: typeof INK; x?: number; width?: number; after?: number; dot?: boolean } = {}) {
    const { size = 9.5, font = plain, color = INK, after = 4, dot } = options
    const x = (options.x ?? SIDE) + (dot ? 10 : 0)
    const lines = wrap(text, font, size, (options.width ?? FULL) - (dot ? 10 : 0))
    lines.forEach((line, i) => {
      room(size * 1.4)
      if (dot && !i) page.drawCircle({ x: x - 7, y: y - size * 0.5, size: 1.4, color: GREEN })
      at(x, y, line, size, font, color)
      y -= size * 1.4
    })
    y -= after
  }
  /** Keeps a heading together with what follows it. */
  function heading(text: string, follows = 40) {
    room(26 + follows)
    y -= 8
    at(SIDE, y, text, 12, bold, GREEN)
    y -= 19
  }
  function table(widths: number[], rows: string[][], head?: string[]) {
    const size = 9
    const cells = (row: string[], font: PDFFont) => row.map((cell, i) => wrap(cell, font, size, widths[i] - 10))
    const header = () => {
      if (!head) return
      page.drawRectangle({ x: SIDE, y: y - 16, width: widths.reduce((a, b) => a + b, 0), height: 16, color: TINT })
      let x = SIDE
      head.forEach((cell, i) => { at(x + 5, y - 4, cell, 8, bold, SOFT); x += widths[i] })
      y -= 16
    }
    const firstRow = rows.length ? Math.max(...cells(rows[0], plain).map((cell) => cell.length)) * size * 1.35 + 8 : 0
    room(16 + firstRow)
    header()
    for (const row of rows) {
      const wrapped = cells(row, plain)
      const height = Math.max(...wrapped.map((cell) => cell.length)) * size * 1.35 + 8
      if (y - height < bottom) { start(false); header() }
      let x = SIDE
      wrapped.forEach((cell, i) => {
        cell.forEach((line, k) => at(x + 5, y - 4 - k * size * 1.35, line, size, !head && i === 0 ? bold : plain))
        x += widths[i]
      })
      y -= height
      page.drawLine({ start: { x: SIDE, y }, end: { x: SIDE + widths.reduce((a, b) => a + b, 0), y }, thickness: 0.5, color: RULE })
    }
    y -= 8
  }

  // ---- Page 1: who, what, when ----
  start(true)
  const top = y
  const rightSide = [`Fence request ${request.reference}`, day].filter(Boolean).map(clean)
  rightSide.forEach((text, i) => { const font = i ? plain : bold; at(WIDTH - SIDE - font.widthOfTextAtSize(text, i ? 9.5 : 10.5), top - i * 15, text, i ? 9.5 : 10.5, font, i ? SOFT : INK) })
  const nameWidth = FULL - Math.max(...rightSide.map((text) => bold.widthOfTextAtSize(text, 10.5))) - 24
  for (const line of wrap(company.name, bold, 16, nameWidth).slice(0, 3)) { at(SIDE, y, line, 16, bold); y -= 20 }
  const reach = [company.phone, company.email].filter(Boolean).join('  ·  ')
  if (reach) for (const line of wrap(reach, plain, 9.5, nameWidth)) { at(SIDE, y, line, 9.5, plain, SOFT); y -= 13 }
  y = Math.min(y, top - 30) - 6
  page.drawLine({ start: { x: SIDE, y }, end: { x: WIDTH - SIDE, y }, thickness: 1.2, color: GREEN })
  y -= 14
  paragraph(requestSentence(request), { size: 14, font: bold, after: 6 })

  const image = await embedPicture(doc, request, own)
  if (image) {
    const fit = Math.min(FULL / image.width, 236 / image.height)
    const [w, h] = [image.width * fit, image.height * fit]
    room(h + 18)
    page.drawRectangle({ x: SIDE, y: y - h, width: FULL, height: h, color: TINT })
    page.drawImage(image, { x: SIDE + (FULL - w) / 2, y: y - h, width: w, height: h })
    y -= h + 5
    paragraph(request.picture!.kind === 'live' ? 'The design as the homeowner saw it.' : 'A picture of this style. Height, gates and extras can differ from the request.', { size: 8, color: SOFT, after: 6 })
  } else if (request.design) {
    drawStyle(page, request.design, SIDE, y - 150, FULL, 150)
    y -= 155
    paragraph(`A simple drawing of the style, not a photo.${request.gates.length ? ' Gates are listed below.' : ''}`, { size: 8, color: SOFT, after: 6 })
  }

  heading('Project', 60)
  table([130, FULL - 130], requestRows(request).map(([label, value]) => [label, value]))
  heading('Contact', 60)
  const { contact } = request
  table([130, FULL - 130], [
    ['Name', [contact.firstName, contact.lastName].filter(Boolean).join(' ')],
    [contact.method === 'phone' ? 'Phone (preferred)' : 'Phone', contact.phone || 'Not given'],
    [contact.method === 'email' ? 'Email (preferred)' : 'Email', contact.email || 'Not given'],
    ['Address', [contact.address || 'Not given', `ZIP ${contact.zip}`].join(contact.address.includes('\n') ? '\n' : ', ')],
  ])
  if (request.yard.comments) { heading('Comments'); paragraph(request.yard.comments, { after: 6 }) }

  // ---- The plan ----
  const measure = (text: string, size: number) => bold.widthOfTextAtSize(clean(text), size)
  const plan = drawPlan(request, FULL, request.plan && request.plan.points.length > 14 ? 420 : request.plan?.origin === 'sample' ? 225 : 250, measure)
  if (plan && request.plan) {
    const example = request.plan.origin === 'sample'
    heading(example ? 'Example layout' : 'Fence plan', plan.height + 60)
    if (example) {
      page.drawRectangle({ x: SIDE, y: y - 20, width: FULL, height: 20, color: CEDAR })
      at(SIDE + 8, y - 5, `${SAMPLE_LABEL}. Not the homeowner’s lot, not a measurement.`, 9.5, bold, rgb(1, 1, 1))
      y -= 26
    } else paragraph(planLines(request)[0], { color: SOFT, after: 6 })
    const [x0, y0] = [SIDE, y - plan.height]
    page.drawRectangle({ x: x0, y: y0, width: plan.width, height: plan.height, color: hex('#FAFBF9'), borderColor: RULE, borderWidth: 0.6 })
    const looks = {
      fence: { thickness: 2.4, color: GREEN }, open: { thickness: 1, color: SOFT, dashArray: [4, 4] }, gate: { thickness: 3.4, color: CEDAR }, leaf: { thickness: 1.1, color: CEDAR },
      swing: { thickness: 0.8, color: CEDAR, dashArray: [2, 2] }, slide: { thickness: 1.1, color: CEDAR }, leader: { thickness: 0.4, color: SOFT },
    }
    for (const line of plan.lines) line.points.slice(1).forEach(([x, py], i) => page.drawLine({ start: { x: x0 + line.points[i][0], y: y0 + line.points[i][1] }, end: { x: x0 + x, y: y0 + py }, ...looks[line.kind] }))
    for (const [x, py] of plan.posts) page.drawRectangle({ x: x0 + x - 2.6, y: y0 + py - 2.6, width: 5.2, height: 5.2, color: INK })
    for (const label of plan.labels) page.drawText(clean(label.text), { x: x0 + label.x, y: y0 + label.y, size: label.size, font: bold, color: label.kind === 'gate' ? CEDAR : INK })
    y = y0 - 14
    // Scale and legend in one line
    page.drawLine({ start: { x: SIDE, y }, end: { x: SIDE + plan.scale.width, y }, thickness: 1.2, color: INK })
    for (const x of [SIDE, SIDE + plan.scale.width]) page.drawLine({ start: { x, y: y - 3 }, end: { x, y: y + 3 }, thickness: 1.2, color: INK })
    page.drawText(`${plan.scale.feet} ft`, { x: SIDE + plan.scale.width + 6, y: y - 3, size: 8, font: plain, color: INK })
    const has = (kind: keyof typeof looks) => plan.lines.some((line) => line.kind === kind)
    const keys: [keyof typeof looks, string][] = [['fence', 'Fence'], ...(has('gate') ? [['gate', 'Gate opening'] as [keyof typeof looks, string]] : []), ...(has('swing') ? [['swing', 'Swing'] as [keyof typeof looks, string]] : []), ...(has('slide') ? [['slide', 'Slides this way'] as [keyof typeof looks, string]] : []), ...(has('open') ? [['open', 'Left open'] as [keyof typeof looks, string]] : [])]
    let x = WIDTH - SIDE
    if (request.plan.source === 'live-map') { x -= plain.widthOfTextAtSize('North is up', 8); page.drawText('North is up', { x, y: y - 3, size: 8, font: plain, color: SOFT }); x -= 14 }
    for (const [kind, text] of keys.reverse()) {
      x -= plain.widthOfTextAtSize(text, 8)
      page.drawText(text, { x, y: y - 3, size: 8, font: plain, color: INK })
      page.drawLine({ start: { x: x - 22, y }, end: { x: x - 5, y }, ...looks[kind] })
      x -= 34
    }
    y -= 16

    paragraph(`${example ? 'In the example: ' : ''}${feet(request.plan.totalFt)} of fence line in total${request.gates.some((gate) => gate.position) ? `, ${feet(request.plan.netFt)} without the gate openings` : ''}.`, { font: bold, after: 5 })
    // Runs side by side, because 32 of them in one column would fill a page
    const cell = FULL / 4
    const { runs } = request.plan
    for (let i = 0; i < runs.length; i += 4) {
      room(15)
      runs.slice(i, i + 4).forEach((run, k) => { at(SIDE + k * cell, y, run.name, 9, bold); at(SIDE + k * cell + 44, y, feet(run.lengthFt), 9) })
      y -= 14
    }
    y -= 6
  } else {
    heading('Fence plan')
    paragraph('The homeowner did not draw a line. Measure on site.', { after: 6 })
  }

  if (request.gates.length) {
    heading('Gates', 50)
    const placed = Boolean(request.plan)
    table([30, 110, 170, FULL - 310], request.gates.map((gate, i) => [String(i + 1), gate.label, `${gate.motion}.`, gate.position ? gateRow(gate, true).replace(/^.*? on /, 'On ').replace(`. ${gate.motion}.`, '') : placed ? 'Not decided yet' : 'No plan yet']), ['No.', 'Gate', 'How it opens, seen from outside', 'Where'])
  }

  // ---- Price, only when the company uses prices ----
  if (estimate?.status === 'ready') {
    heading('Preliminary range', 60)
    paragraph(`${dollars(estimate.lowCents)} to ${dollars(estimate.highCents)}`, { size: 14, font: bold, after: 4 })
    paragraph(`From the company's own rates, version ${estimate.ratesVersion}. Not an offer.`, { color: SOFT, after: 6 })
    table([250, 150, FULL - 400], estimate.lines.map((line) => [line.label, line.quantity, dollars(line.cents)]), ['Item', 'Quantity', 'Amount'])
    for (const item of estimate.assumptions) paragraph(item, { dot: true, after: 1 })
    y -= 5
  } else if (estimate) {
    heading('Price')
    paragraph('This request needs a person to work out the price.', { after: 3 })
    for (const reason of estimate.reasons) paragraph(reason, { dot: true, after: 1 })
    y -= 5
  }

  const checks = request.plan?.notes ?? []
  heading('Still to ask or check')
  for (const item of [...missingInfo(request), ...checks]) paragraph(`${item.replace(/\.$/, '')}.`, { dot: true, after: 1 })
  y -= 4
  heading('Good to know')
  for (const item of [
    request.plan ? 'Lengths are measured flat on the drawing. Slopes and obstacles can change them.' : 'All measurements are taken on site.',
    'This is not a survey. The lot line, permits, HOA rules and buried lines have to be checked before anyone digs.',
    ...(replaced ? ['Some letters can’t be printed here and show as a question mark. The request online has the original text.'] : []),
  ]) paragraph(item, { dot: true, after: 1 })
  if (projectUrl && /^https?:\/\//.test(projectUrl)) {
    y -= 6
    const lines = wrap(projectUrl, plain, 9, FULL)
    room(16 + lines.length * 13)
    at(SIDE, y, 'Open this request online', 9.5, bold)
    y -= 14
    for (const line of lines) {
      at(SIDE, y, line, 9, plain, GREEN)
      const link = doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [SIDE, y - 11, SIDE + plain.widthOfTextAtSize(line, 9), y + 2], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(new URL(projectUrl).href) } }))
      const own = page.node.Annots()
      if (own) own.push(link)
      else page.node.set(PDFName.of('Annots'), doc.context.obj([link]))
      y -= 13
    }
  }

  // ---- Site visit ----
  room(102)
  y -= 12
  page.drawRectangle({ x: SIDE, y: y - 88, width: FULL, height: 88, borderColor: GREEN, borderWidth: 0.9, color: rgb(1, 1, 1) })
  at(SIDE + 12, y - 12, 'Site visit', 11, bold, GREEN)
  at(SIDE + 12, y - 28, 'Measurements, lot line and gate positions checked on site.', 9, plain, SOFT)
  const field = (x: number, width: number, label: string) => { page.drawLine({ start: { x, y: y - 64 }, end: { x: x + width, y: y - 64 }, thickness: 0.7, color: INK }); at(x, y - 69, label, 8, plain, SOFT) }
  field(SIDE + 12, 130, 'Measured length in feet')
  field(SIDE + 162, 210, 'Checked by')
  field(SIDE + 392, FULL - 404, 'Date')

  const pages = doc.getPages()
  pages.forEach((sheet, i) => {
    sheet.drawLine({ start: { x: SIDE, y: 44 }, end: { x: WIDTH - SIDE, y: 44 }, thickness: 0.6, color: RULE })
    const left = `${sample ? 'Sample request ' : 'Request '}${clean(request.reference)}`
    const right = `Page ${i + 1} of ${pages.length}`
    sheet.drawText(left, { x: SIDE, y: 31, size: 8, font: plain, color: SOFT })
    sheet.drawText(right, { x: WIDTH - SIDE - plain.widthOfTextAtSize(right, 8), y: 31, size: 8, font: plain, color: SOFT })
  })
  doc.setTitle(`${sample ? 'Sample fence' : 'Fence'} request ${request.reference}`)
  doc.setAuthor(company.name)
  doc.setLanguage('en-US')
  if (day) { doc.setCreationDate(created); doc.setModificationDate(created) }
  return doc.save()
}

/** Three bays of the chosen style, to scale. Stands in when there is no picture that can go on paper. */
function drawStyle(page: PDFPage, design: NonNullable<FenceRequest['design']>, x: number, y: number, width: number, height: number) {
  const { id } = design.style
  const { swatch } = finishOf({ style: id, finish: design.finish.id })
  const color = hex(swatch)
  const tone = parseInt(swatch.slice(1, 3), 16)
  const shade = (by: number) => { const n = parseInt(swatch.slice(1), 16); const c = (v: number) => Math.min(1, Math.max(0, (v / 255) * by)); return rgb(c(n >> 16), c((n >> 8) & 255), c(n & 255)) }
  const edge = tone < 70 ? shade(1.9) : shade(0.72)
  page.drawRectangle({ x, y, width, height, color: hex('#DDE7E6') })
  page.drawRectangle({ x, y, width, height: 17, color: hex('#A9BB92') })
  const bay = STYLES[id].bayFt
  const scale = Math.min((width - 24) / (bay * 3 + 0.6), (height - 40) / (design.heightFt + 0.8))
  const [ground, tall] = [y + 14, design.heightFt * scale]
  const from = x + (width - bay * 3 * scale) / 2
  const slim = STYLES[id].family === 'aluminum' || STYLES[id].family === 'chain-link'
  const post = (slim ? 0.2 : 0.42) * scale
  const block = (bx: number, by: number, w: number, h: number, fill = color) => page.drawRectangle({ x: bx, y: by, width: w, height: h, color: fill, borderColor: edge, borderWidth: 0.35 })
  for (let k = 0; k < 3; k++) {
    const [a, b] = [from + k * bay * scale + post / 2, from + (k + 1) * bay * scale - post / 2]
    const lattice = id === 'vinyl-lattice' || design.choice.topper === 'lattice'
    const [low, high] = [ground + 0.15 * scale, ground + tall - (lattice ? scale : 0)]
    const upright = (step: number, w: number, top = high, fill?: typeof color) => { const n = Math.max(1, Math.round((b - a) / (step * scale))); for (let i = 0; i < n; i++) block(a + ((b - a) * (i + 0.5)) / n - (w * scale) / 2, low, w * scale, top - low, fill) }
    const across = (step: number) => { const n = Math.max(1, Math.round((high - low) / (step * scale))); for (let i = 0; i < n; i++) block(a, low + ((high - low) * i) / n, b - a, (high - low) / n) }
    const rails = (list: number[], h = 0.12) => { for (const r of list) block(a, low + (high - low) * r - (h * scale) / 2, b - a, h * scale) }
    if (id === 'horizontal-wood' || id === 'composite-horizontal') across(0.5)
    else if (id === 'vinyl-picket') { rails([0.2, 0.8], 0.28); upright(0.5, 0.25) }
    else if (id === 'vinyl-semi') { upright(0.58, 0.48); rails([0.03, 0.97], 0.35) }
    else if (STYLES[id].family === 'aluminum') { rails(id === 'aluminum-spear' ? [0.08, 0.86] : [0.08, 0.84, 0.985]); upright(0.38, 0.07, id === 'aluminum-spear' ? high : high - 0.02 * tall) }
    else if (STYLES[id].family === 'chain-link') {
      const step = 0.42 * scale
      for (let s = a - (high - low); s < b; s += step) for (const lean of [1, -1]) {
        const [x1, x2] = [Math.max(a, s), Math.min(b, s + high - low)]
        if (x2 <= x1) continue
        const rise = (px: number) => (lean > 0 ? low + (px - s) : high - (px - s))
        page.drawLine({ start: { x: x1, y: rise(x1) }, end: { x: x2, y: rise(x2) }, thickness: 0.5, color: tone < 70 ? color : edge })
      }
      if (id === 'chain-link-slats') upright(0.36, 0.24)
      rails([1], 0.14)
    } else { upright(id === 'wood-shadowbox' || id === 'wood-board-on-board' ? 0.42 : 0.5, id === 'wood-shadowbox' || id === 'wood-board-on-board' ? 0.42 : 0.5); if (id.startsWith('vinyl') || id === 'composite-vertical') rails([0.02, 0.98], 0.35) }
    if (lattice) {
      const step = scale * 0.33
      block(a, high, b - a, scale * 0.08)
      block(a, high + scale * 0.92, b - a, scale * 0.08)
      for (let s = a - scale * 0.84; s < b; s += step) for (const lean of [1, -1]) {
        const [x1, x2] = [Math.max(a, s), Math.min(b, s + scale * 0.84)]
        const rise = (px: number) => high + scale * 0.08 + (lean > 0 ? px - s : scale * 0.84 - (px - s))
        if (x2 > x1) page.drawLine({ start: { x: x1, y: rise(x1) }, end: { x: x2, y: rise(x2) }, thickness: 1.1, color: edge })
      }
    }
  }
  for (let k = 0; k < 4; k++) {
    const px = from + k * bay * scale - post / 2
    block(px, ground - 1, post, tall + 0.25 * scale)
    block(px - post * 0.12, ground - 1 + tall + 0.25 * scale, post * 1.24, 0.12 * scale, design.choice.light === 'solar' ? hex('#F2D58A') : color)
  }
}
