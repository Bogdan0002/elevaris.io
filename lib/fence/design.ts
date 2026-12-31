import { CAPS, FAMILIES, GATES, GATE_KINDS, STYLES, TOPPERS, type CapId, type FenceStyle, type FinishId, type GateKind, type HardwareId, type HeightFt, type LatchId, type LightId, type StyleId, type TopperId } from './catalog'
import type { FenceBusiness } from './business'
import { gatesPhrase, type FenceGate } from './gates'

/** How the whole fence looks. Gates are not in here: they belong to the line and live in the sketch. */
export interface FenceDesign {
  style: StyleId
  finish: FinishId
  height: HeightFt
  cap: CapId
  light: LightId
  topper: TopperId
  hardware: HardwareId
  latch: LatchId
}

/** A design plus the gate it is shown with. What a card, a picture or a shared link stands for. */
export interface Look {
  design: FenceDesign
  gates: Pick<FenceGate, 'kind' | 'widthFt'>[]
}

/**
 * `chosen` is false while the visitor is still looking at our example. `heightPicked` keeps a height
 * the visitor asked for when the style changes.
 */
export interface DesignState {
  design: FenceDesign
  chosen: boolean
  heightPicked: boolean
}

export type DesignAction =
  | { type: 'style'; style: StyleId }
  | { type: 'finish'; finish: FinishId }
  | { type: 'height'; height: HeightFt }
  | { type: 'cap'; cap: CapId }
  | { type: 'light'; light: LightId }
  | { type: 'topper'; topper: TopperId }
  | { type: 'hardware'; hardware: HardwareId }
  | { type: 'latch'; latch: LatchId }
  | { type: 'preset'; design: FenceDesign }
  | { type: 'confirm' }

// ---- What a company offers -------------------------------------------------------------------

/** A style as this company sells it. Without a list of its own, everything the style can do is on offer. */
export function offeredStyle(business: Pick<FenceBusiness, 'offers'>, id: StyleId): FenceStyle {
  const style = STYLES[id]
  const own = business.offers?.[id]
  if (!own) return style
  const finishes = own.finishes ? style.finishes.filter((item) => own.finishes!.includes(item.id)) : style.finishes
  const heights = own.heights ? style.heights.filter((item) => own.heights!.includes(item)) : style.heights
  return { ...style, finishes, heights, defaultHeight: heights.includes(style.defaultHeight) ? style.defaultHeight : heights[heights.length - 1] }
}

export function offeredGates(business: Pick<FenceBusiness, 'gates'>, style: StyleId): GateKind[] {
  return GATE_KINDS.filter((kind) => business.gates.includes(kind) && STYLES[style].gates.includes(kind))
}

type Extras = Pick<FenceBusiness, 'extras'>
export const offeredCaps = (business: Extras, style: StyleId) => (business.extras.caps ? STYLES[style].caps : STYLES[style].caps.slice(0, 1))
export const offersSolar = (business: Extras, style: StyleId) => business.extras.lights && STYLES[style].solar
export const offeredToppers = (business: Extras, style: StyleId) => (business.extras.toppers ? STYLES[style].toppers : STYLES[style].toppers.slice(0, 1))

export function styleDefaults(style: FenceStyle): Pick<FenceDesign, 'finish' | 'height'> {
  return { finish: style.finishes[0].id, height: style.defaultHeight }
}

export function plainDesign(style: StyleId, patch: Partial<FenceDesign> = {}): FenceDesign {
  return { style, ...styleDefaults(STYLES[style]), cap: STYLES[style].caps[0], light: 'none', topper: 'none', hardware: 'black', latch: 'lever', ...patch }
}

export function exampleState(business: Pick<FenceBusiness, 'example'>): DesignState {
  return { design: { ...business.example }, chosen: false, heightPicked: false }
}

