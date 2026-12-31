import type { FenceBusiness } from './business'
import { GATES, MAX_GATES, type GateKind } from './catalog'
import { designReducer, exampleState, offeredGates, type DesignAction, type DesignState, type Look } from './design'
import { newGate, type FenceGate, type GateChange } from './gates'
import { emptyYard, type YardForm } from './request'
import { addGate, addPoint, editGate, isExample, movePoint, moveRun, placeGate, readRoute, removeGate, removePoint, removeRun, restoreRun, setClosed, splitRun, unplaceGate, type RoutePoint, type Sketch } from './route'
import { SAMPLE_ROUTE } from './yard'

/**
 * The one draft behind the homepage, the designer, the yard plan and the request. It has a single timeline, so Undo
 * always takes back the last thing the homeowner did, wherever they did it.
 */
export interface Project extends DesignState {
  sketch: Sketch
  /** The homeowner said the line is complete. Editing afterwards is fine. */
  finished: boolean
  /** Counts every change to the line and its gates. It never goes back, not even with Undo. */
  revision: number
  /** What the homeowner said about the line, and about which version of it. A newer one has to be asked about again. */
  decision: { readonly revision: number; readonly include: boolean } | null
  /** What was proposed from the lot, untouched, so it can be brought back. */
  proposal: readonly RoutePoint[] | null
  proposalShape: Pick<Sketch, 'closed' | 'skipped'> | null
  past: Step[]
  future: Step[]
  /** Next number for points and gates. Never reused, so undone ones don't come back as someone else. */
  next: number
  yard: YardForm
}
type Step = Pick<Project, 'design' | 'chosen' | 'heightPicked' | 'sketch' | 'finished'>
type At = { eastFt: number; northFt: number }

export type ProjectAction =
  | { type: 'design'; action: DesignAction }
  | { type: 'look'; look: Look }
  | { type: 'gate-add'; kind: GateKind; widthFt?: number }
  | { type: 'gate-change'; id: string; change: GateChange }
  | { type: 'gate-remove'; id: string }
  | { type: 'gate-place'; id: string; run: string; centerFt: number }
  | { type: 'gate-on-site'; id: string }
  | { type: 'gate-seen'; id: string }
  | { type: 'add'; at: At }
  | { type: 'move'; id: string; to: At }
  | { type: 'move-run'; run: string; by: At }
  | { type: 'split'; run: string; atFt?: number }
  | { type: 'remove'; id: string }
  | { type: 'remove-run'; run: string }
  | { type: 'restore-run'; run: string }
  | { type: 'close'; closed: boolean }
  | { type: 'finish' }
  | { type: 'draw-more' }
  | { type: 'load-sample' }
  /** A line worked out from the lot. `skipped` counts from the first point: 0 is the first stretch. */
  | { type: 'propose'; points: readonly At[]; closed: boolean; skipped: readonly number[] }
  | { type: 'restore-proposal' }
  | { type: 'clear' }
  | { type: 'undo' }
  | { type: 'redo' }
  /** "Include my layout" and "Continue without measurements". `help` also asks for someone to measure. */
  | { type: 'accept' }
  | { type: 'exclude'; help?: boolean }
  | { type: 'yard'; yard: YardForm }
  /** A different property: nothing of the old line may survive, not even in Undo. The style and the gates stay. */
  | { type: 'new-place'; source: Sketch['source']; invented?: boolean }
  | { type: 'reset' }
  /** What this tab still knew after a reload. Checked by `readDraft`. */
  | { type: 'restore'; project: Project }

const HISTORY = 100

/** `look` is a design someone made. `start` is only what a campaign page opens with, so it is still an example. */
export function startProject(business: FenceBusiness, look?: Look | null, start?: Look | null): Project {
  const base: DesignState = look ? { design: { ...look.design }, chosen: true, heightPicked: true } : exampleState(start ? { example: start.design } : business)
  const gates = (look ?? start)?.gates ?? []
  return { ...emptyProject, ...base, sketch: { ...emptyProject.sketch, gates: gates.map((gate, i) => newGate(`g${i + 1}`, gate.kind, gate.widthFt)) }, next: gates.length + 1 }
}
const emptyProject: Omit<Project, keyof DesignState> = {
  sketch: { source: 'sample', points: [], closed: false, skipped: [], gates: [] },
  finished: false, revision: 0, decision: null, proposal: null, proposalShape: null, past: [], future: [], next: 1, yard: emptyYard,
}

