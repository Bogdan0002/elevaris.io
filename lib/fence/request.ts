import { GATES, STYLES, styleName, type FinishId, type HeightFt, type StyleId } from './catalog'
import type { FenceBusiness } from './business'
import { extrasList, fencePhrase, finishOf, type FenceDesign, type Look } from './design'
import { gateLabel, gateMotion, gatesPhrase, type FenceGate } from './gates'
import { feet, gateNotes, isExample, readRoute, type Block, type Sketch, type XY } from './route'

export type LengthStatus = 'entered' | 'needs-measuring' | 'not-given' | 'drawn'
export type Removal = 'yes' | 'no' | 'unsure'
export type Timing = 'soon' | 'few-months' | 'planning'
export type ContactMethod = 'email' | 'phone'

export const REMOVAL_LABELS: Record<Removal, string> = { yes: 'Yes', no: 'No', unsure: 'Not sure' }
export const TIMING_LABELS: Record<Timing, string> = { soon: 'Soon', 'few-months': 'In a few months', planning: 'Just planning' }

export interface Contact {
  firstName: string
  lastName: string
  zip: string
  email: string
  phone: string
  /** Where the work would be. Only ever typed or confirmed by the homeowner. */
  address: string
}

/** The only contact a demo can send. The fields are read-only there, so nobody's real details end up in it. */
export const SAMPLE_CONTACT: Contact = { firstName: 'Taylor', lastName: '', zip: '33602', email: 'taylor@example.com', phone: '(813) 555-0142', address: '' }

/** What the form holds while it is being filled in. */
export interface YardForm {
  length: string
  needsMeasuring: boolean
  removal: Removal | null
  timing: Timing | null
  method: ContactMethod
  comments: string
  contact: Contact
  /** A separate, optional yes to other messages. Never needed for the request. */
  marketing: boolean
}

export const emptyContact: Contact = { firstName: '', lastName: '', zip: '', email: '', phone: '', address: '' }
export const emptyYard: YardForm = { length: '', needsMeasuring: false, removal: null, timing: null, method: 'email', comments: '', contact: emptyContact, marketing: false }

/** Turning on "I need help measuring" throws away a typed length, so a stale number can't be sent. */
export function setNeedsMeasuring(form: YardForm, needsMeasuring: boolean): YardForm {
  return { ...form, needsMeasuring, length: needsMeasuring ? '' : form.length }
}

const MAX_LENGTH_FT = 5000

export function readLength(form: YardForm, gates: readonly Pick<FenceGate, 'widthFt'>[] = []): { feet: number | null; status: LengthStatus; error: string | null } {
  if (form.needsMeasuring) return { feet: null, status: 'needs-measuring', error: null }
  const text = form.length.trim()
  if (!text) return { feet: null, status: 'not-given', error: null }
  const bad = (error: string) => ({ feet: null, status: 'not-given' as const, error })
  if (!/^\d+(\.\d+)?$/.test(text)) return bad('Enter the length in feet as a number, like 120.')
  const length = Number(text)
  if (length <= 0) return bad('Enter a length above 0 ft, or choose help measuring.')
  if (length > MAX_LENGTH_FT) return bad(`Enter a length up to ${MAX_LENGTH_FT.toLocaleString('en-US')} ft.`)
  const openings = gates.reduce((sum, gate) => sum + gate.widthFt, 0)
  if (length < openings) return bad(`The length includes the gates, so it can't be shorter than ${openings} ft.`)
  return { feet: length, status: 'entered', error: null }
}

export type ContactField = 'firstName' | 'zip' | 'email' | 'phone'
export type ContactErrors = Partial<Record<ContactField, string>>

