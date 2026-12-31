import { changeGate, type FenceGate, type GateChange, type GateSpot } from './gates'

/**
 * A drawn fence line in feet, east and north of a fixed spot. The plan, the 3D model, the estimate and what the
 * installer gets all read it through `readRoute`, so none of them can disagree. No pixels, no camera, no map.
 */

export interface RoutePoint {
  readonly id: string
  readonly eastFt: number
  readonly northFt: number
}

export interface Sketch {
  readonly source: 'sample' | 'live-map'
  /** The address and its lot are made up for a demo. */
  readonly invented?: boolean
  readonly points: readonly RoutePoint[]
  readonly closed: boolean
  /** Stretches between two points that get no fence, by run id. This is how a line can have separate parts. */
  readonly skipped: readonly string[]
  readonly gates: readonly FenceGate[]
}

/** Drawn on a yard that doesn't belong to anyone. Its lengths are never the homeowner's. */
export const isExample = (sketch: Pick<Sketch, 'source' | 'invented'>) => sketch.source === 'sample' || Boolean(sketch.invented)

/** Demo limits, not building rules. */
export const MIN_RUN_FT = 2
export const MAX_POINTS = 32
/** Room for a post on each side of an opening. */
export const GATE_MARGIN_FT = 1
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
  kind: 'short' | 'overlap' | 'crossing' | 'touching' | 'flat' | 'gates'
  runs: string[]
  text: string
}

export interface PlacedGate {
  gate: FenceGate
  run: Run
  centerFt: number
  /** The opening along the run, from its named start. */
  fromFt: number
  toFt: number
  /** Edges that carry hinges. One for a walk gate, two for a double, none for a slider. */
  hingesFt: number[]
}

export interface RouteReading {
  points: { point: RoutePoint; name: string }[]
  runs: Run[]
  /** Stretches left open on purpose. */
  open: Run[]
  totalFt: number
  gates: PlacedGate[]
  /** Asked for, but without a spot on the line. They take nothing off the length. */
  unplaced: FenceGate[]
  /** Without the openings. Equal to the total while no gate has a position. */
  netFt: number
  /** The side away from the yard, looking from A to B. The good side of the fence faces there. */
  outside: 'left' | 'right'
  issues: Issue[]
  /** At least one run and nothing to fix. */
  ok: boolean
}

export type XY = { eastFt: number; northFt: number }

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

export function gapBetween(a: XY, b: XY, c: XY, d: XY) {
  if (crosses(a, b, c, d)) return 0
  return Math.min(nearestOnRun(a, b, c).awayFt, nearestOnRun(a, b, d).awayFt, nearestOnRun(c, d, a).awayFt, nearestOnRun(c, d, b).awayFt)
}

/** Positive when the points go counterclockwise. */
export function signedArea(points: readonly XY[]) {
  return points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length]
    return sum + p.eastFt * q.northFt - q.eastFt * p.northFt
  }, 0) / 2
}

/** Where the middle of a gate may be on a run of this length, or null when it can't fit. */
export function gateRange(lengthFt: number, widthFt: number): [number, number] | null {
  const edge = GATE_MARGIN_FT + widthFt / 2
  return lengthFt < edge * 2 - 1e-9 ? null : [edge, Math.max(edge, lengthFt - edge)]
}

function gateFits(lengthFt: number, widthFt: number, centerFt: number) {
  const range = gateRange(lengthFt, widthFt)
  return range !== null && centerFt >= range[0] - 1e-6 && centerFt <= range[1] + 1e-6
}

function stretches(sketch: Pick<Sketch, 'points' | 'closed'>): Run[] {
  const { points } = sketch
  const count = points.length < 2 ? 0 : sketch.closed && points.length > 2 ? points.length : points.length - 1
  return Array.from({ length: count }, (_, i) => {
    const [from, to] = [points[i], points[(i + 1) % points.length]]
    const [fromName, toName] = [pointName(i), pointName((i + 1) % points.length)]
    return { id: runId(from.id, to.id), from, to, fromName, toName, name: `${fromName}–${toName}`, lengthFt: distanceFt(from, to) }
  })
}

