import type { FenceBusiness } from '../business'
import { gateSpot, SHAPES, shapePoints, type ShapeId } from '../placement'
import { projectReducer, startProject, type Project, type ProjectAction } from '../project'
import { freeSpot, readRoute } from '../route'

/** The usual draft, plus one action for a ready-made layout. Lengths, gates and Undo stay the ones of the normal designer. */
export type DraftAction = ProjectAction | { type: 'layout'; shape: ShapeId; wideFt: number; deepFt: number }

export function draftReducer(business: FenceBusiness) {
  const base = projectReducer(business)
  /** Puts every gate without a spot on the first free one. */
  const settle = (project: Project) => project.sketch.gates.reduce((now, gate) => {
    const spot = !gate.placement && !gate.onSite && freeSpot(now.sketch, gate.id)
    return spot ? base(now, { type: 'gate-place', id: gate.id, ...spot }) : now
  }, project)
  return function reduce(project: Project, action: DraftAction): Project {
    // One tap is one step for Undo, however much follows from it.
    const once = (next: Project, first: Project) => (first === project ? project : { ...next, past: first.past, future: [] })
    if (action.type === 'gate-add') { const first = base(project, action); return once(settle(first), first) }
    if (action.type !== 'layout') return base(project, action)
    const before = readRoute(project.sketch)
    const first = base(project, { type: 'propose', points: shapePoints(action.shape, action.wideFt, action.deepFt), closed: SHAPES[action.shape].closed, skipped: [] })
    const { runs } = readRoute(first.sketch)
    // Gates keep their side and their share of it.
    const kept = before.gates.reduce((now, { gate, run, centerFt }) => {
      const target = runs[Math.min(before.runs.findIndex((item) => item.id === run.id), runs.length - 1)]
      const spot = target && gateSpot(target.lengthFt, gate.widthFt, centerFt / run.lengthFt)
      return target && spot !== null ? base(now, { type: 'gate-place', id: gate.id, run: target.id, centerFt: spot }) : now
    }, first)
    return once(settle(readRoute(kept.sketch).ok ? kept : first), first)
  }
}

/** A backyard with one gate, so there is something to look at from the first moment. */
export function startDraft(business: FenceBusiness): Project {
  const reduce = draftReducer(business)
  const drawn = reduce(reduce(startProject(business), { type: 'layout', shape: 'backyard', wideFt: 70, deepFt: 45 }), { type: 'gate-add', kind: 'walk', widthFt: 4 })
  return { ...drawn, chosen: false, past: [], future: [] }
}