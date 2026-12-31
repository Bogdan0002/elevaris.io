import type { House, Lot } from './property'
import { MAX_POINTS, MIN_RUN_FT, crosses, distanceFt, feet, nearestOnRun, readRoute, signedArea, type Sketch, type XY } from './route'

/**
 * Works out a first fence line from a lot outline, the house and the side that faces the street. Only ever a proposal:
 * the homeowner moves it, and the lot outline itself never changes. It knows no setbacks and no rules, and it never
 * guesses which way is back.
 *
 * Stretches of the lot line are counted like in `Lot.ring`: 0 runs from the first corner to the second.
 */

export type SuggestChoice = 'backyard' | 'back' | 'sides'

export interface SuggestInput {
  lot: Lot
  house: House | null
  street: number | null
  choice: SuggestChoice
  /** Lot stretches for 'sides'. Any stretch of a side stands for the whole side. */
  sides?: number[]
  /** How far back from the street the side fences start, when there is no usable house. */
  startFt?: number
  /** Short pieces from the side fences to the house. */
  returns?: boolean
  /** Sheds and garages. The line leaves out what they stand on. */
  others?: House[]
  /** More sides that face a street, on a corner lot. An empty list means there are none. Left out means nobody asked. */
  otherStreets?: number[]
}

export type Suggestion =
  /** `skipped` counts stretches from the first point, as in the `propose` action. */
  | { ok: true; points: XY[]; closed: boolean; skipped: number[]; notes: string[]; confident: boolean }
  | { ok: false; reason: 'needs-street' | 'needs-depth' | 'unusual' | 'too-small'; text: string }

export interface LotStretch {
  /** Pass this one on as `street` or in `sides`. */
  index: number
  /** Every stretch of the ring that belongs to this side. A curved front has many. */
  all: number[]
  name: string
  points: XY[]
  middle: XY
  lengthFt: number
}

/** Bends up to this stay one side, so a curve made of small pieces does not fall apart. */
const BEND = 30
const LONG_FT = 25
const MIN_LOT_SQFT = 600
const MAX_LOT_SQFT = 10 * 43_560
/** Less than this behind the house is no yard to fence. */
const MIN_YARD_FT = 6
/** Closer to a building than this counts as standing on it. */
const CLEAR_FT = 0.5
/** Rear walls this far behind the last one still count as the rear of the house. */
const RECESS_FT = 12

// ---- Small geometry --------------------------------------------------------------------------

const minus = (a: XY, b: XY): XY => ({ eastFt: a.eastFt - b.eastFt, northFt: a.northFt - b.northFt })
const dot = (a: XY, b: XY) => a.eastFt * b.eastFt + a.northFt * b.northFt
const between = (a: XY, b: XY, t: number): XY => ({ eastFt: a.eastFt + (b.eastFt - a.eastFt) * t, northFt: a.northFt + (b.northFt - a.northFt) * t })
const unit = (a: XY, b: XY): XY => { const v = minus(b, a); const length = Math.hypot(v.eastFt, v.northFt) || 1; return { eastFt: v.eastFt / length, northFt: v.northFt / length } }
const outwardOf = (a: XY, b: XY): XY => { const u = unit(a, b); return { eastFt: u.northFt, northFt: -u.eastFt } }
/** Drops what floating point adds, and never leaves a minus zero behind. */
const tidyNumber = (value: number) => Math.round(value * 1e6) / 1e6 + 0
const tidyPoint = (p: XY): XY => ({ eastFt: tidyNumber(p.eastFt), northFt: tidyNumber(p.northFt) })
const lengthOf = (points: readonly XY[]) => points.slice(1).reduce((sum, p, i) => sum + distanceFt(points[i], p), 0)

/** Signed turn in degrees at b. Positive is to the left, which is what every corner of a plain lot does. */
function turnAt(a: XY, b: XY, c: XY) {
  const [u, v] = [minus(b, a), minus(c, b)]
  return (Math.atan2(u.eastFt * v.northFt - u.northFt * v.eastFt, dot(u, v)) * 180) / Math.PI
}