export function readRoute(sketch: Sketch): RouteReading {
  const points = sketch.points.map((point, i) => ({ point, name: pointName(i) }))
  const all = stretches(sketch)
  const runs = all.filter((run) => !sketch.skipped.includes(run.id))
  const open = all.filter((run) => sketch.skipped.includes(run.id))
  const totalFt = runs.reduce((sum, run) => sum + run.lengthFt, 0)
  const outside = signedArea(sketch.points) > 1e-6 ? 'right' : 'left'

  const gates: PlacedGate[] = []
  const unplaced: FenceGate[] = []
  for (const gate of sketch.gates) {
    const spot = gate.placement
    const run = spot && runs.find((item) => item.from.id === spot.fromId && item.to.id === spot.toId)
    if (!spot || !run || !gateFits(run.lengthFt, gate.widthFt, spot.centerFromStartFt)) { unplaced.push(gate); continue }
    const [fromFt, toFt] = [spot.centerFromStartFt - gate.widthFt / 2, spot.centerFromStartFt + gate.widthFt / 2]
    const left = outside === 'right' ? fromFt : toFt
    const right = outside === 'right' ? toFt : fromFt
    gates.push({ gate, run, centerFt: spot.centerFromStartFt, fromFt, toFt, hingesFt: gate.kind === 'slide' ? [] : gate.kind === 'double' ? [fromFt, toFt] : [gate.hinge === 'left' ? left : right] })
  }
  const issues = findIssues(sketch, runs, gates)
  const netFt = totalFt - gates.reduce((sum, { gate }) => sum + gate.widthFt, 0)
  return { points, runs, open, totalFt, gates, unplaced, netFt, outside, issues, ok: runs.length > 0 && !issues.length }
}

/** The line as plain stretches with the openings left out, for a view that can only show a simple wall. */
export function wallsOf(route: RouteReading): { from: XY; to: XY }[] {
  return route.runs.flatMap((run) => {
    const doors = route.gates.filter((item) => item.run.id === run.id).sort((a, b) => a.fromFt - b.fromFt)
    const edges = [0, ...doors.flatMap((item) => [item.fromFt, item.toFt]), run.lengthFt]
    return edges.flatMap((start, i) => (i % 2 === 0 && edges[i + 1] - start > 0.01 ? [{ from: alongRun(run, start), to: alongRun(run, edges[i + 1]) }] : []))
  })
}

function findIssues(sketch: Sketch, runs: Run[], gates: PlacedGate[]): Issue[] {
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
  for (let i = 0; i < gates.length; i++) for (let j = i + 1; j < gates.length; j++) {
    const [a, b] = [gates[i], gates[j]]
    if (a.run.id === b.run.id && Math.abs(a.centerFt - b.centerFt) < (a.gate.widthFt + b.gate.widthFt) / 2 + GATE_MARGIN_FT - 1e-6) issues.push({ kind: 'gates', runs: [a.run.id], text: `Two gates on ${a.run.name} are too close together. Slide one of them along the fence.` })
  }
  return issues
}

// ---- Edits. Each returns a new sketch and leaves the old one alone, so Undo is just the old one. ----

/** Keeps each gate only while its run exists and still has room. A gate never moves to another run by itself. */
function settle(before: Sketch, after: Sketch): Sketch {
  const known = new Set(stretches(after).map((run) => run.id))
  const skipped = after.skipped.filter((id) => known.has(id))
  const runs = stretches(after).filter((run) => !skipped.includes(run.id))
  const old = stretches(before)
  const gates = after.gates.map((gate): FenceGate => {
    const spot = gate.placement
    if (!spot) return gate
    const same = (run: Run) => run.from.id === spot.fromId && run.to.id === spot.toId
    const [was, is] = [old.find(same), runs.find(same)]
    if (!is || !gateFits(is.lengthFt, gate.widthFt, spot.centerFromStartFt)) return { ...gate, placement: null, check: 'lost' }
    return was && (was.from !== is.from || was.to !== is.to) ? { ...gate, check: 'moved' } : gate
  })
  return { ...after, skipped, gates }
}

export function addPoint(sketch: Sketch, id: string, at: XY): Sketch {
  if (sketch.closed || sketch.points.length >= MAX_POINTS) return sketch
  return { ...sketch, points: [...sketch.points, { id, eastFt: at.eastFt, northFt: at.northFt }] }
}

export function movePoint(sketch: Sketch, id: string, at: XY): Sketch {
  return settle(sketch, { ...sketch, points: sketch.points.map((point) => (point.id === id ? { id, eastFt: at.eastFt, northFt: at.northFt } : point)) })
}

/** Moves a whole run sideways. Its two corners go along, the neighbors stretch. */
export function moveRun(sketch: Sketch, run: string, by: XY): Sketch {
  const target = stretches(sketch).find((item) => item.id === run)
  if (!target || (!by.eastFt && !by.northFt)) return sketch
  return settle(sketch, { ...sketch, points: sketch.points.map((point) => (point === target.from || point === target.to ? { id: point.id, eastFt: point.eastFt + by.eastFt, northFt: point.northFt + by.northFt } : point)) })
}

