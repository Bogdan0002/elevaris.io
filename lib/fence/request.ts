import { STYLES, WALK_GATE_FT, type HeightFt, type StyleId, type FinishId } from './catalog'
import type { FenceBusiness } from './business'
import { fencePhrase, finishOf, type FenceDesign } from './design'
import { feet, readRoute, type Sketch } from './route'

export type LengthStatus = 'entered' | 'needs-measuring' | 'not-given' | 'drawn'
export type Removal = 'yes' | 'no' | 'unsure'
export type Timing = 'soon' | 'few-months' | 'planning'

export const REMOVAL_LABELS: Record<Removal, string> = { yes: 'Yes', no: 'No', unsure: 'Not sure' }
export const TIMING_LABELS: Record<Timing, string> = { soon: 'Soon', 'few-months': 'In a few months', planning: 'Just planning' }

/** The only contact the demo can send. The fields are read-only, so nobody's real details end up in here. */
export const SAMPLE_CONTACT = { firstName: 'Taylor', zip: '33602', email: 'taylor@example.com', phone: '(813) 555-0142' } as const
export type ContactMethod = 'email' | 'phone'

/** What the form holds while it is being filled in. */
export interface YardForm {
  length: string
  needsMeasuring: boolean
  removal: Removal | null
  timing: Timing | null
  contact: ContactMethod
}

export const emptyYard: YardForm = { length: '', needsMeasuring: false, removal: null, timing: null, contact: 'email' }

/** Turning on "I need help measuring" throws away a typed length, so a stale number can't be sent. */
export function setNeedsMeasuring(form: YardForm, needsMeasuring: boolean): YardForm {
  return { ...form, needsMeasuring, length: needsMeasuring ? '' : form.length }
}

const MAX_LENGTH_FT = 5000

export function readLength(form: YardForm, design: FenceDesign | null): { feet: number | null; status: LengthStatus; error: string | null } {
  if (form.needsMeasuring) return { feet: null, status: 'needs-measuring', error: null }
  const text = form.length.trim()
  if (!text) return { feet: null, status: 'not-given', error: null }
  const bad = (error: string) => ({ feet: null, status: 'not-given' as const, error })
  if (!/^\d+(\.\d+)?$/.test(text)) return bad('Enter the length in feet as a number, like 120.')
  const feet = Number(text)
  if (feet <= 0) return bad('Enter a length above 0 ft, or choose help measuring.')
  if (feet > MAX_LENGTH_FT) return bad(`Enter a length up to ${MAX_LENGTH_FT.toLocaleString('en-US')} ft.`)
  if (design?.gate === 'walk' && feet < WALK_GATE_FT) return bad(`The length includes the gate, so it can't be shorter than ${WALK_GATE_FT} ft.`)
  return { feet, status: 'entered', error: null }
}

export interface DrawnPlan {
  readonly source: Sketch['source']
  readonly closed: boolean
  readonly points: readonly { readonly name: string; readonly eastFt: number; readonly northFt: number }[]
  readonly runs: readonly { readonly name: string; readonly lengthFt: number }[]
  readonly totalFt: number
  readonly netFt: number
  /** `position` is null when a gate was asked for but not placed. */
  readonly gate: null | { readonly widthFt: number; readonly position: null | { readonly run: string; readonly from: string; readonly centerFt: number; readonly fromFt: number; readonly toFt: number } }
}

/** Copies a sketch for the request. The points move so that A is at zero, which leaves nothing to locate. */
export function drawPlan(sketch: Sketch): DrawnPlan {
  const route = readRoute(sketch)
  if (!route.ok) throw new Error(route.issues[0]?.text ?? 'Draw at least one run first.')
  const [origin] = sketch.points
  return {
    source: sketch.source,
    closed: sketch.closed,
    points: route.points.map(({ point, name }) => ({ name, eastFt: point.eastFt - origin.eastFt, northFt: point.northFt - origin.northFt })),
    runs: route.runs.map((run) => ({ name: run.name, lengthFt: run.lengthFt })),
    totalFt: route.totalFt,
    netFt: route.netFt,
    gate: sketch.gate && { widthFt: sketch.gate.widthFt, position: route.gate && { run: route.gate.run.name, from: route.gate.run.fromName, centerFt: route.gate.centerFt, fromFt: route.gate.fromFt, toFt: route.gate.toFt } },
  }
}

