import type { PlacedGate, RouteReading } from './route'

/**
 * Where every post and panel of a drawn line stands, in meters, before any of it is drawn. In 3D up is y, east is x and
 * north is -z.
 *
 * Each run gets a frame of its own: s runs along the fence and the good side faces +z. When the outside is on the left
 * of A to B, that means the frame starts at B.
 */
const FT = 0.3048

/** Height of the ground in meters at a spot, on the same axes as the scene. */
export type Ground = (x: number, z: number) => number

export interface GateOpening {
  gate: PlacedGate['gate']
  /** Post centers beside the clear opening. */
  from: number
  to: number
  /** Which way it slides in this frame, for a slider. */
  slide: -1 | 1
  hinge: 'from' | 'to'
}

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
  /** Index of the corner post at each end. */
  startCorner: number
  endCorner: number
  bays: { from: number; to: number }[]
  /** Posts that stand inside this run, by s. Corners and ends are in `corners`. */
  posts: { s: number; gateSide?: -1 | 1 }[]
  gates: GateOpening[]
}

export interface CornerPost {
  x: number
  z: number
  yaw: number
  /** Turn in degrees, positive when the outside is on the outer side of the corner. 0 at a loose end. */
  turn: number
  loose: boolean
}

export interface RouteLayout {
  runs: RunFrame[]
  corners: CornerPost[]
}

export function layoutRoute(route: RouteReading, post: number, nominal: number): RouteLayout {
  const flipped = route.outside === 'left'
  // Walk the line so the outside is always on the right hand side.
  const ordered = flipped ? [...route.runs].reverse() : route.runs
  const spot = (p: { eastFt: number; northFt: number }) => ({ x: p.eastFt * FT, z: -p.northFt * FT })
  const startOf = (i: number) => (flipped ? ordered[i].to.id : ordered[i].from.id)
  const endOf = (i: number) => (flipped ? ordered[i].from.id : ordered[i].to.id)

  const runs: RunFrame[] = ordered.map((run) => {
    const [a, b] = flipped ? [run.to, run.from] : [run.from, run.to]
    const start = spot(a)
    const yaw = Math.atan2(b.northFt - a.northFt, b.eastFt - a.eastFt)
    const length = run.lengthFt * FT
    const frame: RunFrame = { id: run.id, ...start, yaw, length, flipped, startMiter: 0, endMiter: 0, startCorner: 0, endCorner: 0, bays: [], posts: [], gates: [] }
    const openings = route.gates.filter((item) => item.run.id === run.id).map((item): GateOpening => {
      const [low, high] = [item.fromFt * FT, item.toFt * FT]
      // The clear opening is what was marked, so the posts stand just outside of it. Left is the low end in this frame.
      const from = (flipped ? length - high : low) - post / 2
      const to = (flipped ? length - low : high) + post / 2
      return { gate: item.gate, from, to, slide: item.gate.slides === 'left' ? -1 : 1, hinge: item.gate.hinge === 'left' ? 'from' : 'to' }
    }).sort((a2, b2) => a2.from - b2.from)
    frame.gates = openings
    const solid: [number, number][] = []
    let at = 0
    for (const opening of openings) {
      solid.push([at, opening.from])
      frame.posts.push({ s: opening.from, gateSide: 1 }, { s: opening.to, gateSide: -1 })
      at = opening.to
    }
    solid.push([at, length])
    for (const [from, to] of solid) {
      if (to - from < 1e-3) continue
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
  const endpoint = (run: RunFrame) => ({ x: run.x + Math.cos(run.yaw) * run.length, z: run.z - Math.sin(run.yaw) * run.length })
  const count = runs.length
  runs.forEach((run, i) => {
    const previous = count > 1 ? (i + count - 1) % count : -1
    const joined = previous >= 0 && endOf(previous) === startOf(i)
    if (!joined) {
      corners.push({ x: run.x, z: run.z, yaw: run.yaw, turn: 0, loose: true })
    } else {
      const before = runs[previous]
      const turn = Math.atan2(Math.sin(run.yaw - before.yaw), Math.cos(run.yaw - before.yaw))
      // Turning left while the outside is on the right: the outer face has to reach around the corner.
      const miter = Math.tan(Math.max(-1.2, Math.min(1.2, turn / 2)))
      before.endMiter = miter
      run.startMiter = miter
      before.endCorner = corners.length
      const square = Math.abs(Math.abs(turn) - Math.PI / 2) < 0.52
      corners.push({ x: run.x, z: run.z, yaw: square ? run.yaw : before.yaw + turn / 2, turn: (turn * 180) / Math.PI, loose: false })
    }
    run.startCorner = corners.length - 1
    const following = count > 1 ? (i + 1) % count : -1
    if (following < 0 || endOf(i) !== startOf(following)) {
      run.endCorner = corners.length
      corners.push({ ...endpoint(run), yaw: run.yaw, turn: 0, loose: true })
    }
  })
  return { runs, corners }
}