const step = ({ design, chosen, heightPicked, sketch, finished }: Project): Step => ({ design, chosen, heightPicked, sketch, finished })

/** Where the line stands. Only a `confirmed` one goes into a request, and only the exact version that was confirmed. */
export type LayoutState = 'absent' | 'suggested' | 'edited' | 'confirmed' | 'excluded'
export function layoutOf({ sketch, proposal, decision, revision }: Pick<Project, 'sketch' | 'proposal' | 'decision' | 'revision'>): LayoutState {
  if (!sketch.points.length) return 'absent'
  if (decision?.revision === revision) return !decision.include ? 'excluded' : readRoute(sketch).ok ? 'confirmed' : 'edited'
  return sketch.points === proposal ? 'suggested' : 'edited'
}

export interface LayoutReview {
  /** Why it can't be included, in plain words. Null when it can. */
  problem: string | null
  grossFt: number
  netFt: number
  /** Drawn on the sample yard. */
  example: boolean
  /** It was included before and has changed since. */
  changed: boolean
}
/**
 * The one question before any request: there is a line, and nobody has said yet whether it belongs in there. Null when
 * there is nothing to ask. The request form shows it first, so no button can get around it.
 */
export function layoutReview(project: Project): LayoutReview | null {
  const state = layoutOf(project)
  if (state !== 'suggested' && state !== 'edited') return null
  const route = readRoute(project.sketch)
  return {
    problem: route.ok ? null : route.issues[0]?.text ?? (project.sketch.points.length === 1 ? 'So far the line has one corner. It needs at least two.' : 'The line has no fence on it yet.'),
    grossFt: route.totalFt, netFt: route.netFt, example: isExample(project.sketch), changed: Boolean(project.decision?.include),
  }
}

const sameLine = (a: Sketch, b: Sketch) => a === b || (a.points === b.points && a.closed === b.closed && a.skipped === b.skipped && a.gates === b.gates)

const revised = (project: Project, sketch: Sketch) => (sameLine(project.sketch, sketch) ? project.revision : project.revision + 1)

function commit(project: Project, patch: Partial<Project>): Project {
  const next = { ...project, ...patch }
  if (next.design === project.design && next.sketch === project.sketch) return next
  return {
    ...next,
    finished: next.finished && next.sketch.points.length > 1,
    past: [...project.past, step(project)].slice(-HISTORY),
    future: [],
    revision: revised(project, next.sketch),
  }
}
const line = (project: Project, sketch: Sketch, patch: Partial<Project> = {}) => (sketch === project.sketch ? project : commit(project, { sketch, ...patch }))
const waiting = (gates: readonly FenceGate[]): FenceGate[] => gates.map(({ check: _check, onSite: _onSite, ...gate }) => ({ ...gate, placement: null }))