export function insideRing(ring: readonly XY[], at: XY) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]]
    if (a.northFt > at.northFt !== b.northFt > at.northFt && at.eastFt < ((b.eastFt - a.eastFt) * (at.northFt - a.northFt)) / (b.northFt - a.northFt) + a.eastFt) inside = !inside
  }
  return inside
}

/** Distance to the outline, from either side of it. */
export const ringDistance = (ring: readonly XY[], at: XY) => ring.reduce((best, a, i) => Math.min(best, nearestOnRun(a, ring[(i + 1) % ring.length], at).awayFt), Infinity)

/** Positions of the points worth keeping on an open line. */
function keepOnLine(points: readonly XY[], tolerance: number): number[] {
  let [worst, far] = [0, -1]
  for (let i = 1; i < points.length - 1; i++) {
    const { awayFt } = nearestOnRun(points[0], points[points.length - 1], points[i])
    if (awayFt > worst) [worst, far] = [awayFt, i]
  }
  if (far < 0 || worst <= tolerance) return points.length > 1 ? [0, points.length - 1] : [0]
  return [...keepOnLine(points.slice(0, far + 1), tolerance), ...keepOnLine(points.slice(far), tolerance).slice(1).map((i) => i + far)]
}

interface Corner { point: XY; index: number }

/** Counterclockwise, no doubled points, no points on a straight line. Remembers where each corner came from. */
function cornersOf(ring: readonly XY[], tolerance: number): { corners: Corner[]; turned: boolean } {
  let list: Corner[] = []
  ring.forEach((point, index) => { if (!list.length || distanceFt(list[list.length - 1].point, point) > 0.05) list.push({ point, index }) })
  while (list.length > 1 && distanceFt(list[0].point, list[list.length - 1].point) <= 0.05) list.pop()
  if (list.length < 3) return { corners: list, turned: false }
  const turned = signedArea(list.map((item) => item.point)) < 0
  if (turned) list = [list[0], ...list.slice(1).reverse()]
  const far = list.reduce((best, item, i) => (distanceFt(item.point, list[0].point) > distanceFt(list[best].point, list[0].point) ? i : best), 0)
  const round = [...list, list[0]].map((item) => item.point)
  const kept = [...keepOnLine(round.slice(0, far + 1), tolerance), ...keepOnLine(round.slice(far), tolerance).slice(1, -1).map((i) => i + far)].map((i) => list[i])
  // The two fixed points may lie on a straight line themselves.
  const corners = kept.filter((item, i) => kept.length <= 3 || nearestOnRun(kept[(i + kept.length - 1) % kept.length].point, kept[(i + 1) % kept.length].point, item.point).awayFt > tolerance)
  return { corners, turned }
}

/** The same outline with only its real corners, counterclockwise. */
export const simplifyRing = (ring: readonly XY[], toleranceFt = 0.25): XY[] => cornersOf(ring, toleranceFt).corners.map((item) => item.point)

// ---- Sides of a lot --------------------------------------------------------------------------

interface Side {
  all: number[]
  /** Counterclockwise around the lot. */
  points: XY[]
  /** A rounded corner joins this side to the one before it, the way two streets meet. */
  rounded: boolean
}

