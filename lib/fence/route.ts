import { WALK_GATE_FT } from './catalog'

/**
 * A drawn fence line in feet, east and north of a fixed spot. The plan, the 3D model, the estimate and what the
 * installer gets all read it through `readRoute`, so none of them can disagree. No pixels, no camera, no map.
 */

export interface RoutePoint {
  readonly id: string
  readonly eastFt: number
  readonly northFt: number
}

export interface GateSpot {
  readonly fromId: string
  readonly toId: string
  /** From the run's named start to the middle of the opening. */
  readonly centerFromStartFt: number
}

export interface RouteGate {
  readonly widthFt: typeof WALK_GATE_FT
  readonly placement: GateSpot | null
  /** The homeowner chose to leave the position to the installer. */
  readonly onSite?: boolean
  /** An edit to the line moved the gate with its run, or left no room for it. */
  readonly check?: 'moved' | 'lost'
}

export interface Sketch {
  readonly source: 'sample' | 'live-map'
  readonly points: readonly RoutePoint[]
  readonly closed: boolean
  readonly gate: RouteGate | null
}

/** Demo limits, not building rules. */
export const MIN_RUN_FT = 2
export const MAX_POINTS = 32
/** Room for a post on each side of the opening. */
export const GATE_MARGIN_FT = 1
export const MIN_GATE_RUN_FT = WALK_GATE_FT + GATE_MARGIN_FT * 2
/** Runs closer than this would share the same ground. */
const TOUCH_FT = 0.5

export interface Run {
  /** Stable while its two points exist. */
  id: string
  from: RoutePoint
  to: RoutePoint
  fromName: string
  toName: string
  /** "A–B" */
  name: string
  lengthFt: number
}

export interface Issue {
  kind: 'short' | 'overlap' | 'crossing' | 'touching' | 'flat'
  runs: string[]
  text: string
}

export interface PlacedGate {
  run: Run
  centerFt: number
  /** The opening along the run, from its named start. */
  fromFt: number
  toFt: number
  /** Which edge carries the hinges. The gate opens into the yard. */
  hingeFt: number
}

export interface RouteReading {
  points: { point: RoutePoint; name: string }[]
  runs: Run[]
  totalFt: number
  gate: PlacedGate | null
  /** Without the opening. Equal to the total while no gate has a position. */
  netFt: number
  /** The side away from the yard, looking from A to B. The good side of the fence faces there. */
  outside: 'left' | 'right'
  issues: Issue[]
  /** At least one run and nothing to fix. */
  ok: boolean
}

type XY = { eastFt: number; northFt: number }

export const pointName = (index: number) => (index < 26 ? String.fromCharCode(65 + index) : `A${String.fromCharCode(65 + index - 26)}`)
export const runId = (from: string, to: string) => `${from}>${to}`
export const distanceFt = (a: XY, b: XY) => Math.hypot(b.eastFt - a.eastFt, b.northFt - a.northFt)

/** Rounds for display only. Never feed it back into a sum. */
export function feet(value: number) {
  return `${(Math.round(value * 10) / 10).toLocaleString('en-US')} ft`
}

const cross = (o: XY, a: XY, b: XY) => (a.eastFt - o.eastFt) * (b.northFt - o.northFt) - (a.northFt - o.northFt) * (b.eastFt - o.eastFt)

/** Nearest spot on a run, and how far along it is. */
export function nearestOnRun(from: XY, to: XY, at: XY) {
  const length = distanceFt(from, to)
  if (!length) return { alongFt: 0, awayFt: distanceFt(from, at) }
  const [ux, uy] = [(to.eastFt - from.eastFt) / length, (to.northFt - from.northFt) / length]
  const alongFt = Math.min(length, Math.max(0, (at.eastFt - from.eastFt) * ux + (at.northFt - from.northFt) * uy))
  return { alongFt, awayFt: distanceFt({ eastFt: from.eastFt + ux * alongFt, northFt: from.northFt + uy * alongFt }, at) }
}

export function crosses(a: XY, b: XY, c: XY, d: XY) {
  const side = (o: XY, p: XY, q: XY) => Math.sign(cross(o, p, q))
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}

