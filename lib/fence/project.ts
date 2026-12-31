import type { FenceBusiness } from './business'
import { designReducer, exampleState, type DesignAction, type DesignState } from './design'
import { emptyYard, type YardForm } from './request'
import { addPoint, movePoint, placeGate, readRoute, removePoint, setClosed, setGate, splitRun, type Sketch } from './route'
import { SAMPLE_ROUTE } from './yard'

/**
 * One state for the design, the drawn line and the yard questions. The gate lives in the design and in the sketch,
 * and every action leaves both saying the same thing.
 */
export interface Plan {
  sketch: Sketch
  /** The homeowner said the line is complete. Editing afterwards is fine. */
  finished: boolean
  /** Only an accepted plan is a length in the request. Any edit takes that back. */
  status: 'draft' | 'review' | 'accepted'
  past: Step[]
  future: Step[]
  /** Next point number. Never reused, so undone points don't come back as someone else. */
  next: number
}
type Step = Pick<Plan, 'sketch' | 'finished'>

export interface Project {
  design: DesignState
  plan: Plan
  yard: YardForm
}

export type PlanAction =
  | { type: 'add'; at: { eastFt: number; northFt: number } }
  | { type: 'move'; id: string; to: { eastFt: number; northFt: number } }
  | { type: 'split'; run: string }
  | { type: 'remove'; id: string }
  | { type: 'close'; closed: boolean }
  | { type: 'finish' }
  | { type: 'draw-more' }
  | { type: 'load-sample' }
  | { type: 'clear' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'place-gate'; run: string; centerFt: number }
  | { type: 'gate'; gate: 'none' | 'wanted' | 'on-site' }
  | { type: 'gate-seen' }
  | { type: 'accept' }
  | { type: 'detach' }
  /** A different property: nothing of the old line may survive, not even in Undo. */
  | { type: 'new-place'; source: Sketch['source'] }

export type ProjectAction =
  | { type: 'design'; action: DesignAction }
  | { type: 'plan'; action: PlanAction }
  | { type: 'yard'; yard: YardForm }
  | { type: 'reset'; design: DesignState }

const HISTORY = 100

const emptySketch = (source: Sketch['source'], gate: Sketch['gate'] = null): Sketch => ({ source, points: [], closed: false, gate })

export function emptyPlan(source: Sketch['source'] = 'sample', gate: Sketch['gate'] = null): Plan {
  return { sketch: emptySketch(source, gate), finished: false, status: 'draft', past: [], future: [], next: 1 }
}

const wanted = (design: DesignState): Sketch['gate'] => (design.design.gate === 'walk' ? { widthFt: 4, placement: null } : null)

export function startProject(business: FenceBusiness, design: DesignState = exampleState(business)): Project {
  return { design, plan: emptyPlan('sample', wanted(design)), yard: emptyYard }
}

function commit(plan: Plan, sketch: Sketch, extra: Partial<Plan> = {}): Plan {
  if (sketch === plan.sketch) return plan
  return {
    ...plan,
    finished: plan.finished && sketch.points.length > 1,
    past: [...plan.past, { sketch: plan.sketch, finished: plan.finished }].slice(-HISTORY),
    future: [],
    status: plan.status === 'draft' ? 'draft' : 'review',
    sketch,
    ...extra,
  }
}