/** The server runs the same check, so a message on the page and a refused request always agree. */
export function checkContact(contact: Contact, method: ContactMethod): ContactErrors {
  const errors: ContactErrors = {}
  if (!contact.firstName.trim()) errors.firstName = 'Enter your first name.'
  if (!/^\d{5}(-\d{4})?$/.test(contact.zip.trim())) errors.zip = 'Enter a 5-digit ZIP code.'
  const email = contact.email.trim()
  const digits = contact.phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')
  if ((method === 'email' || email) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Enter an email address like name@example.com.'
  if ((method === 'phone' || digits) && !/^[2-9]\d{9}$/.test(digits)) errors.phone = 'Enter a 10-digit phone number.'
  return errors
}

export interface DrawnGate {
  readonly label: string
  readonly widthFt: number
  readonly motion: string
  readonly kind: FenceGate['kind']
  readonly hinge: FenceGate['hinge']
  readonly opens: FenceGate['opens']
  readonly slides: FenceGate['slides']
  readonly powered: boolean
  /** Null when a gate was asked for but not placed. */
  readonly position: null | { readonly run: string; readonly from: string; readonly centerFt: number; readonly fromFt: number; readonly toFt: number }
}

/** Goes wherever a line from the sample yard is shown, so nobody takes it for a measurement. */
export const SAMPLE_LABEL = 'Sample yard · illustrative only'

export interface DrawnPlan {
  readonly source: Sketch['source']
  /** How the line came about. */
  readonly origin: 'drawn' | 'suggested' | 'sample'
  readonly closed: boolean
  readonly points: readonly { readonly name: string; readonly eastFt: number; readonly northFt: number }[]
  readonly runs: readonly { readonly name: string; readonly lengthFt: number }[]
  readonly totalFt: number
  readonly netFt: number
  /** Things worth checking on site, in plain words. */
  readonly notes: readonly string[]
}

/** Copies a sketch for the request. The points move so that A is at zero, which leaves nothing to locate. */
export function drawPlan(sketch: Sketch, options: { suggested?: boolean; house?: Block | readonly XY[] | null } = {}): DrawnPlan {
  const route = readRoute(sketch)
  if (!route.ok) throw new Error(route.issues[0]?.text ?? 'Draw at least one run first.')
  const [origin] = sketch.points
  return {
    source: sketch.source,
    origin: isExample(sketch) ? 'sample' : options.suggested ? 'suggested' : 'drawn',
    closed: sketch.closed,
    points: route.points.map(({ point, name }) => ({ name, eastFt: point.eastFt - origin.eastFt, northFt: point.northFt - origin.northFt })),
    runs: route.runs.map((run) => ({ name: run.name, lengthFt: run.lengthFt })),
    totalFt: route.totalFt,
    netFt: route.netFt,
    notes: gateNotes(route, options.house ?? null).map((note) => {
      const placed = route.gates.find((item) => item.gate.id === note.gate)!
      return `${gateLabel(placed.gate)} on ${placed.run.name}: ${note.text}`
    }),
  }
}

function drawnGates(sketch: Sketch | null, withPlan: boolean): DrawnGate[] {
  if (!sketch) return []
  const route = readRoute(sketch)
  return sketch.gates.map((gate): DrawnGate => {
    const placed = withPlan ? route.gates.find((item) => item.gate.id === gate.id) : undefined
    return {
      label: gateLabel(gate), widthFt: gate.widthFt, motion: gateMotion(gate), kind: gate.kind, hinge: gate.hinge, opens: gate.opens, slides: gate.slides, powered: gate.powered,
      position: placed ? { run: placed.run.name, from: placed.run.fromName, centerFt: placed.centerFt, fromFt: placed.fromFt, toFt: placed.toFt } : null,
    }
  })
}

/** What the installer gets. A copy at the moment of sending, with labels, so later edits or a new catalog can't change it. */
export interface FenceRequest {
  readonly version: 2
  readonly mode: 'sample' | 'live'
  readonly reference: string
  readonly createdAt: string
  readonly source: { readonly company: string; readonly slug: string; readonly entry: 'designer' | 'quick-estimate' }
  readonly design: null | {
    readonly choice: FenceDesign
    readonly style: { readonly id: StyleId; readonly label: string }
    readonly finish: { readonly id: FinishId; readonly label: string }
    readonly heightFt: HeightFt
    readonly extras: readonly string[]
  }
  readonly gates: readonly DrawnGate[]
  readonly yard: {
    readonly lengthFt: number | null
    readonly lengthStatus: LengthStatus
    readonly removal: Removal | null
    readonly timing: Timing | null
    readonly comments: string
  }
  /** The accepted drawing. Shape and distances only: no map, no address, no place on earth. */
  readonly plan?: DrawnPlan
  readonly contact: Contact & { readonly method: ContactMethod; readonly marketing: boolean }
  /** A picture of the exact design, or the closest render we have. The request is complete without it. */
  readonly picture: { readonly src: string; readonly kind: 'live' | 'matching-render' } | null
}

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze)
    Object.freeze(value)
  }
  return value
}

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export function newReference(prefix: string) {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return `${prefix}-${Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('')}`
}