function gapBetween(a: XY, b: XY, c: XY, d: XY) {
  if (crosses(a, b, c, d)) return 0
  return Math.min(nearestOnRun(a, b, c).awayFt, nearestOnRun(a, b, d).awayFt, nearestOnRun(c, d, a).awayFt, nearestOnRun(c, d, b).awayFt)
}

/** Twice the area would be the plain cross sum. Positive when the points go counterclockwise. */
function signedArea(points: readonly XY[]) {
  return points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length]
    return sum + p.eastFt * q.northFt - q.eastFt * p.northFt
  }, 0) / 2
}

/** Where the middle of a gate may be on a run of this length, or null when it can't fit. */
export function gateRange(lengthFt: number): [number, number] | null {
  const edge = GATE_MARGIN_FT + WALK_GATE_FT / 2
  return lengthFt < MIN_GATE_RUN_FT - 1e-9 ? null : [edge, Math.max(edge, lengthFt - edge)]
}

export function readRoute(sketch: Sketch): RouteReading {
  const points = sketch.points.map((point, i) => ({ point, name: pointName(i) }))
  const runs: Run[] = []
  const count = points.length < 2 ? 0 : sketch.closed && points.length > 2 ? points.length : points.length - 1
  for (let i = 0; i < count; i++) {
    const [a, b] = [points[i], points[(i + 1) % points.length]]
    runs.push({ id: runId(a.point.id, b.point.id), from: a.point, to: b.point, fromName: a.name, toName: b.name, name: `${a.name}–${b.name}`, lengthFt: distanceFt(a.point, b.point) })
  }
  const totalFt = runs.reduce((sum, run) => sum + run.lengthFt, 0)
  const outside = signedArea(sketch.points) > 1e-6 ? 'right' : 'left'

  let gate: PlacedGate | null = null
  const spot = sketch.gate?.placement
  const gated = spot && runs.find((run) => run.from.id === spot.fromId && run.to.id === spot.toId)
  if (spot && gated && gateFits(gated.lengthFt, spot.centerFromStartFt)) {
    const [fromFt, toFt] = [spot.centerFromStartFt - WALK_GATE_FT / 2, spot.centerFromStartFt + WALK_GATE_FT / 2]
    // Seen from outside the hinges are on the left, like in the showroom.
    gate = { run: gated, centerFt: spot.centerFromStartFt, fromFt, toFt, hingeFt: outside === 'right' ? fromFt : toFt }
  }
  const issues = findIssues(sketch, runs)
  return { points, runs, totalFt, gate, netFt: totalFt - (gate ? WALK_GATE_FT : 0), outside, issues, ok: runs.length > 0 && !issues.length }
}

function gateFits(lengthFt: number, centerFt: number) {
  const range = gateRange(lengthFt)
  return range !== null && centerFt >= range[0] - 1e-6 && centerFt <= range[1] + 1e-6
}

function findIssues(sketch: Sketch, runs: Run[]): Issue[] {
  const issues: Issue[] = []
  const short = runs.filter((run) => run.lengthFt < MIN_RUN_FT - 1e-9)
  for (const run of short) issues.push({ kind: 'short', runs: [run.id], text: run.lengthFt < 0.05 ? `${run.fromName} and ${run.toName} are in the same spot. Move one of them.` : `${run.name} is only ${feet(run.lengthFt)} long. Each run needs at least ${MIN_RUN_FT} ft.` })
  for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) {
    const [a, b] = [runs[i], runs[j]]
    if (short.includes(a) || short.includes(b)) continue
    const next = a.to.id === b.from.id
    const wraps = b.to.id === a.from.id
    if (next || wraps) {
      // Neighbors share a corner. They are only in each other's way when one folds back over the other.
      const [corner, p, q] = next ? [a.to, a.from, b.to] : [a.from, a.to, b.from]
      const [u, v] = [distanceFt(corner, p), distanceFt(corner, q)]
      const inline = ((p.eastFt - corner.eastFt) * (q.eastFt - corner.eastFt) + (p.northFt - corner.northFt) * (q.northFt - corner.northFt)) / (u * v)
      if (inline > Math.cos((8 * Math.PI) / 180)) issues.push({ kind: 'overlap', runs: [a.id, b.id], text: `${b.name} runs back over ${a.name}. Move one of the corners.` })
      continue
    }
    if (crosses(a.from, a.to, b.from, b.to)) issues.push({ kind: 'crossing', runs: [a.id, b.id], text: `${b.name} crosses ${a.name}. Move a corner so they don't cross.` })
    else if (gapBetween(a.from, a.to, b.from, b.to) < TOUCH_FT) {
      const ends = !sketch.closed && i === 0 && j === runs.length - 1 && distanceFt(a.from, b.to) < TOUCH_FT
      issues.push({ kind: 'touching', runs: [a.id, b.id], text: ends ? `${b.toName} is on top of ${a.fromName}. Move it away, or remove it and choose Close loop.` : `${b.name} touches ${a.name}. Move a corner to leave some room.` })
    }
  }
  if (sketch.closed && !issues.length && Math.abs(signedArea(sketch.points)) < 4) issues.push({ kind: 'flat', runs: runs.map((run) => run.id), text: 'This loop has no space inside. Move a corner.' })
  return issues
}