/** Puts a corner on a run, in the middle unless asked otherwise. A gate that isn't in its way stays exactly where it stands. */
export function splitRun(sketch: Sketch, run: string, id: string, atFt?: number): Sketch {
  const target = stretches(sketch).find((item) => item.id === run)
  if (!target || sketch.points.length >= MAX_POINTS) return sketch
  const cut = atFt ?? target.lengthFt / 2
  const index = sketch.points.findIndex((point) => point.id === target.from.id)
  const corner: RoutePoint = { id, ...alongRun(target, cut) }
  const points = [...sketch.points.slice(0, index + 1), corner, ...sketch.points.slice(index + 1)]
  const gates = sketch.gates.map((gate): FenceGate => {
    const spot = gate.placement
    if (!spot || runId(spot.fromId, spot.toId) !== run) return gate
    const first = spot.centerFromStartFt < cut
    const placement: GateSpot = first
      ? { fromId: spot.fromId, toId: id, centerFromStartFt: spot.centerFromStartFt }
      : { fromId: id, toId: spot.toId, centerFromStartFt: spot.centerFromStartFt - cut }
    return gateFits(first ? cut : target.lengthFt - cut, gate.widthFt, placement.centerFromStartFt) ? { ...gate, placement, check: 'moved' } : { ...gate, placement: null, check: 'lost' }
  })
  return { ...sketch, points, gates }
}

export function removePoint(sketch: Sketch, id: string): Sketch {
  const index = sketch.points.findIndex((point) => point.id === id)
  if (index < 0) return sketch
  const { points } = sketch
  const [before, after] = [points[(index - 1 + points.length) % points.length], points[(index + 1) % points.length]]
  const rest = points.filter((point) => point.id !== id)
  // Two open stretches become one open stretch. An open one next to a fenced one becomes fence.
  const both = sketch.skipped.includes(runId(before.id, id)) && sketch.skipped.includes(runId(id, after.id))
  return settle(sketch, { ...sketch, points: rest, closed: sketch.closed && rest.length > 2, skipped: both ? [...sketch.skipped, runId(before.id, after.id)] : sketch.skipped })
}

/** Takes the fence off one stretch. At a loose end the corner goes too, in the middle the line keeps its shape. */
export function removeRun(sketch: Sketch, run: string): Sketch {
  const all = stretches(sketch)
  const index = all.findIndex((item) => item.id === run)
  if (index < 0 || sketch.skipped.includes(run)) return sketch
  let next: Sketch = { ...sketch, skipped: [...sketch.skipped, run] }
  if (!sketch.closed) {
    let points = [...sketch.points]
    let left = all.map((item) => !next.skipped.includes(item.id))
    while (left.length && !left[0]) { points = points.slice(1); left = left.slice(1) }
    while (left.length && !left[left.length - 1]) { points = points.slice(0, -1); left = left.slice(0, -1) }
    next = { ...next, points: left.length ? points : [] }
  }
  return settle(sketch, next)
}

/** Puts the fence back on a stretch that was left open. */
export function restoreRun(sketch: Sketch, run: string): Sketch {
  return sketch.skipped.includes(run) ? { ...sketch, skipped: sketch.skipped.filter((id) => id !== run) } : sketch
}

export function setClosed(sketch: Sketch, closed: boolean): Sketch {
  if (closed === sketch.closed || (closed && sketch.points.length < 3)) return sketch
  return settle(sketch, { ...sketch, closed })
}

// ---- Gates ----

export function addGate(sketch: Sketch, gate: FenceGate): Sketch {
  return { ...sketch, gates: [...sketch.gates, gate] }
}

export function removeGate(sketch: Sketch, id: string): Sketch {
  return sketch.gates.some((gate) => gate.id === id) ? { ...sketch, gates: sketch.gates.filter((gate) => gate.id !== id) } : sketch
}

export function editGate(sketch: Sketch, id: string, change: GateChange): Sketch {
  const next: Sketch = { ...sketch, gates: sketch.gates.map((gate) => (gate.id === id ? changeGate(gate, change) : gate)) }
  const gate = next.gates.find((item) => item.id === id)
  const spot = gate?.placement
  if (!gate || !spot) return next
  // A wider gate near an end slides inwards if it can.
  const run = stretches(sketch).find((item) => item.from.id === spot.fromId && item.to.id === spot.toId)
  return run && gateRange(run.lengthFt, gate.widthFt) ? placeGate(next, id, run.id, spot.centerFromStartFt) : { ...next, gates: next.gates.map((item) => (item.id === id ? { ...item, placement: null, check: 'lost' } : item)) }
}

