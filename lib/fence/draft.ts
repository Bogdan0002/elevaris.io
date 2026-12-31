import { lookProblem, type FenceBusiness } from './business'
import { startProject, type Project } from './project'
import { readRoute } from './route'

/**
 * Keeps a design over a reload, in this browser tab only. A line over a real property is never written down, and
 * neither is anything typed into the form. The gates stay as wishes then.
 */
const keyOf = (slug: string) => `fence-draft:v1:${slug}`
type Saved = Pick<Project, 'design' | 'chosen' | 'heightPicked' | 'sketch' | 'finished' | 'status' | 'next'>

export function saveDraft(slug: string, project: Project, storage: () => Storage = () => window.sessionStorage) {
  const { design, chosen, heightPicked, sketch, finished, status, next } = project
  const real = sketch.source !== 'sample'
  const saved: Saved = {
    design, chosen, heightPicked, next,
    sketch: real ? { source: 'sample', points: [], closed: false, skipped: [], gates: sketch.gates.map((gate) => ({ ...gate, placement: null })) } : sketch,
    finished: !real && finished,
    status: real ? 'draft' : status,
  }
  try {
    if (!chosen && !sketch.points.length && !sketch.gates.length) storage().removeItem(keyOf(slug))
    else storage().setItem(keyOf(slug), JSON.stringify(saved))
  } catch { /* Storage is blocked or full. The design then lives as long as the page. */ }
}

export function readDraft(business: FenceBusiness, storage: () => Storage = () => window.sessionStorage): Project | null {
  try {
    const saved = JSON.parse(storage().getItem(keyOf(business.slug)) ?? 'null') as Saved | null
    if (!saved?.design || !Array.isArray(saved.sketch?.points) || !Array.isArray(saved.sketch.gates) || !Array.isArray(saved.sketch.skipped)) return null
    // The company may have changed what it offers since.
    if (lookProblem(business, { design: saved.design, gates: saved.sketch.gates })) return null
    const numbers = saved.sketch.points.every((point) => typeof point.id === 'string' && Number.isFinite(point.eastFt) && Number.isFinite(point.northFt))
    if (!numbers || saved.sketch.source !== 'sample' || !Number.isInteger(saved.next)) return null
    const route = readRoute(saved.sketch)
    return {
      ...startProject(business),
      design: saved.design, chosen: Boolean(saved.chosen), heightPicked: Boolean(saved.heightPicked), sketch: saved.sketch, next: saved.next,
      finished: Boolean(saved.finished) && route.runs.length > 0,
      status: saved.status === 'accepted' && route.ok ? 'accepted' : saved.status === 'review' ? 'review' : 'draft',
    }
  } catch {
    return null
  }
}