export function buildRequest(input: {
  business: FenceBusiness
  /** Null when the homeowner skipped the design. */
  design: FenceDesign | null
  form: YardForm
  picture: FenceRequest['picture']
  /** Always passed with a design, because the gates are in it. It is only the length when `accepted`. */
  sketch?: Sketch | null
  accepted?: boolean
  suggested?: boolean
  house?: Block | readonly XY[] | null
  now?: Date
  reference?: string
}): FenceRequest {
  const { business, design, form } = input
  const demo = business.mode === 'demo'
  const plan = input.sketch && input.accepted ? drawPlan(input.sketch, input) : null
  // A line on the sample yard goes along as an example. The length stays what the homeowner said, or unknown.
  const length = plan && plan.origin !== 'sample' ? { feet: plan.totalFt, status: 'drawn' as const, error: null } : readLength(form, design ? input.sketch?.gates : [])
  if (length.error) throw new Error(length.error)
  const contact = demo ? SAMPLE_CONTACT : form.contact
  const [error] = Object.values(checkContact(contact, form.method))
  if (error) throw new Error(error)
  return freeze<FenceRequest>({
    version: 2,
    mode: demo ? 'sample' : 'live',
    reference: input.reference ?? newReference(demo ? 'DEMO' : 'F'),
    createdAt: (input.now ?? new Date()).toISOString(),
    source: { company: business.name, slug: business.slug, entry: design ? 'designer' : 'quick-estimate' },
    design: design && {
      choice: { ...design },
      style: { id: design.style, label: styleName(STYLES[design.style]) },
      finish: { id: design.finish, label: finishOf(design).label },
      heightFt: design.height,
      extras: extrasList(design, Boolean(input.sketch?.gates.length)),
    },
    gates: design ? drawnGates(input.sketch ?? null, Boolean(plan)) : [],
    yard: { lengthFt: length.feet, lengthStatus: length.status, removal: form.removal, timing: form.timing, comments: form.comments.trim().slice(0, 2000) },
    ...(plan ? { plan } : {}),
    contact: { ...contact, method: form.method, marketing: demo ? false : form.marketing },
    picture: design ? input.picture : null,
  })
}

// ---- Reading a request back. Everything below works from the stored copy only. ----------------

export function requestedLook(request: FenceRequest): Look | null {
  return request.design && { design: { ...request.design.choice }, gates: request.gates.map(({ kind, widthFt }) => ({ kind, widthFt })) }
}

const hasExample = (request: FenceRequest) => request.plan?.origin === 'sample'
const lengthWords = (request: FenceRequest) => {
  const { lengthFt, lengthStatus } = request.yard
  return lengthStatus === 'drawn' ? `about ${feet(lengthFt!)} drawn` : lengthStatus === 'entered' ? `about ${lengthFt!.toLocaleString('en-US')} ft` : lengthStatus === 'needs-measuring' ? 'needs measuring' : hasExample(request) ? 'actual length unknown' : 'length not given'
}

/** "6 ft horizontal cedar, 4 ft walk gate, needs measuring." */
export function requestSentence(request: FenceRequest) {
  const look = requestedLook(request)
  return `${(look ? [fencePhrase(look.design), gatesPhrase(look.gates), lengthWords(request)] : ['Style not decided', lengthWords(request)]).join(', ')}.`
}

/** What the installer still has to ask. */
export function missingInfo(request: FenceRequest): string[] {
  const { yard, design, contact } = request
  const place = contact.address ? '' : 'Property address'
  const unplaced = request.plan ? request.gates.filter((gate) => !gate.position) : []
  return [
    !design && 'Fence style, height and gates',
    yard.lengthStatus === 'needs-measuring' && 'Fence length. They asked for help measuring',
    yard.lengthStatus === 'not-given' && (hasExample(request) ? 'Fence length. The attached line is only an example on the sample yard' : 'Fence length. They left it blank'),
    yard.removal === null && 'Whether an old fence has to come out',
    yard.removal === 'unsure' && 'Old fence. They are not sure if it has to come out',
    yard.timing === null && 'When they want it built',
    ...unplaced.map((gate) => `Where the ${gate.label} should go`),
    [place, request.plan ? 'boundaries, measurements and site conditions' : 'site conditions'].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()),
  ].filter((item): item is string => Boolean(item))
}