function sidesOf(lot: Lot): Side[] {
  const { corners, turned } = cornersOf(lot.ring, 0.25)
  const count = corners.length
  if (count < 3) return []
  const size = lot.ring.length
  const at = (i: number) => corners[(i + count) % count]
  const covered = (i: number) => {
    const [from, to] = turned ? [at(i + 1).index, at(i).index] : [at(i).index, at(i + 1).index]
    const list: number[] = []
    for (let k = from; k !== to; k = (k + 1) % size) list.push(k)
    return list
  }
  const edge = (i: number) => distanceFt(at(i).point, at(i + 1).point)
  const turn = (i: number) => turnAt(at(i - 1).point, at(i).point, at(i + 1).point)
  const breaks = corners.map((_, i) => i).filter((i) => Math.abs(turn(i)) > BEND || (Math.abs(turn(i)) > BEND / 2 && edge(i - 1) > LONG_FT && edge(i) > LONG_FT))
  if (!breaks.length) breaks.push(0)
  const sides: Side[] = []
  breaks.forEach((first, k) => {
    const last = k + 1 < breaks.length ? breaks[k + 1] : breaks[0] + count
    const inner = Array.from({ length: last - first - 1 }, (_, i) => first + 1 + i)
    const part = (from: number, to: number, rounded: boolean) => sides.push({ all: Array.from({ length: to - from }, (_, i) => covered(from + i)).flat(), points: Array.from({ length: to - from + 1 }, (_, i) => at(from + i).point), rounded })
    const bend = inner.reduce((sum, i) => sum + turn(i), 0)
    if (bend > 60 && edge(first) > LONG_FT && edge(last - 1) > LONG_FT) {
      // Two long sides around a curve are two sides. Cut the curve in half.
      let sum = 0
      const cut = inner.find((i) => (sum += turn(i)) >= bend / 2) ?? inner[0]
      part(first, cut, false)
      part(cut, last, true)
    } else part(first, last, false)
  })
  return sides
}

const chord = (side: Side) => unit(side.points[0], side.points[side.points.length - 1])
const angleBetween = (a: Side, b: Side) => (Math.acos(Math.min(1, Math.max(-1, dot(chord(a), chord(b))))) * 180) / Math.PI

interface Facing {
  front: Side
  /** Everything but the street side: up the left, along the back and down the right, as seen from the street. */
  rest: Side[]
  /** Feet back from the street. */
  depth: (at: XY) => number
  /** Along the street, growing to the right. */
  across: (at: XY) => number
  back: XY
  names: Map<Side, string>
}

function facing(sides: Side[], street: number): Facing | null {
  const k = sides.findIndex((side) => side.all.includes(street))
  if (k < 0) return null
  const front = sides[k]
  // A long straight piece says better where the street runs than the ends of a side with a round corner.
  const longest = front.points.slice(1).reduce((best, p, i) => (distanceFt(front.points[i], p) > distanceFt(front.points[best], front.points[best + 1]) ? i : best), 0)
  const straight = distanceFt(front.points[longest], front.points[longest + 1]) > lengthOf(front.points) / 2
  const [a, b] = straight ? [front.points[longest], front.points[longest + 1]] : [front.points[0], front.points[front.points.length - 1]]
  const along = unit(a, b)
  const back: XY = { eastFt: -along.northFt, northFt: along.eastFt }
  const middle = between(a, b, 0.5)
  const rest = [...sides.slice(k + 1), ...sides.slice(0, k)].reverse()
  const plain = (side: Side) => {
    const out = outwardOf(side.points[0], side.points[side.points.length - 1])
    const backwards = dot(out, back)
    return backwards > 0.7 ? 'Back' : backwards < -0.7 ? 'Front edge' : dot(out, along) > 0 ? 'Right side' : 'Left side'
  }
  const names = new Map<Side, string>([[front, 'Street side']])
  for (const side of rest) names.set(side, plain(side))
  return { front, rest, depth: (at) => dot(minus(at, middle), back), across: (at) => dot(minus(at, middle), along), back, names }
}

/** The sides of a lot in plain words. Without a street side they are only numbered, because nobody knows what is back. */
export function lotStretches(lot: Lot, street: number | null = null): LotStretch[] {
  const sides = sidesOf(lot)
  const view = street === null ? null : facing(sides, street)
  const plain = sides.map((side, i) => view?.names.get(side) ?? `Side ${i + 1}`)
  return sides.map((side, i) => {
    const twins = plain.filter((name) => name === plain[i]).length
    const lengthFt = lengthOf(side.points)
    let left = lengthFt / 2
    const run = side.points.findIndex((p, j) => { const next = side.points[j + 1]; if (!next) return true; const d = distanceFt(p, next); if (left <= d) return true; left -= d; return false })
    const middle = between(side.points[run], side.points[run + 1] ?? side.points[run], left / (distanceFt(side.points[run], side.points[run + 1] ?? side.points[run]) || 1))
    return { index: side.all[Math.floor(side.all.length / 2)], all: side.all, name: twins > 1 ? `${plain[i]} ${plain.slice(0, i + 1).filter((name) => name === plain[i]).length}` : plain[i], points: side.points, middle, lengthFt }
  })
}