export function designReducer(state: DesignState, action: DesignAction, business: FenceBusiness): DesignState {
  const { design } = state
  const style = offeredStyle(business, design.style)
  const set = (patch: Partial<FenceDesign>, more: Partial<DesignState> = {}): DesignState => ({ ...state, chosen: true, ...more, design: { ...design, ...patch } })
  switch (action.type) {
    case 'style': {
      if (action.style === design.style) return state.chosen ? state : { ...state, chosen: true }
      if (!business.styles.includes(action.style)) return state
      const next = offeredStyle(business, action.style)
      const defaults = styleDefaults(next)
      return set({
        style: action.style,
        finish: next.finishes.some((item) => item.id === design.finish) ? design.finish : defaults.finish,
        height: state.heightPicked && next.heights.includes(design.height) ? design.height : defaults.height,
        cap: offeredCaps(business, action.style).includes(design.cap) ? design.cap : next.caps[0],
        light: offersSolar(business, action.style) ? design.light : 'none',
        topper: offeredToppers(business, action.style).includes(design.topper) ? design.topper : 'none',
      })
    }
    case 'finish': return style.finishes.some((item) => item.id === action.finish) ? set({ finish: action.finish }) : state
    case 'height': return style.heights.includes(action.height) ? set({ height: action.height }, { heightPicked: true }) : state
    case 'cap': return offeredCaps(business, design.style).includes(action.cap) ? set({ cap: action.cap }) : state
    case 'light': return action.light === 'none' || offersSolar(business, design.style) ? set({ light: action.light }) : state
    case 'topper': return offeredToppers(business, design.style).includes(action.topper) ? set({ topper: action.topper }) : state
    case 'hardware': return business.extras.hardware ? set({ hardware: action.hardware }) : state
    case 'latch': return business.extras.hardware ? set({ latch: action.latch }) : state
    case 'preset': return { chosen: true, heightPicked: true, design: { ...action.design } }
    case 'confirm': return { ...state, chosen: true }
  }
}

/** What the visitor should be told after a style change, or null when nothing changed behind their back. */
export function resetNotice(before: FenceDesign, after: FenceDesign, heightPicked: boolean): string | null {
  if (before.style === after.style) return null
  const changes = [
    before.finish !== after.finish && `${finishOf(after).label.toLowerCase()} finish`,
    heightPicked && before.height !== after.height && `${after.height} ft`,
    before.light !== after.light && 'no post lights',
    before.topper !== after.topper && 'no lattice topper',
    before.cap !== after.cap && before.cap !== STYLES[before.style].caps[0] && `${CAPS[after.cap].label.toLowerCase()} caps`,
  ].filter((item): item is string => Boolean(item))
  return changes.length ? `This style comes with ${changes.length > 1 ? `${changes.slice(0, -1).join(', ')} and ${changes[changes.length - 1]}` : changes[0]}.` : null
}

export function finishOf(design: Pick<FenceDesign, 'style' | 'finish'>) {
  return STYLES[design.style].finishes.find((finish) => finish.id === design.finish) ?? STYLES[design.style].finishes[0]
}

export function sameDesign(a: FenceDesign, b: FenceDesign) {
  return (Object.keys(a) as (keyof FenceDesign)[]).every((key) => a[key] === b[key])
}

/** "6 ft horizontal cedar" */
export function fencePhrase(design: FenceDesign) {
  return `${design.height} ft ${STYLES[design.style].phrase(finishOf(design).word)}`
}

/** "Horizontal cedar, 6 ft". For titles and announcements. */
export function lookLabel(design: FenceDesign) {
  const phrase = STYLES[design.style].phrase(finishOf(design).word)
  return `${phrase[0].toUpperCase()}${phrase.slice(1)}, ${design.height} ft`
}

/** "6 ft horizontal cedar, 4 ft walk gate" */
export function designPhrase(look: Look) {
  return `${fencePhrase(look.design)}, ${gatesPhrase(look.gates)}`
}

/** The choices that go beyond style, finish and height, and only the ones that differ from standard. */
export function extrasList(design: FenceDesign, withGate: boolean): string[] {
  return [
    design.topper !== 'none' && TOPPERS[design.topper].label,
    design.light === 'solar' ? 'Solar post lights' : design.cap !== STYLES[design.style].caps[0] && `${CAPS[design.cap].label} post caps`,
    withGate && design.hardware === 'steel' && 'Stainless hardware',
    withGate && design.latch !== 'lever' && (design.latch === 'keyed' ? 'Keyed latch' : 'Ring latch'),
  ].filter((item): item is string => Boolean(item))
}

export const familyOf = (design: Pick<FenceDesign, 'style'>) => FAMILIES[STYLES[design.style].family]

/**
 * Every style and finish has renders of the real model, closed and with a walk gate. They are taken at the style's usual
 * height without extras, and `exact` says whether that is the design in question.
 */
export function designImage(look: Look, size: 'wide' | 'small' = 'wide') {
  const { design, gates } = look
  const gate = gates.length > 0
  const plain = plainDesign(design.style, { finish: design.finish })
  return {
    src: `/fence/looks/${design.style}-${design.finish}${gate ? '-gate' : ''}${size === 'small' ? '-s' : ''}.webp`,
    exact: sameDesign(design, plain) && (!gate || (gates.length === 1 && gates[0].kind === 'walk')),
    height: plain.height,
  }
}