/** Places a gate on a run, as near to the asked spot as the run allows. Unchanged when the run is too short. */
export function placeGate(sketch: Sketch, id: string, run: string, centerFt: number): Sketch {
  const gate = sketch.gates.find((item) => item.id === id)
  const target = stretches(sketch).find((item) => item.id === run && !sketch.skipped.includes(run))
  const range = gate && target && gateRange(target.lengthFt, gate.widthFt)
  if (!gate || !target || !range) return sketch
  const { check: _check, onSite: _onSite, ...rest } = gate
  const placed: FenceGate = { ...rest, placement: { fromId: target.from.id, toId: target.to.id, centerFromStartFt: Math.min(range[1], Math.max(range[0], centerFt)) } }
  return { ...sketch, gates: sketch.gates.map((item) => (item.id === id ? placed : item)) }
}

/** Takes a gate off the line but keeps the wish for it. */
export function unplaceGate(sketch: Sketch, id: string, onSite = false): Sketch {
  return { ...sketch, gates: sketch.gates.map((gate) => { if (gate.id !== id) return gate; const { check: _check, onSite: _old, ...rest } = gate; return { ...rest, placement: null, ...(onSite ? { onSite: true } : {}) } }) }
}

/** The first free spot for a gate, trying the asked run first. Only ever a suggestion the homeowner confirms. */
export function freeSpot(sketch: Sketch, id: string, prefer?: { run: string; centerFt: number }): { run: string; centerFt: number } | null {
  const gate = sketch.gates.find((item) => item.id === id)
  if (!gate) return null
  const reading = readRoute(unplaceGate(sketch, id))
  const runs = [...reading.runs].sort((a, b) => Number(b.id === prefer?.run) - Number(a.id === prefer?.run))
  for (const run of runs) {
    const range = gateRange(run.lengthFt, gate.widthFt)
    if (!range) continue
    const taken = reading.gates.filter((item) => item.run.id === run.id)
    const wish = run.id === prefer?.run ? prefer.centerFt : run.lengthFt / 2
    const steps = Array.from({ length: Math.floor((range[1] - range[0]) * 2) + 1 }, (_, i) => range[0] + i / 2).sort((a, b) => Math.abs(a - wish) - Math.abs(b - wish))
    for (const centerFt of [Math.min(range[1], Math.max(range[0], wish)), ...steps]) {
      if (taken.every((item) => Math.abs(item.centerFt - centerFt) >= (item.gate.widthFt + gate.widthFt) / 2 + GATE_MARGIN_FT)) return { run: run.id, centerFt }
    }
  }
  return null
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

/** A spot along a run, for labels and gate marks. */
export function alongRun(run: Pick<Run, 'from' | 'to' | 'lengthFt'>, atFt: number): XY {
  const t = run.lengthFt ? atFt / run.lengthFt : 0
  return { eastFt: run.from.eastFt + (run.to.eastFt - run.from.eastFt) * t, northFt: run.from.northFt + (run.to.northFt - run.from.northFt) * t }
}

/** One step across the fence towards the yard. */
export function inward(run: Run, outside: 'left' | 'right'): XY {
  const length = run.lengthFt || 1
  const [ux, uy] = [(run.to.eastFt - run.from.eastFt) / length, (run.to.northFt - run.from.northFt) / length]
  return outside === 'right' ? { eastFt: -uy, northFt: ux } : { eastFt: uy, northFt: -ux }
}

/** The ground each open leaf sweeps over: hinge first, then points along the arc. Empty for a slider. */
export function gateSwings(placed: PlacedGate, outside: 'left' | 'right', openDegrees = 85, steps = 10): { hinge: XY; arc: XY[] }[] {
  const { gate, run, hingesFt, fromFt, toFt } = placed
  const reach = gate.kind === 'double' ? gate.widthFt / 2 : gate.widthFt
  const side = (outside === 'right' ? 1 : -1) * (gate.opens === 'in' ? 1 : -1)
  return hingesFt.map((hingeFt) => {
    const first = Math.abs(hingeFt - fromFt) < 1e-6
    const hinge = alongRun(run, hingeFt)
    const latch = alongRun(run, first ? fromFt + reach : toFt - reach)
    const [x, y] = [latch.eastFt - hinge.eastFt, latch.northFt - hinge.northFt]
    const turn = side * (first ? 1 : -1)
    return {
      hinge,
      arc: Array.from({ length: steps + 1 }, (_, i) => {
        const a = (turn * openDegrees * (i / steps) * Math.PI) / 180
        return { eastFt: hinge.eastFt + x * Math.cos(a) - y * Math.sin(a), northFt: hinge.northFt + x * Math.sin(a) + y * Math.cos(a) }
      }),
    }
  })
}

/** Where a sliding gate stands when it is open, along its run. It rolls behind the fence, so it needs that stretch free. */
export function slidePath(placed: PlacedGate, outside: 'left' | 'right'): { fromFt: number; toFt: number; fits: boolean } | null {
  const { gate, run, fromFt, toFt } = placed
  if (gate.kind !== 'slide') return null
  const towardsStart = (gate.slides === 'left') === (outside === 'right')
  const [a, b] = towardsStart ? [fromFt - gate.widthFt, fromFt] : [toFt, toFt + gate.widthFt]
  return { fromFt: a, toFt: b, fits: a >= -1e-6 && b <= run.lengthFt + 1e-6 }
}

export interface Block { west: number; east: number; south: number; north: number }

/** Corners of a block, counterclockwise. */
export const blockRing = ({ west, east, south, north }: Block): XY[] => [[west, south], [east, south], [east, north], [west, north]].map(([eastFt, northFt]) => ({ eastFt, northFt }))

export function insideRing(at: XY, ring: readonly XY[]) {
  return ring.reduce((odd, a, i) => {
    const b = ring[(i + 1) % ring.length]
    return a.northFt > at.northFt !== b.northFt > at.northFt && at.eastFt < ((b.eastFt - a.eastFt) * (at.northFt - a.northFt)) / (b.northFt - a.northFt) + a.eastFt ? !odd : odd
  }, false)
}

/** True when a stretch goes through a building. Running along its wall or ending at it is fine. */
export function crossesRing(a: XY, b: XY, ring: readonly XY[]) {
  const middle = ring.reduce((sum, p) => ({ eastFt: sum.eastFt + p.eastFt / ring.length, northFt: sum.northFt + p.northFt / ring.length }), { eastFt: 0, northFt: 0 })
  // A hair smaller, so a fence that starts at the wall doesn't count.
  const corners = ring.map((p) => ({ eastFt: p.eastFt + (middle.eastFt - p.eastFt) * 0.004, northFt: p.northFt + (middle.northFt - p.northFt) * 0.004 }))
  const inside = (p: XY) => insideRing(p, corners)
  if (inside(a) || inside(b)) return true
  if (corners.some((corner, i) => crosses(a, b, corner, corners[(i + 1) % corners.length]))) return true
  // Straight through two opposite sides, or along a diagonal: some spot of the run is inside.
  return Array.from({ length: 19 }, (_, i) => (i + 1) / 20).some((t) => inside({ eastFt: a.eastFt + (b.eastFt - a.eastFt) * t, northFt: a.northFt + (b.northFt - a.northFt) * t }))
}

export interface GateNote { gate: string; kind: 'swing' | 'travel' | 'corner'; text: string }

/** Things to look at before building. None of them stops the plan, and none of them is a promise that a gate will work. */
export function gateNotes(reading: RouteReading, building: Block | readonly XY[] | null = null): GateNote[] {
  const notes: GateNote[] = []
  const house = building && ('west' in building ? blockRing(building) : building)
  for (const placed of reading.gates) {
    const { gate, run } = placed
    const blocked = gateSwings(placed, reading.outside).some(({ hinge, arc }) => arc.some((tip) =>
      (house !== null && crossesRing(hinge, tip, house)) || reading.runs.some((other) => other.id !== run.id && gapBetween(hinge, tip, other.from, other.to) <= 0.35)))
    if (blocked) notes.push({ gate: gate.id, kind: 'swing', text: 'Something stands in the way when this gate opens. Move it or let it open the other way.' })
    const path = slidePath(placed, reading.outside)
    if (path && !path.fits) notes.push({ gate: gate.id, kind: 'travel', text: `This gate needs ${gate.widthFt} ft of straight fence beside it to slide open. Move it or let it slide the other way.` })
    else if (path && reading.gates.some((other) => other !== placed && other.run.id === run.id && other.toFt > path.fromFt && other.fromFt < path.toFt)) notes.push({ gate: gate.id, kind: 'travel', text: 'This gate would slide across another gate.' })
    if (!blocked && Math.min(placed.fromFt, run.lengthFt - placed.toFt) < 2) notes.push({ gate: gate.id, kind: 'corner', text: 'This gate is close to a corner. Your installer will check the post spacing.' })
  }
  return notes
}