/** Why no line can be suggested for this lot at all, or null. */
export function lotProblem(lot: Lot): { reason: 'unusual' | 'too-small'; text: string } | null {
  const unusual = { reason: 'unusual' as const, text: 'This lot has an unusual shape, so we can’t suggest a line for it. Draw your own.' }
  if (lot.ring.length < 3 || lot.ring.some((p) => !Number.isFinite(p.eastFt) || !Number.isFinite(p.northFt))) return unusual
  const ring = simplifyRing(lot.ring)
  if (ring.length < 3) return unusual
  for (let i = 0; i < ring.length; i++) for (let j = i + 2; j < ring.length; j++) if (crosses(ring[i], ring[i + 1], ring[j], ring[(j + 1) % ring.length])) return unusual
  const area = Math.abs(signedArea(ring))
  if (area < MIN_LOT_SQFT) return { reason: 'too-small', text: 'This outline is too small for a yard. Check the spot, or draw your own line.' }
  if (area > MAX_LOT_SQFT) return { reason: 'unusual', text: 'This lot is very large, so we can’t suggest a line for it. Draw the part you want to fence.' }
  return sidesOf(lot).length < 3 ? unusual : null
}

/**
 * The side that faces the street, but only when the shape of the lot gives it away: the narrow end of a flag lot, or
 * the one curve that a cul-de-sac cuts into it. A plain lot has no such sign, and then this says null.
 */
export function streetGuess(lot: Lot, house: House | null): number | null {
  if (lotProblem(lot)) return null
  const sides = sidesOf(lot)
  const found = sides.filter((side, i) => {
    const length = lengthOf(side.points)
    const [a, b] = [side.points[0], side.points[side.points.length - 1]]
    const turns = side.points.slice(1, -1).map((p, k) => turnAt(side.points[k], p, side.points[k + 2]))
    if (turns.length > 1 && turns.every((turn) => turn < 0) && turns.reduce((sum, turn) => sum - turn, 0) >= 25 && length <= 130) return true
    const [before, after] = [sides[(i + sides.length - 1) % sides.length], sides[(i + 1) % sides.length]]
    const [p, q] = [before.points, after.points]
    const parallel = dot(unit(p[p.length - 1], p[0]), unit(q[0], q[q.length - 1])) > 0.96
    if (length > 40 || !parallel || Math.min(lengthOf(p), lengthOf(q)) < Math.max(40, length * 2)) return false
    const along = unit(a, b)
    const reach = lot.ring.map((point) => dot(minus(point, a), along))
    const depth = (at: XY) => dot(minus(at, a), { eastFt: -along.northFt, northFt: along.eastFt })
    const poleFt = Math.min(depth(p[0]), depth(q[q.length - 1]))
    return Math.max(...reach) - Math.min(...reach) > length * 2 && (!house || house.ring.every((at) => depth(at) > poleFt - 1))
  })
  return found.length === 1 ? found[0].all[Math.floor(found[0].all.length / 2)] : null
}

// ---- The suggestion --------------------------------------------------------------------------

interface HouseBack { left: XY; right: XY; crossesLot: boolean }