export function projectReducer(business: FenceBusiness, start?: Look | null) {
  return function reduce(project: Project, action: ProjectAction): Project {
    const { sketch } = project
    switch (action.type) {
      case 'design': {
        const before: DesignState = project
        const { design, chosen, heightPicked } = designReducer(before, action.action, business)
        if (design === project.design) return { ...project, chosen, heightPicked }
        return commit(project, { design, chosen, heightPicked })
      }
      case 'look': {
        const { design } = action.look
        const gates = action.look.gates.map((gate, i) => newGate(`g${project.next + i}`, gate.kind, gate.widthFt))
        // Someone with gates of their own keeps them. A card is about the look.
        const keep = sketch.gates.length > 0 && project.chosen
        return commit(project, { design: { ...design }, chosen: true, heightPicked: true, sketch: keep ? sketch : { ...sketch, gates }, next: project.next + gates.length })
      }

      case 'gate-add': {
        if (sketch.gates.length >= MAX_GATES || !offeredGates(business, project.design.style).includes(action.kind)) return project
        const width = action.widthFt && GATES[action.kind].widths.includes(action.widthFt) ? action.widthFt : undefined
        return line(project, addGate(sketch, newGate(`g${project.next}`, action.kind, width)), { next: project.next + 1, chosen: true })
      }
      case 'gate-change': return line(project, editGate(sketch, action.id, action.change))
      case 'gate-remove': return line(project, removeGate(sketch, action.id))
      case 'gate-place': return line(project, placeGate(sketch, action.id, action.run, action.centerFt))
      case 'gate-on-site': return line(project, unplaceGate(sketch, action.id, true))
      case 'gate-seen': return { ...project, sketch: { ...sketch, gates: sketch.gates.map((gate) => { if (gate.id !== action.id) return gate; const { check: _, ...rest } = gate; return rest }) } }

      case 'add': return line(project, addPoint(sketch, `p${project.next}`, action.at), { next: project.next + 1 })
      case 'move': return line(project, movePoint(sketch, action.id, action.to))
      case 'move-run': return line(project, moveRun(sketch, action.run, action.by))
      case 'split': return line(project, splitRun(sketch, action.run, `p${project.next}`, action.atFt), { next: project.next + 1 })
      case 'remove': return line(project, removePoint(sketch, action.id))
      case 'remove-run': return line(project, removeRun(sketch, action.run))
      case 'restore-run': return line(project, restoreRun(sketch, action.run))
      case 'close': return line(project, setClosed(sketch, action.closed), { finished: action.closed || project.finished })
      case 'finish': return sketch.points.length > 1 ? { ...project, finished: true } : project
      case 'draw-more': return { ...project, finished: false }
      case 'load-sample': {
        const points = SAMPLE_ROUTE.map(([eastFt, northFt], i) => ({ id: `p${project.next + i}`, eastFt, northFt }))
        return line(project, { source: 'sample', points, closed: false, skipped: [], gates: waiting(sketch.gates) }, { next: project.next + points.length, finished: true })
      }
      case 'propose': {
        const points = action.points.map((at, i) => ({ id: `p${project.next + i}`, eastFt: at.eastFt, northFt: at.northFt }))
        const skipped = action.skipped.map((i) => `${points[i].id}>${points[(i + 1) % points.length].id}`)
        const shape = { closed: action.closed, skipped }
        return line(project, { ...sketch, points, ...shape, gates: waiting(sketch.gates) }, { next: project.next + points.length, finished: true, proposal: points, proposalShape: shape })
      }
      case 'restore-proposal':
        return project.proposal && project.proposalShape ? line(project, { ...sketch, points: project.proposal, ...project.proposalShape, gates: waiting(sketch.gates) }, { finished: true }) : project
      case 'clear': return sketch.points.length ? line(project, { ...sketch, points: [], closed: false, skipped: [], gates: waiting(sketch.gates) }, { finished: false }) : project

      case 'undo': {
        const last = project.past[project.past.length - 1]
        if (!last) return project
        return { ...project, ...last, past: project.past.slice(0, -1), future: [step(project), ...project.future], revision: revised(project, last.sketch) }
      }
      case 'redo': {
        const [next, ...future] = project.future
        if (!next) return project
        return { ...project, ...next, past: [...project.past, step(project)], future, revision: revised(project, next.sketch) }
      }
      // A drawing of the real yard replaces a typed length instead of standing next to it. One of the sample yard says nothing about it.
      case 'accept': return readRoute(sketch).ok ? { ...project, finished: true, decision: { revision: project.revision, include: true }, yard: isExample(sketch) ? project.yard : { ...project.yard, length: '', needsMeasuring: false } } : project
      case 'exclude': return { ...project, decision: { revision: project.revision, include: false }, yard: action.help ? { ...project.yard, length: '', needsMeasuring: true } : project.yard }
      case 'yard': {
        const own = action.yard.needsMeasuring || action.yard.length.trim() !== ''
        return { ...project, yard: action.yard, decision: own && project.decision?.include && !isExample(sketch) ? null : project.decision }
      }
      case 'new-place': return {
        ...project,
        sketch: { source: action.source, ...(action.invented ? { invented: true } : {}), points: [], closed: false, skipped: [], gates: waiting(sketch.gates) },
        finished: false, revision: project.revision + 1, decision: null, proposal: null, proposalShape: null, past: [], future: [],
      }
      case 'reset': return startProject(business, null, start)
      case 'restore': return action.project
    }
  }
}

export const lookOf = (project: Pick<Project, 'design' | 'sketch'>): Look => ({ design: project.design, gates: project.sketch.gates.map(({ kind, widthFt }) => ({ kind, widthFt })) })

/** Where the length in the request would come from right now. There is only ever one. */
export function lengthSource(project: Project): 'unknown' | 'manual' | 'mapped' {
  if (layoutOf(project) === 'confirmed' && !isExample(project.sketch)) return 'mapped'
  return project.yard.length.trim() && !project.yard.needsMeasuring ? 'manual' : 'unknown'
}