// ---- Edits. Each returns a new sketch and leaves the old one alone, so Undo is just the old one. ----

/** Keeps the gate only while its run exists and still has room. It never moves to another run. */
function settleGate(before: Sketch, after: Sketch): Sketch {
  const spot = before.gate?.placement
  if (!before.gate || !spot) return after
  const find = (sketch: Sketch) => readRoute({ ...sketch, gate: null }).runs.find((run) => run.from.id === spot.fromId && run.to.id === spot.toId)
  const [was, is] = [find(before), find(after)]
  if (!is || !gateFits(is.lengthFt, spot.centerFromStartFt)) return { ...after, gate: { widthFt: WALK_GATE_FT, placement: null, check: 'lost' } }
  const moved = was && (was.from !== is.from || was.to !== is.to)
  return moved ? { ...after, gate: { widthFt: WALK_GATE_FT, placement: spot, check: 'moved' } } : after
}

export function addPoint(sketch: Sketch, id: string, at: XY): Sketch {
  if (sketch.closed || sketch.points.length >= MAX_POINTS) return sketch
  return { ...sketch, points: [...sketch.points, { id, eastFt: at.eastFt, northFt: at.northFt }] }
}

export function movePoint(sketch: Sketch, id: string, at: XY): Sketch {
  return settleGate(sketch, { ...sketch, points: sketch.points.map((point) => (point.id === id ? { id, eastFt: at.eastFt, northFt: at.northFt } : point)) })
}

/** Puts a corner in the middle of a run. A gate that isn't in its way stays exactly where it stands. */
export function splitRun(sketch: Sketch, run: string, id: string): Sketch {
  const target = readRoute(sketch).runs.find((item) => item.id === run)
  if (!target || sketch.points.length >= MAX_POINTS) return sketch
  const index = sketch.points.findIndex((point) => point.id === target.from.id)
  const middle: RoutePoint = { id, eastFt: (target.from.eastFt + target.to.eastFt) / 2, northFt: (target.from.northFt + target.to.northFt) / 2 }
  const points = [...sketch.points.slice(0, index + 1), middle, ...sketch.points.slice(index + 1)]
  const next: Sketch = { ...sketch, points }
  const spot = sketch.gate?.placement
  if (!sketch.gate || !spot || runId(spot.fromId, spot.toId) !== run) return next
  const half = target.lengthFt / 2
  const placement: GateSpot = spot.centerFromStartFt < half
    ? { fromId: spot.fromId, toId: id, centerFromStartFt: spot.centerFromStartFt }
    : { fromId: id, toId: spot.toId, centerFromStartFt: spot.centerFromStartFt - half }
  return { ...next, gate: gateFits(half, placement.centerFromStartFt) ? { widthFt: WALK_GATE_FT, placement, check: 'moved' } : { widthFt: WALK_GATE_FT, placement: null, check: 'lost' } }
}

export function removePoint(sketch: Sketch, id: string): Sketch {
  const points = sketch.points.filter((point) => point.id !== id)
  return settleGate(sketch, { ...sketch, points, closed: sketch.closed && points.length > 2 })
}

export function setClosed(sketch: Sketch, closed: boolean): Sketch {
  if (closed && sketch.points.length < 3) return sketch
  return settleGate(sketch, { ...sketch, closed })
}