/** The two ends of the rear wall, or null when this house can't be used with this lot. */
function backOfHouse(house: House | null, lot: Lot, view: Facing): HouseBack | null {
  if (!house || house.ring.length < 3 || house.ring.some((p) => !Number.isFinite(p.eastFt) || !Number.isFinite(p.northFt))) return null
  const ring = simplifyRing(house.ring)
  if (ring.length < 3 || Math.abs(signedArea(ring)) < 100) return null
  const middle = ring.reduce((sum, p) => ({ eastFt: sum.eastFt + p.eastFt / ring.length, northFt: sum.northFt + p.northFt / ring.length }), { eastFt: 0, northFt: 0 })
  if (!insideRing(lot.ring, middle)) return null
  const deepest = Math.max(...ring.map(view.depth))
  const rear = ring.flatMap((a, i) => { const b = ring[(i + 1) % ring.length]; return dot(outwardOf(a, b), view.back) > 0.5 ? [a, b] : [] }).filter((p) => view.depth(p) > deepest - RECESS_FT)
  if (!rear.length) return null
  const end = (sign: 1 | -1) => rear.reduce((best, p) => { const by = (view.across(p) - view.across(best)) * sign; return by > 0.5 || (by > -0.5 && view.depth(p) > view.depth(best)) ? p : best })
  return { left: end(-1), right: end(1), crossesLot: ring.some((p) => !insideRing(lot.ring, p) && ringDistance(lot.ring, p) > 1) }
}

interface Piece { a: XY; b: XY; side: Side | null; want: boolean }

/** Cuts out what stands in the way. Touching at one spot is fine, running along a wall or through it is not. */
function cutAround(piece: Piece, ring: readonly XY[]): Piece[] {
  const length = distanceFt(piece.a, piece.b)
  const box = { west: Math.min(...ring.map((p) => p.eastFt)), east: Math.max(...ring.map((p) => p.eastFt)), south: Math.min(...ring.map((p) => p.northFt)), north: Math.max(...ring.map((p) => p.northFt)) }
  if (!piece.want || !length || Math.min(piece.a.eastFt, piece.b.eastFt) > box.east + 1 || Math.max(piece.a.eastFt, piece.b.eastFt) < box.west - 1 || Math.min(piece.a.northFt, piece.b.northFt) > box.north + 1 || Math.max(piece.a.northFt, piece.b.northFt) < box.south - 1) return [piece]
  const steps = Math.min(20_000, Math.ceil(length / 0.25))
  const spans: [number, number][] = []
  let open = -1
  for (let i = 0; i <= steps; i++) {
    const at = between(piece.a, piece.b, i / steps)
    const hit = insideRing(ring, at) || ringDistance(ring, at) < CLEAR_FT
    if (hit && open < 0) open = i
    if (open >= 0 && (!hit || i === steps)) { if (((i - open) / steps) * length > CLEAR_FT * 3) spans.push([Math.max(0, (open - 1) / steps), i / steps]); open = -1 }
  }
  if (!spans.length) return [piece]
  const stops = [0, ...spans.flat(), 1]
  return stops.slice(1).flatMap((to, i) => (to - stops[i] < 1e-9 ? [] : [{ ...piece, a: between(piece.a, piece.b, stops[i]), b: between(piece.a, piece.b, to), want: i % 2 === 0 }]))
}

/** One stretch of fence or of gap, simplified. Null when nothing buildable is left of it. */
function smooth(points: readonly XY[], tolerance: number): XY[] | null {
  let line = keepOnLine(points, tolerance).map((i) => points[i])
  for (;;) {
    const short = line.slice(1).findIndex((p, i) => distanceFt(line[i], p) < MIN_RUN_FT)
    if (short < 0) return line
    if (line.length <= 2) return null
    line = line.filter((_, i) => i !== (short === 0 ? 1 : short))
  }
}

interface Line { points: XY[]; closed: boolean; skipped: number[] }