const placedGates = (request: FenceRequest) => request.gates.filter((gate) => gate.position)

export function requestRows(request: FenceRequest): [string, string][] {
  const { design, yard } = request
  return [
    ['Style', design?.style.label ?? 'Not decided'],
    ...(design ? ([
      ['Finish', design.finish.label],
      ['Height', `${design.heightFt} ft`],
      ...(design.extras.length ? [['Extras', design.extras.join(', ')]] : []),
      ['Gates', request.gates.length ? request.gates.map((gate) => gate.label).join(', ') : 'None'],
    ] as [string, string][]) : []),
    ['Length', yard.lengthStatus === 'drawn' ? `About ${feet(yard.lengthFt!)} drawn, gates included` : yard.lengthStatus === 'entered' ? `About ${yard.lengthFt!.toLocaleString('en-US')} ft, gates included` : yard.lengthStatus === 'needs-measuring' ? 'Needs measuring' : hasExample(request) ? 'Actual length unknown' : 'Not given'],
    ...(hasExample(request) ? [[SAMPLE_LABEL, `${feet(request.plan!.totalFt)} of line${placedGates(request).length ? `, ${feet(request.plan!.netFt)} without the gates` : ''}`] as [string, string]] : []),
    ['Remove old fence', yard.removal ? REMOVAL_LABELS[yard.removal] : 'Not given'],
    ['Timing', yard.timing ? TIMING_LABELS[yard.timing] : 'Not given'],
  ]
}

export function gateRow(gate: DrawnGate, hasPlan: boolean) {
  const where = gate.position ? `on ${gate.position.run}, center ${feet(gate.position.centerFt)} from ${gate.position.from}` : hasPlan ? 'position not decided' : ''
  return `${gate.label}${where ? ` ${where.startsWith('on') ? where : `(${where})`}` : ''}. ${gate.motion}.`
}

const ORIGIN = { sample: `${SAMPLE_LABEL}. Not the homeowner’s lot, so none of these lengths are measurements`, suggested: 'Suggested from the lot outline, then confirmed by the homeowner', drawn: 'Drawn by the homeowner on a map' }

/** The drawing in words, for the installer and for a screen reader. */
export function planLines(request: FenceRequest): string[] {
  const { plan } = request
  if (!plan) return []
  const placed = placedGates(request)
  return [
    `${ORIGIN[plan.origin]}.`,
    `About ${feet(plan.totalFt)} of fence line${placed.length ? `, ${feet(plan.netFt)} of it without the gate openings` : ''}.`,
    `${plan.runs.map((run) => `${run.name} ${feet(run.lengthFt)}`).join(', ')}.`,
    ...request.gates.map((gate) => gateRow(gate, true)),
    ...plan.notes.map((note) => `Check: ${note}`),
    plan.origin === 'sample' ? 'The real yard still has to be measured.' : 'The installer confirms measurements and boundaries on site.',
  ]
}

export function requestText(request: FenceRequest) {
  const { contact } = request
  return [
    request.mode === 'sample' ? `Sample request ${request.reference} (made up, no real customer)` : `Request ${request.reference}`,
    requestSentence(request),
    '',
    ...requestRows(request).map(([label, value]) => `${label}: ${value}`),
    ...(request.plan ? ['', ...planLines(request)] : request.gates.length ? ['', ...request.gates.map((gate) => gateRow(gate, false))] : []),
    ...(request.yard.comments ? ['', `Comments: ${request.yard.comments}`] : []),
    '',
    `Contact: ${[contact.firstName, contact.lastName].filter(Boolean).join(' ')}, ZIP ${contact.zip}, prefers ${contact.method}`,
    ...[contact.email, contact.phone, contact.address].filter(Boolean),
    '',
    'Still to ask:',
    ...missingInfo(request).map((item) => `- ${item}`),
  ].join('\n')
}

/** How far a request got, said once for every place that shows it. */
export const gateKindLabel = (kind: FenceGate['kind']) => GATES[kind].label