/** Places the gate on a run, as near to the asked spot as the run allows. Unchanged when the run is too short. */
export function placeGate(sketch: Sketch, run: string, centerFt: number): Sketch {
  const target = readRoute(sketch).runs.find((item) => item.id === run)
  const range = target && gateRange(target.lengthFt)
  if (!target || !range) return sketch
  return { ...sketch, gate: { widthFt: WALK_GATE_FT, placement: { fromId: target.from.id, toId: target.to.id, centerFromStartFt: Math.min(range[1], Math.max(range[0], centerFt)) } } }
}

export function setGate(sketch: Sketch, gate: 'none' | 'wanted' | 'on-site'): Sketch {
  if (gate === 'none') return sketch.gate ? { ...sketch, gate: null } : sketch
  return { ...sketch, gate: { widthFt: WALK_GATE_FT, placement: null, ...(gate === 'on-site' ? { onSite: true } : {}) } }
}

/** Lines a point up with its neighbors when it is nearly straight above or beside one. Only used when switched on. */
export function straighten(neighbors: readonly XY[], at: XY, withinFt: number): XY {
  let { eastFt, northFt } = at
  let [bestEast, bestNorth] = [withinFt, withinFt]
  for (const point of neighbors) {
    const [de, dn] = [Math.abs(point.eastFt - at.eastFt), Math.abs(point.northFt - at.northFt)]
    if (de < bestEast) [bestEast, eastFt] = [de, point.eastFt]
    if (dn < bestNorth) [bestNorth, northFt] = [dn, point.northFt]
  }
  return { eastFt, northFt }
}

/** A spot along a run, for labels and the gate mark. */
export function alongRun(run: Run, atFt: number): XY {
  const t = run.lengthFt ? atFt / run.lengthFt : 0
  return { eastFt: run.from.eastFt + (run.to.eastFt - run.from.eastFt) * t, northFt: run.from.northFt + (run.to.northFt - run.from.northFt) * t }
}

/** Points around the edge of the ground the open gate sweeps over, always inside the yard. */
export function gateSwing(gate: PlacedGate, outside: 'left' | 'right', openDegrees = 85, steps = 10): XY[] {
  const hinge = alongRun(gate.run, gate.hingeFt)
  const latch = alongRun(gate.run, gate.hingeFt === gate.fromFt ? gate.toFt : gate.fromFt)
  const [x, y] = [latch.eastFt - hinge.eastFt, latch.northFt - hinge.northFt]
  // Turn from the closed position towards the inside.
  const turn = (outside === 'right' ? 1 : -1) * (gate.hingeFt === gate.fromFt ? 1 : -1)
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (turn * openDegrees * (i / steps) * Math.PI) / 180
    return { eastFt: hinge.eastFt + x * Math.cos(a) - y * Math.sin(a), northFt: hinge.northFt + x * Math.sin(a) + y * Math.cos(a) }
  })
}

export interface Block { west: number; east: number; south: number; north: number }

export function crossesBlock(a: XY, b: XY, block: Block) {
  const inside = (p: XY) => p.eastFt > block.west && p.eastFt < block.east && p.northFt > block.south && p.northFt < block.north
  if (inside(a) || inside(b)) return true
  const corners: XY[] = [[block.west, block.south], [block.east, block.south], [block.east, block.north], [block.west, block.north]].map(([eastFt, northFt]) => ({ eastFt, northFt }))
  if (corners.some((corner, i) => crosses(a, b, corner, corners[(i + 1) % 4]))) return true
  // Straight through two opposite sides, or along a diagonal: some spot of the run is inside.
  return Array.from({ length: 19 }, (_, i) => (i + 1) / 20).some((t) => inside({ eastFt: a.eastFt + (b.eastFt - a.eastFt) * t, northFt: a.northFt + (b.northFt - a.northFt) * t }))
}

/** False when another run or the house stands in the way of the open gate. */
export function gateCanSwing(reading: RouteReading, house: Block | null) {
  const { gate } = reading
  if (!gate) return false
  const hinge = alongRun(gate.run, gate.hingeFt)
  return gateSwing(gate, reading.outside).every((tip) => {
    if (house && crossesBlock(hinge, tip, house)) return false
    return reading.runs.every((run) => run === gate.run || gapBetween(hinge, tip, run.from, run.to) > 0.35)
  })
}
