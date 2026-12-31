import type { RouteReading } from './route'

/**
 * Where every post and panel of a drawn line stands, in meters, before any of it is drawn. In 3D up is y, east is x and
 * north is -z.
 *
 * Each run gets a frame of its own: s runs along the fence and the good side faces +z. When the outside is on the left
 * of A to B, that means the frame starts at B.
 */
const FT = 0.3048

export interface RunFrame {
  id: string
  /** Where s=0 is, and the turn around y. */
  x: number
  z: number
  yaw: number
  length: number
  flipped: boolean
  /** How much the outer face changes per meter off the center line, at each end. Positive reaches further. */
  startMiter: number
  endMiter: number
  bays: { from: number; to: number }[]
  /** Posts that stand inside this run, by s. Corners and ends are in `corners`. */
  posts: { s: number; gateSide?: -1 | 1 }[]
  gate: { from: number; to: number } | null
}

export interface CornerPost {
  x: number
  z: number
  yaw: number
  /** Turn in degrees, positive when the outside is on the outer side of the corner. 0 at a loose end. */
  turn: number
}

export interface RouteLayout {
  runs: RunFrame[]
  corners: CornerPost[]
}

export function layoutRoute(route: RouteReading, post: number, nominal: number): RouteLayout {
  const flipped = route.outside === 'left'
  // Walk the line so the outside is always on the right hand side.
  const ordered = flipped ? [...route.runs].reverse() : route.runs
  const closed = route.runs.length > 2 && route.runs[route.runs.length - 1].to.id === route.runs[0].from.id
  const spot = (p: { eastFt: number; northFt: number }) => ({ x: p.eastFt * FT, z: -p.northFt * FT })

  const runs: RunFrame[] = ordered.map((run) => {
    const [a, b] = flipped ? [run.to, run.from] : [run.from, run.to]
    const start = spot(a)
    const yaw = Math.atan2(b.northFt - a.northFt, b.eastFt - a.eastFt)
    const length = run.lengthFt * FT
    const frame: RunFrame = { id: run.id, ...start, yaw, length, flipped, startMiter: 0, endMiter: 0, bays: [], posts: [], gate: null }
    const solid: [number, number][] = []
    if (route.gate && route.gate.run.id === run.id) {
      const [low, high] = [route.gate.fromFt * FT, route.gate.toFt * FT]
      // The clear opening is what was marked, so the posts stand just outside of it.
      const from = (flipped ? length - high : low) - post / 2
      const to = (flipped ? length - low : high) + post / 2
      frame.gate = { from, to }
      frame.posts.push({ s: from, gateSide: 1 }, { s: to, gateSide: -1 })
      solid.push([0, from], [to, length])
    } else solid.push([0, length])
    for (const [from, to] of solid) {
      const count = Math.max(1, Math.ceil((to - from) / nominal - 1e-6))
      const step = (to - from) / count
      for (let i = 0; i < count; i++) {
        frame.bays.push({ from: from + step * i, to: from + step * (i + 1) })
        if (i) frame.posts.push({ s: from + step * i })
      }
    }
    return frame
  })

  const corners: CornerPost[] = []
  runs.forEach((run, i) => {
    const before = i ? runs[i - 1] : closed ? runs[runs.length - 1] : null
    if (!before) return corners.push({ x: run.x, z: run.z, yaw: run.yaw, turn: 0 })
    const turn = Math.atan2(Math.sin(run.yaw - before.yaw), Math.cos(run.yaw - before.yaw))
    // Turning left while the outside is on the right: the outer face has to reach around the corner.
    const miter = Math.tan(Math.max(-1.2, Math.min(1.2, turn / 2)))
    before.endMiter = miter
    run.startMiter = miter
    const square = Math.abs(Math.abs(turn) - Math.PI / 2) < 0.52
    corners.push({ x: run.x, z: run.z, yaw: square ? run.yaw : before.yaw + turn / 2, turn: (turn * 180) / Math.PI })
  })
  if (!closed && runs.length) {
    const last = runs[runs.length - 1]
    corners.push({ x: last.x + Math.cos(last.yaw) * last.length, z: last.z - Math.sin(last.yaw) * last.length, yaw: last.yaw, turn: 0 })
  }
  return { runs, corners }
}
