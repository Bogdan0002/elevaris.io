import { STYLES, WALK_GATE_FT, type FinishId, type GateId, type HeightFt, type StyleId } from './catalog'
import type { FenceBusiness } from './business'

export interface FenceDesign {
  style: StyleId
  finish: FinishId
  height: HeightFt
  gate: GateId
}

/**
 * The one state behind the sidebar, the 3D model, the summary and the request.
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
  | { type: 'gate'; gate: GateId }
  | { type: 'preset'; design: FenceDesign }
  | { type: 'confirm' }
  | { type: 'restore'; state: DesignState }

export function exampleState(business: FenceBusiness): DesignState {
  return { design: { ...business.example }, chosen: false, heightPicked: false }
}

export function styleDefaults(style: StyleId): Pick<FenceDesign, 'finish' | 'height'> {
  return { finish: STYLES[style].finishes[0].id, height: STYLES[style].defaultHeight }
}

export function designReducer(state: DesignState, action: DesignAction): DesignState {
  const { design } = state
  switch (action.type) {
    case 'style': {
      if (action.style === design.style) return { ...state, chosen: true }
      const next = styleDefaults(action.style)
      const keepsHeight = state.heightPicked && STYLES[action.style].heights.includes(design.height)
      return {
        ...state,
        chosen: true,
        design: { ...design, style: action.style, finish: next.finish, height: keepsHeight ? design.height : next.height },
      }
    }
    case 'finish':
      if (!STYLES[design.style].finishes.some((finish) => finish.id === action.finish)) return state
      return { ...state, chosen: true, design: { ...design, finish: action.finish } }
    case 'height':
      if (!STYLES[design.style].heights.includes(action.height)) return state
      return { chosen: true, heightPicked: true, design: { ...design, height: action.height } }
    case 'gate':
      return { ...state, chosen: true, design: { ...design, gate: action.gate } }
    case 'preset':
      return { chosen: true, heightPicked: true, design: { ...action.design } }
    case 'confirm':
      return { ...state, chosen: true }
    case 'restore':
      return action.state
  }
}

/** What the visitor should be told after a style change, or null when nothing changed behind their back. */
export function resetNotice(before: FenceDesign, after: FenceDesign): string | null {
  if (before.style === after.style) return null
  const finish = finishOf(after).label.toLowerCase()
  const height = before.height === after.height ? '' : ` and height to ${after.height} ft`
  return `Finish set to ${finish}${height} for this style.`
}

export function finishOf(design: FenceDesign) {
  return STYLES[design.style].finishes.find((finish) => finish.id === design.finish)!
}

export function sameDesign(a: FenceDesign, b: FenceDesign) {
  return a.style === b.style && a.finish === b.finish && a.height === b.height && a.gate === b.gate
}

/** "6 ft horizontal cedar" */
export function fencePhrase(design: FenceDesign) {
  return `${design.height} ft ${STYLES[design.style].phrase(finishOf(design).word)}`
}

/** "6 ft horizontal cedar, 4 ft walk gate" */
export function designPhrase(design: FenceDesign) {
  return `${fencePhrase(design)}, ${design.gate === 'walk' ? `${WALK_GATE_FT} ft walk gate` : 'no gate'}`
}

/** Every combination has its own render, so the simplified view never shows the wrong fence. */
export function designImage(design: FenceDesign, size: 'wide' | 'tall' | 'small' = 'wide') {
  return `/fence/designs/${design.finish}-${design.height}${design.gate === 'walk' ? '-gate' : ''}${{ wide: '', tall: '-tall', small: '-s' }[size]}.webp`
}

// ---- Shareable links -------------------------------------------------------------------------

const LINK_VERSION = '1'

export function designQuery(design: FenceDesign) {
  return new URLSearchParams({
    view: 'designer',
    v: LINK_VERSION,
    style: design.style,
    finish: design.finish,
    height: String(design.height),
    gate: design.gate,
  }).toString()
}

type Query = Record<string, string | string[] | undefined>

/**
 * Reads a shared design against this company's own list. Anything it doesn't offer falls back piece by piece,
 * and `adjusted` says so. Returns null when the link carries no design at all.
 */
export function readDesignQuery(query: Query, business: FenceBusiness): { design: FenceDesign; adjusted: boolean } | null {
  const one = (key: string) => (typeof query[key] === 'string' ? (query[key] as string) : undefined)
  if (!['style', 'finish', 'height', 'gate'].some((key) => query[key] !== undefined)) return null
  if (one('v') !== LINK_VERSION) return { design: { ...business.example }, adjusted: true }

  const style = business.styles.find((id) => id === one('style'))
  if (!style) return { design: { ...business.example }, adjusted: true }

  const defaults = styleDefaults(style)
  const finish = STYLES[style].finishes.find((item) => item.id === one('finish'))?.id
  const height = STYLES[style].heights.find((item) => String(item) === one('height'))
  const gate = (['none', 'walk'] as const).find((item) => item === one('gate'))
  return {
    design: { style, finish: finish ?? defaults.finish, height: height ?? defaults.height, gate: gate ?? 'none' },
    adjusted: !finish || !height || !gate,
  }
}
