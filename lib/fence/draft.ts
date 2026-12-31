import { lookProblem, type FenceBusiness } from './business'
import { startProject, type Project } from './project'
import { readRoute } from './route'

/**
 * Keeps a design over a reload, in this browser tab only. A line over a real property is never written down, and
 * neither is anything typed into the form. The gates stay as wishes then.
 */
const keyOf = (slug: string, earlier = false) => `fence-draft:v1:${slug}${earlier ? ':earlier' : ''}`
/** `page` says where the design was started: a campaign, a shared link, or nothing for the plain page. */
type Saved = { page?: string } & Pick<Project, 'design' | 'chosen' | 'heightPicked' | 'sketch' | 'finished' | 'revision' | 'decision' | 'next'>

export interface Draft { project: Project; page: string }
interface Where { page?: string; earlier?: boolean; storage?: () => Storage }
const tab = () => window.sessionStorage

export function saveDraft(slug: string, project: Project, { page = '', earlier, storage = tab }: Where = {}) {
  const { design, chosen, heightPicked, sketch, finished, revision, decision, next } = project
  const real = sketch.source !== 'sample'
  const key = keyOf(slug, earlier)
  const saved: Saved = {
    page, design, chosen, heightPicked, next,
    sketch: real ? { source: 'sample', points: [], closed: false, skipped: [], gates: sketch.gates.map((gate) => ({ ...gate, placement: null })) } : sketch,
    finished: !real && finished,
    revision,
    decision: real ? null : decision,
  }
  try {
    if (!chosen && !sketch.points.length && !sketch.gates.length) storage().removeItem(key)
    else storage().setItem(key, JSON.stringify(saved))
  } catch { /* Storage is blocked or full. The design then lives as long as the page. */ }
}

/** Takes the earlier design out of storage once the homeowner has said what to do with it. */
export function dropEarlier(slug: string, storage = tab) {
  try { storage().removeItem(keyOf(slug, true)) } catch { /* Nothing was kept. */ }
}

/**
 * Which design a page opens with. A shared link says exactly what to show, and a campaign page shows its own fence.
 * But neither takes away a design that is under way: that one comes back as `earlier`, for the homeowner to decide.
 * In this order: shared link, campaign, the design under way, the company's example.
 */
export function openingDraft(kept: Draft | null, page: string): { restore: Project | null; earlier: Project | null } {
  if (!kept) return { restore: null, earlier: null }
  return !page || kept.page === page ? { restore: kept.project, earlier: null } : { restore: null, earlier: kept.project }
}

export function readDraft(business: FenceBusiness, { earlier, storage = tab }: Where = {}): Draft | null {
  try {
    const saved = JSON.parse(storage().getItem(keyOf(business.slug, earlier)) ?? 'null') as Saved | null
    if (!saved?.design || !Array.isArray(saved.sketch?.points) || !Array.isArray(saved.sketch.gates) || !Array.isArray(saved.sketch.skipped)) return null
    // The company may have changed what it offers since.
    if (lookProblem(business, { design: saved.design, gates: saved.sketch.gates })) return null
    const numbers = saved.sketch.points.every((point) => typeof point.id === 'string' && Number.isFinite(point.eastFt) && Number.isFinite(point.northFt))
    if (!numbers || saved.sketch.source !== 'sample' || !Number.isInteger(saved.next)) return null
    const route = readRoute(saved.sketch)
    const project: Project = {
      ...startProject(business),
      design: saved.design, chosen: Boolean(saved.chosen), heightPicked: Boolean(saved.heightPicked), sketch: saved.sketch, next: saved.next,
      finished: Boolean(saved.finished) && route.runs.length > 0,
      // Drafts from before this was kept simply get asked about.
      revision: Number.isInteger(saved.revision) ? saved.revision : 0,
      decision: saved.decision && Number.isInteger(saved.decision.revision) && typeof saved.decision.include === 'boolean' ? { revision: saved.decision.revision, include: saved.decision.include } : null,
    }
    return { project, page: typeof saved.page === 'string' ? saved.page.slice(0, 400) : '' }
  } catch {
    return null
  }
}