/** Joins the wanted pieces of the loop into one line that starts and ends with fence. */
function join(pieces: Piece[], tolerance: number): Line | null {
  if (pieces.every((piece) => piece.want)) {
    const ring = simplifyRing(pieces.map((piece) => piece.a), tolerance).reverse()
    return ring.length < 3 ? null : { points: ring, closed: true, skipped: [] }
  }
  const start = pieces.findIndex((piece, i) => piece.want && !pieces[(i + pieces.length - 1) % pieces.length].want)
  if (start < 0) return null
  const blocks: { want: boolean; points: XY[] }[] = []
  for (const piece of [...pieces.slice(start), ...pieces.slice(0, start)]) {
    const last = blocks[blocks.length - 1]
    if (last?.want === piece.want) last.points.push(piece.b)
    else blocks.push({ want: piece.want, points: [piece.a, piece.b] })
  }
  const parts: XY[][] = []
  const gaps: number[] = []
  let gap = 0
  for (const block of blocks) {
    const line = block.want ? smooth(block.points, tolerance) : null
    if (line) { parts.push(line); gaps.push(gap); gap = 0 } else gap += lengthOf(block.points)
  }
  if (!parts.length) return null
  // The longest gap is the end of the line, not a hole in it.
  gaps[0] += gap
  const first = gaps.indexOf(Math.max(...gaps))
  const points: XY[] = []
  const skipped: number[] = []
  for (const part of [...parts.slice(first), ...parts.slice(0, first)]) {
    if (points.length) skipped.push(points.length - 1)
    points.push(...part)
  }
  return { points, closed: false, skipped }
}