export function planReducer(plan: Plan, action: PlanAction): Plan {
  const { sketch } = plan
  switch (action.type) {
    case 'add':
      return commit(plan, addPoint(sketch, `p${plan.next}`, action.at), { next: plan.next + 1 })
    case 'move':
      return commit(plan, movePoint(sketch, action.id, action.to))
    case 'split':
      return commit(plan, splitRun(sketch, action.run, `p${plan.next}`), { next: plan.next + 1 })
    case 'remove':
      return commit(plan, removePoint(sketch, action.id))
    case 'close':
      return commit(plan, setClosed(sketch, action.closed), { finished: action.closed || plan.finished })
    case 'finish':
      return sketch.points.length > 1 ? { ...plan, finished: true } : plan
    case 'draw-more':
      return { ...plan, finished: false }
    case 'load-sample': {
      const points = SAMPLE_ROUTE.map(([eastFt, northFt], i) => ({ id: `p${plan.next + i}`, eastFt, northFt }))
      const gate = sketch.gate && { widthFt: sketch.gate.widthFt, placement: null }
      return commit(plan, { source: 'sample', points, closed: false, gate }, { next: plan.next + points.length, finished: true })
    }
    case 'clear': {
      const gate = sketch.gate && { widthFt: sketch.gate.widthFt, placement: null }
      return sketch.points.length ? commit(plan, { ...sketch, points: [], closed: false, gate }, { finished: false }) : plan
    }
    case 'undo': {
      const last = plan.past[plan.past.length - 1]
      if (!last) return plan
      return { ...plan, ...last, past: plan.past.slice(0, -1), future: [{ sketch, finished: plan.finished }, ...plan.future], status: plan.status === 'draft' ? 'draft' : 'review' }
    }
    case 'redo': {
      const [next, ...future] = plan.future
      if (!next) return plan
      return { ...plan, ...next, past: [...plan.past, { sketch, finished: plan.finished }], future, status: plan.status === 'draft' ? 'draft' : 'review' }
    }
    case 'place-gate':
      return commit(plan, placeGate(sketch, action.run, action.centerFt))
    case 'gate':
      return commit(plan, setGate(sketch, action.gate))
    case 'gate-seen': {
      if (!sketch.gate?.check) return plan
      const { check: _, ...gate } = sketch.gate
      return { ...plan, sketch: { ...sketch, gate } }
    }
    case 'accept':
      return readRoute(sketch).ok ? { ...plan, finished: true, status: 'accepted' } : plan
    case 'detach':
      return plan.status === 'accepted' ? { ...plan, status: 'review' } : plan
    case 'new-place':
      return { ...emptyPlan(action.source, sketch.gate && { widthFt: sketch.gate.widthFt, placement: null }), next: plan.next }
  }
}

export function projectReducer(project: Project, action: ProjectAction): Project {
  switch (action.type) {
    case 'design': {
      const design = designReducer(project.design, action.action)
      const has = project.plan.sketch.gate !== null
      const wants = design.design.gate === 'walk'
      if (has === wants) return { ...project, design }
      const sketch = setGate(project.plan.sketch, wants ? 'wanted' : 'none')
      // Before there is a line there is nothing to undo.
      const plan = project.plan.sketch.points.length ? commit(project.plan, sketch) : { ...project.plan, sketch }
      return { ...project, design, plan }
    }
    case 'plan': {
      const plan = planReducer(project.plan, action.action)
      if (plan === project.plan) return project
      const gate = plan.sketch.gate ? 'walk' : 'none'
      const design = gate === project.design.design.gate ? project.design : { ...project.design, chosen: true, design: { ...project.design.design, gate } as DesignState['design'] }
      // The drawing replaces a typed length instead of standing next to it.
      const yard = action.action.type === 'accept' && plan.status === 'accepted' ? { ...project.yard, length: '', needsMeasuring: false } : project.yard
      return { design, plan, yard }
    }
    case 'yard': {
      const own = action.yard.needsMeasuring || action.yard.length.trim() !== ''
      return { ...project, yard: action.yard, plan: own ? planReducer(project.plan, { type: 'detach' }) : project.plan }
    }
    case 'reset':
      return { design: action.design, plan: emptyPlan('sample', wanted(action.design)), yard: emptyYard }
  }
}

/** Where the length in the request would come from right now. There is only ever one. */
export function lengthSource(project: Project): 'unknown' | 'manual' | 'sample' | 'mapped' {
  if (project.plan.status === 'accepted') return project.plan.sketch.source === 'sample' ? 'sample' : 'mapped'
  return project.yard.length.trim() && !project.yard.needsMeasuring ? 'manual' : 'unknown'
}