/** What the installer gets. A copy of the design at the moment of sending, with labels, so later edits can't change it. */
export interface SampleRequest {
  readonly version: 1
  readonly mode: 'sample'
  readonly reference: string
  readonly createdAt: string
  readonly source: { readonly company: string; readonly slug: string; readonly entry: 'designer' | 'quick-estimate' }
  readonly design: null | {
    readonly style: { readonly id: StyleId; readonly label: string }
    readonly finish: { readonly id: FinishId; readonly label: string }
    readonly heightFt: HeightFt
    readonly gate: { readonly type: 'none' | 'walk'; readonly widthFt: number | null }
  }
  readonly yard: {
    readonly lengthFt: number | null
    readonly lengthStatus: LengthStatus
    readonly removal: Removal | null
    readonly timing: Timing | null
  }
  /** The accepted drawing. Shape and distances only: no map, no address, no place on earth. */
  readonly plan?: DrawnPlan
  readonly contact: { readonly firstName: string; readonly zip: string; readonly method: ContactMethod; readonly value: string }
  /** A picture of the exact design, or null. The request is complete without it. */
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
function newReference() {
  const bytes = crypto.getRandomValues(new Uint8Array(5))
  return `DEMO-${Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('')}`
}

export function buildRequest(input: {
  business: FenceBusiness
  design: FenceDesign | null
  form: YardForm
  picture: SampleRequest['picture']
  /** Only an accepted one. It is the length then. */
  sketch?: Sketch | null
  now?: Date
  reference?: string
}): SampleRequest {
  const { business, design, form } = input
  const plan = input.sketch ? drawPlan(input.sketch) : null
  const length = plan ? { feet: plan.totalFt, status: 'drawn' as const, error: null } : readLength(form, design)
  if (length.error) throw new Error(length.error)
  return freeze<SampleRequest>({
    version: 1,
    mode: 'sample',
    reference: input.reference ?? newReference(),
    createdAt: (input.now ?? new Date()).toISOString(),
    source: { company: business.name, slug: business.slug, entry: design ? 'designer' : 'quick-estimate' },
    design: design && {
      style: { id: design.style, label: STYLES[design.style].label },
      finish: { id: design.finish, label: finishOf(design).label },
      heightFt: design.height,
      gate: { type: design.gate, widthFt: design.gate === 'walk' ? WALK_GATE_FT : null },
    },
    yard: { lengthFt: length.feet, lengthStatus: length.status, removal: form.removal, timing: form.timing },
    ...(plan ? { plan } : {}),
    contact: {
      firstName: SAMPLE_CONTACT.firstName,
      zip: SAMPLE_CONTACT.zip,
      method: form.contact,
      value: form.contact === 'email' ? SAMPLE_CONTACT.email : SAMPLE_CONTACT.phone,
    },
    picture: design ? input.picture : null,
  })
}

// ---- Reading a request back. Everything below works from the stored copy only. ----------------

export function requestedDesign(request: SampleRequest): FenceDesign | null {
  const { design } = request
  return design && { style: design.style.id, finish: design.finish.id, height: design.heightFt, gate: design.gate.type }
}

/** "6 ft horizontal cedar, 4 ft walk gate, needs measuring." */
export function requestSentence(request: SampleRequest) {
  const design = requestedDesign(request)
  const { lengthFt, lengthStatus } = request.yard
  const length = lengthStatus === 'drawn' ? `about ${feet(lengthFt!)} drawn` : lengthStatus === 'entered' ? `about ${lengthFt!.toLocaleString('en-US')} ft` : lengthStatus === 'needs-measuring' ? 'needs measuring' : 'length not given'
  const parts = design
    ? [fencePhrase(design), design.gate === 'walk' ? `${request.design!.gate.widthFt} ft walk gate` : 'no gate', length]
    : ['Style not decided', length]
  return `${parts.join(', ')}.`
}

/** What the installer still has to ask. */
export function missingInfo(request: SampleRequest): string[] {
  const { yard, design } = request
  return [
    !design && 'Fence style, height and gate',
    yard.lengthStatus === 'needs-measuring' && 'Fence length. They asked for help measuring',
    yard.lengthStatus === 'not-given' && 'Fence length. They left it blank',
    yard.removal === null && 'Whether an old fence has to come out',
    yard.removal === 'unsure' && 'Old fence. They are not sure if it has to come out',
    yard.timing === null && 'When they want it built',
    request.plan?.gate && !request.plan.gate.position && 'Where the gate should go',
    request.plan ? 'Property address, boundaries, measurements and site conditions' : 'Property address and site conditions',
  ].filter((item): item is string => Boolean(item))
}

export function requestRows(request: SampleRequest): [string, string][] {
  const { design, yard } = request
  return [
    ['Style', design?.style.label ?? 'Not decided'],
    ...(design ? ([['Finish', design.finish.label], ['Height', `${design.heightFt} ft`], ['Gate', design.gate.type === 'walk' ? `Walk gate, ${design.gate.widthFt} ft` : 'None']] as [string, string][]) : []),
    ['Length', yard.lengthStatus === 'drawn' ? `About ${feet(yard.lengthFt!)} drawn, gates included` : yard.lengthStatus === 'entered' ? `About ${yard.lengthFt!.toLocaleString('en-US')} ft, gates included` : yard.lengthStatus === 'needs-measuring' ? 'Needs measuring' : 'Not given'],
    ['Remove old fence', yard.removal ? REMOVAL_LABELS[yard.removal] : 'Not given'],
    ['Timing', yard.timing ? TIMING_LABELS[yard.timing] : 'Not given'],
  ]
}

/** The drawing in words, for the installer and for a screen reader. */
export function planLines(request: SampleRequest): string[] {
  const { plan } = request
  if (!plan) return []
  const design = requestedDesign(request)
  const { gate } = plan
  return [
    [plan.source === 'sample' ? 'Sample plan' : 'Drawn on a map', design && fencePhrase(design)].filter(Boolean).join(' • '),
    `Approx. ${feet(plan.totalFt)}${gate?.position ? ` including gate • ${feet(plan.netFt)} excluding opening` : ''}`,
    plan.runs.map((run) => `${run.name} ${feet(run.lengthFt)}`).join(' • '),
    gate?.position ? `One ${gate.widthFt} ft walk gate on ${gate.position.run}, center ${feet(gate.position.centerFt)} from ${gate.position.from}` : gate ? `One ${gate.widthFt} ft walk gate, position not decided` : 'No gate',
    'Installer to confirm measurements and boundaries.',
  ]
}

export function requestText(request: SampleRequest) {
  return [
    `Sample request ${request.reference} (simulated, no real customer)`,
    requestSentence(request),
    '',
    ...requestRows(request).map(([label, value]) => `${label}: ${value}`),
    ...(request.plan ? ['', ...planLines(request)] : []),
    '',
    `Contact: ${request.contact.firstName}, ZIP ${request.contact.zip}, ${request.contact.value}`,
    '',
    'Still to ask:',
    ...missingInfo(request).map((item) => `- ${item}`),
  ].join('\n')
}