/** Looks that also have the long view on the homepage, made by scripts/fence-pictures.mjs. */
const PANORAMAS = ['horizontal-wood-cedar', 'vinyl-privacy-white', 'flat-top-aluminum-black', 'horizontal-wood-walnut', 'wood-dog-ear-cedar', 'composite-horizontal-charcoal']
export function heroImage(look: Look) {
  const name = `${look.design.style}-${look.design.finish}`
  return PANORAMAS.includes(name) ? { wide: `/fence/hero/${name}.webp`, small: `/fence/hero/${name}-s.webp` } : { wide: designImage(look).src, small: designImage(look).src }
}
export const swatchImage = (design: Pick<FenceDesign, 'style' | 'finish'>) => `/fence/swatches/${design.style}-${design.finish}.webp`

// ---- Shareable links -------------------------------------------------------------------------

/** Style choices only. Nothing about a person, a place or a drawn line ever goes into an address. */
export function designQuery(look: Look) {
  const { design, gates } = look
  const query = new URLSearchParams({ view: 'designer', v: '2', style: design.style, finish: design.finish, height: String(design.height) })
  const plain = plainDesign(design.style)
  for (const key of ['cap', 'light', 'topper', 'hardware', 'latch'] as const) if (design[key] !== plain[key]) query.set(key, design[key])
  if (gates.length) query.set('gates', gates.map((gate) => `${gate.kind}-${gate.widthFt}`).join('.'))
  return query.toString()
}

type Query = Record<string, string | string[] | undefined>

/**
 * Reads a shared design against this company's own list. Anything it doesn't offer falls back piece by piece,
 * and `adjusted` says so. Returns null when the link carries no design at all. Links from the first version still work.
 */
export function readDesignQuery(query: Query, business: FenceBusiness): { look: Look; adjusted: boolean } | null {
  const one = (key: string) => (typeof query[key] === 'string' ? (query[key] as string) : undefined)
  if (!['style', 'finish', 'height', 'gate', 'gates'].some((key) => query[key] !== undefined)) return null
  const example = { look: { design: { ...business.example }, gates: [] }, adjusted: true }
  const version = one('v')
  if (version !== '1' && version !== '2') return example
  const id = business.styles.find((item) => item === one('style'))
  if (!id) return example

  const style = offeredStyle(business, id)
  let adjusted = false
  /** A missing optional choice is fine. One that is there but not on offer is a change worth mentioning. */
  function pick<T extends string>(key: string, allowed: readonly T[], fallback: T, required = false): T {
    const asked = one(key)
    const found = allowed.find((item) => item === asked)
    if (!found && (required || query[key] !== undefined)) adjusted = true
    return found ?? fallback
  }
  const defaults = styleDefaults(style)
  const design: FenceDesign = {
    style: id,
    finish: pick('finish', style.finishes.map((item) => item.id), defaults.finish, true),
    height: Number(pick('height', style.heights.map(String), String(defaults.height), true)) as HeightFt,
    cap: pick('cap', offeredCaps(business, id), style.caps[0]),
    light: pick('light', offersSolar(business, id) ? ['none', 'solar'] as const : ['none'] as const, 'none'),
    topper: pick('topper', offeredToppers(business, id), 'none'),
    hardware: pick('hardware', business.extras.hardware ? ['black', 'steel'] as const : ['black'] as const, 'black'),
    latch: pick('latch', business.extras.hardware ? ['lever', 'keyed', 'ring'] as const : ['lever'] as const, 'lever'),
  }
  const kinds = offeredGates(business, id)
  let gates: Look['gates'] = []
  if (version === '1') {
    const gate = pick('gate', ['none', 'walk'] as const, 'none', true)
    if (gate === 'walk' && kinds.includes('walk')) gates = [{ kind: 'walk', widthFt: 4 }]
  } else if (query.gates !== undefined) {
    const asked = (one('gates') ?? '').split('.').slice(0, 6)
    gates = asked.flatMap((item) => {
      const [kind, width] = item.split('-')
      const type = kinds.find((entry) => entry === kind)
      return type && GATES[type].widths.includes(Number(width)) ? [{ kind: type, widthFt: Number(width) }] : []
    })
    if (gates.length !== asked.length) adjusted = true
  }
  return { look: { design, gates }, adjusted }
}