export function suggestRoute(input: SuggestInput): Suggestion {
  const { lot, choice } = input
  const problem = lotProblem(lot)
  if (problem) return { ok: false, ...problem }
  const sides = sidesOf(lot)
  const view = input.street === null ? null : facing(sides, input.street)
  if (!view) return { ok: false, reason: 'needs-street', text: 'Tap the side of your lot that faces the street.' }

  const notes: string[] = []
  let confident = !lot.holes.length
  const doubt = (note: string) => { confident = false; if (!notes.includes(note)) notes.push(note) }
  const { front, rest, depth, names } = view
  const picked = new Set(sides.filter((side) => (input.sides ?? []).some((index) => side.all.includes(index))))
  if (choice === 'sides' && !picked.size) return { ok: false, reason: 'unusual', text: 'Pick at least one side of the lot.' }

  // Sides along a second street. A round corner next to the street side is what two streets leave behind.
  const streets = new Set(sides.filter((side) => (input.otherStreets ?? []).some((index) => side.all.includes(index)) && side !== front))
  const maybe = new Set<Side>()
  if (!input.otherStreets) {
    const [right, left] = [rest[rest.length - 1], rest[0]]
    if (right.rounded) streets.add(right)
    if (front.rounded) streets.add(left)
    for (const [cut, next] of [[right, rest[rest.length - 2]], [left, rest[1]]] as const) {
      const bend = angleBetween(front, cut)
      if (next && lengthOf(cut.points) <= 45 && bend > 25 && bend < 65 && lengthOf(next.points) > lengthOf(cut.points)) { maybe.add(cut); maybe.add(next) }
    }
  }

  // Where the side fences start.
  const back = backOfHouse(input.house, lot, view)
  const deepest = Math.max(...lot.ring.map(depth))
  const wantsSides = choice === 'backyard' || (choice === 'sides' && !picked.has(front) && Array.from(picked).some((side) => names.get(side) !== 'Back'))
  let [fromLeft, fromRight] = [-Infinity, -Infinity]
  if (wantsSides) {
    if (back) {
      [fromLeft, fromRight] = [depth(back.left), depth(back.right)]
      if (back.crossesLot) doubt('The house outline crosses the lot line, so one of the two is not exact here. Check where the side fences start.')
    } else {
      const startFt = input.startFt
      if (startFt === undefined || !Number.isFinite(startFt) || startFt < 0) return { ok: false, reason: 'needs-depth', text: input.house ? 'The house outline does not fit this lot. Set how far back from the street the side fences start.' : 'We don’t know where your house stands. Set how far back from the street the side fences start.' }
      fromLeft = fromRight = startFt
      notes.push(`The side fences start ${feet(startFt)} back from the street, as you set it.`)
      const widths = widthAt(lot.ring, view, startFt)
      const widest = Math.max(...lot.ring.map(view.across)) - Math.min(...lot.ring.map(view.across))
      if (widths !== null && widths < 40 && widest > widths * 2) return { ok: false, reason: 'needs-depth', text: 'Your lot has a long, narrow entrance. Set the start further back, behind the entrance.' }
    }
    if (deepest - Math.max(fromLeft, fromRight) < MIN_YARD_FT) return { ok: false, reason: 'too-small', text: 'There is hardly any yard behind that line. Pick single sides, or draw your own.' }
  }

  // The lot line in one loop, first along the street from right to left, then around the yard.
  const chain = (side: Side): Piece[] => { const p = [...side.points].reverse(); return p.slice(1).map((b, i) => ({ a: p[i], b, side, want: false })) }
  const yard = rest.flatMap(chain)
  const cut = (pieces: Piece[], from: number): { at: number; t: number } | null => {
    for (let i = 0; i < pieces.length; i++) {
      const [da, db] = [depth(pieces[i].a), depth(pieces[i].b)]
      if (da >= from - 1e-9) return { at: i, t: 0 }
      if (db >= from) return { at: i, t: (from - da) / (db - da) }
    }
    return null
  }
  const first = cut(yard, fromLeft)
  const mirrored = cut([...yard].reverse().map((piece) => ({ ...piece, a: piece.b, b: piece.a })), fromRight)
  if (!first || !mirrored) return { ok: false, reason: 'too-small', text: 'There is hardly any yard behind that line. Pick single sides, or draw your own.' }
  const last = { at: yard.length - 1 - mirrored.at, t: 1 - mirrored.t }
  if (last.at < first.at || (last.at === first.at && last.t <= first.t)) return { ok: false, reason: 'unusual', text: 'This lot has an unusual shape, so we can’t suggest a line for it. Draw your own.' }

  const backs = rest.map((side, i) => (names.get(side) === 'Back' ? i : -1)).filter((i) => i >= 0)
  if (choice === 'back' && !backs.length) return { ok: false, reason: 'unusual', text: 'This lot has no clear back side. Choose the sides yourself.' }
  const wanted = (side: Side) => (choice === 'backyard' ? true : choice === 'sides' ? picked.has(side) : rest.indexOf(side) >= backs[0] && rest.indexOf(side) <= backs[backs.length - 1])
  const [startCut, endCut] = [between(yard[first.at].a, yard[first.at].b, first.t), between(yard[last.at].a, yard[last.at].b, last.t)]
  let pieces: Piece[] = [...chain(front).map((piece) => ({ ...piece, want: choice === 'sides' && picked.has(front) }))]
  yard.forEach((piece, i) => {
    const stops = [0, ...(i === first.at ? [first.t] : []), ...(i === last.at ? [last.t] : []), 1]
    stops.slice(1).forEach((to, k) => {
      const from = stops[k]
      if (to - from < 1e-9) return
      const inRange = (i > first.at || (i === first.at && from >= first.t - 1e-9)) && (i < last.at || (i === last.at && to <= last.t + 1e-9))
      pieces.push({ ...piece, a: from === 0 ? piece.a : between(piece.a, piece.b, from), b: to === 1 ? piece.b : between(piece.a, piece.b, to), want: inRange && wanted(piece.side!) })
    })
  })

  // What faces a second street is left out, unless they picked that very side.
  for (const side of Array.from(streets)) {
    if (!pieces.some((piece) => piece.want && piece.side === side)) continue
    if (choice === 'sides') doubt('One of these sides runs along a street. Rules for a fence there are often different, so ask before you build.')
    else {
      doubt('One side of your lot runs along a second street, so there is no fence on it yet. Add it yourself if you want it.')
      pieces = pieces.map((piece) => (piece.side === side ? { ...piece, want: false } : piece))
    }
  }
  if (choice === 'sides' && picked.has(front)) doubt('One of these sides runs along a street. Rules for a fence there are often different, so ask before you build.')
  if (pieces.some((piece) => piece.want && piece.side && maybe.has(piece.side))) doubt('This may be a corner lot. If one of these sides runs along a street, take the fence off there or ask first.')
  else if (!input.otherStreets && !streets.size && pieces.some((piece) => piece.want)) notes.push('If one of these sides also runs along a street, take the fence off there or ask first.')

  const buildings = [...(input.house && input.house.ring.length > 2 ? [input.house] : []), ...(input.others ?? []).filter((item) => item.ring.length > 2)]
  for (const [ring, note] of [...buildings.map((item) => [item.ring, 'A building stands on the lot line or right beside it. That part is left out.'] as const), ...lot.holes.map((hole) => [hole, 'Another piece of land lies inside this lot and touches the line. That part is left out.'] as const)]) {
    const next = pieces.flatMap((piece) => cutAround(piece, ring))
    if (next.length !== pieces.length || next.some((piece, i) => piece.want !== pieces[i].want)) doubt(note)
    pieces = next
  }
  if (lot.holes.length) doubt('Another piece of land lies inside this lot. Your installer has to check it.')

  let line: Line | null = null
  for (const tolerance of [0.25, 0.5, 1, 2, 4]) {
    line = join(pieces, tolerance)
    if (!line || line.points.length <= MAX_POINTS - (input.returns ? 2 : 0)) { if (tolerance > 1) doubt('The curved part of the line is simplified.'); break }
  }
  if (!line) return { ok: false, reason: 'too-small', text: 'Nothing is left to fence here. Pick other sides, or draw your own line.' }

  if (input.returns && choice !== 'back' && !line.closed) {
    if (!back) notes.push('Without the house outline there are no pieces to the house. Add them yourself.')
    else {
      for (const [end, corner, name] of [[startCut, back.left, 'left'], [endCut, back.right, 'right']] as const) {
        const isStart = name === 'left'
        if (distanceFt(line.points[isStart ? 0 : line.points.length - 1], end) > 0.01) continue
        const gap = distanceFt(end, corner)
        const clear = Array.from({ length: 40 }, (_, i) => between(end, corner, (i + 0.5) / 40)).every((at) => insideRing(lot.ring, at) && buildings.every((item) => !insideRing(item.ring, at)))
        if (gap < MIN_RUN_FT) { notes.push(`There is only ${feet(gap)} between the house and the ${name} side, so no piece is added there.`); continue }
        if (!clear) { doubt(`Something stands between the house and the ${name} side. Add that piece yourself.`); continue }
        if (gap < 4) notes.push(`The ${name} side yard is only ${feet(gap)} wide. A gate may not fit there.`)
        if (isStart) line = { ...line, points: [corner, ...line.points], skipped: line.skipped.map((i) => i + 1) }
        else line = { ...line, points: [...line.points, corner] }
      }
    }
  }

  const points = line.points.map(tidyPoint)
  const ids = points.map((_, i) => `s${i}`)
  const sketch: Sketch = { source: 'sample', closed: line.closed, gates: [], points: points.map((p, i) => ({ id: ids[i], ...p })), skipped: line.skipped.map((i) => `${ids[i]}>${ids[(i + 1) % ids.length]}`) }
  const route = readRoute(sketch)
  // Straightening a tiny edge can still push the line into a wall.
  const hits = route.runs.some((run) => Array.from({ length: Math.ceil(run.lengthFt * 2) }, (_, i) => between(run.from, run.to, (i + 0.5) / Math.ceil(run.lengthFt * 2))).some((at) => buildings.some((item) => insideRing(item.ring, at) && ringDistance(item.ring, at) > 0.25)))
  if (!route.ok || hits) return { ok: false, reason: 'unusual', text: 'The line around this lot gets in its own way, so we can’t suggest one. Draw your own.' }
  return { ok: true, points, closed: line.closed, skipped: line.skipped, notes, confident }
}

/** How wide the lot is at a depth, or null where the shape is not that simple. */
function widthAt(ring: readonly XY[], view: Facing, at: number): number | null {
  const hits = ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const [da, db] = [view.depth(a) - at, view.depth(b) - at]
    return da > 0 === db > 0 ? [] : [view.across(between(a, b, da / (da - db)))]
  })
  return hits.length === 2 ? Math.abs(hits[0] - hits[1]) : null
}
