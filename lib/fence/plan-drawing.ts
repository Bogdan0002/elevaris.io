import type { FenceRequest } from './request'
import { alongRun, distanceFt, feet, gateSwings, pointName, readRoute, signedArea, slidePath, type RouteReading, type Sketch, type XY } from './route'

/**
 * Lays a fence line out on paper: lines, gate swings and labels in points, with y going up like in a PDF. Pure numbers,
 * so it can be tested without a page. A label that finds no free spot is left out and counted, because the table beside
 * the drawing has every length anyway.
 */

/** Reads the stored drawing back into a route. Null when there is none or it can't be read. */
export function planRoute(request: Pick<FenceRequest, 'plan' | 'gates'>): RouteReading | null {
  const { plan, gates } = request
  if (!plan || plan.points.length < 2) return null
  const points = plan.points.map((point, i) => ({ id: pointName(i), eastFt: point.eastFt, northFt: point.northFt }))
  const kept = new Set(plan.runs.map((run) => run.name))
  const pairs = points.map((point, i) => [point.id, points[(i + 1) % points.length].id]).slice(0, plan.closed ? undefined : -1)
  const sketch: Sketch = {
    source: plan.source, points, closed: plan.closed,
    skipped: pairs.filter(([from, to]) => !kept.has(`${from}–${to}`)).map(([from, to]) => `${from}>${to}`),
    gates: gates.map((gate, i) => {
      const [fromId, toId] = gate.position?.run.split('–') ?? []
      return { id: `g${i + 1}`, kind: gate.kind, widthFt: gate.widthFt, hinge: gate.hinge, opens: gate.opens, slides: gate.slides, powered: gate.powered, placement: gate.position ? { fromId, toId, centerFromStartFt: gate.position.centerFt } : null }
    }),
  }
  return readRoute(sketch)
}

export interface PaperLine { kind: 'fence' | 'open' | 'gate' | 'leaf' | 'swing' | 'slide' | 'leader'; points: [number, number][] }
export interface PaperLabel { kind: 'corner' | 'length' | 'gate'; text: string; size: number; /** Lower left corner of the text box. */ x: number; y: number; width: number; height: number }
export interface PaperPlan {
  width: number
  height: number
  lines: PaperLine[]
  /** Corner posts. */
  posts: [number, number][]
  labels: PaperLabel[]
  scale: { feet: number; width: number }
  /** Runs whose length had no room in the drawing. */
  left: string[]
}

interface Box { x: number; y: number; width: number; height: number }
const apart = (a: Box, b: Box, by = 1.5) => a.x + a.width + by <= b.x || b.x + b.width + by <= a.x || a.y + a.height + by <= b.y || b.y + b.height + by <= a.y

function hitsLine(box: Box, [ax, ay]: [number, number], [bx, by]: [number, number], room = 1) {
  // Clips the line against the box, a little larger than the text.
  const [west, east, south, north] = [box.x - room, box.x + box.width + room, box.y - room, box.y + box.height + room]
  let [t0, t1] = [0, 1]
  for (const [p, q] of [[ax - bx, ax - west], [bx - ax, east - ax], [ay - by, ay - south], [by - ay, north - ay]]) {
    if (!p) { if (q < 0) return false; continue }
    const t = q / p
    if (p < 0) t0 = Math.max(t0, t)
    else t1 = Math.min(t1, t)
    if (t0 > t1) return false
  }
  return true
}

const ROUND = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000]

/** `most` is the tallest it may get. A long, flat line takes less, and `height` in the answer says how much. */
export function drawPlan(request: Pick<FenceRequest, 'plan' | 'gates'>, width: number, most: number, measure: (text: string, size: number) => number): PaperPlan | null {
  const route = planRoute(request)
  if (!route || !route.runs.length) return null
  const swings = route.gates.map((placed) => gateSwings(placed, route.outside))
  const reach: XY[] = [...route.points.map(({ point }) => point), ...swings.flatMap((leaves) => leaves.flatMap(({ arc }) => arc))]
  const [west, east] = [Math.min(...reach.map((p) => p.eastFt)), Math.max(...reach.map((p) => p.eastFt))]
  const [south, north] = [Math.min(...reach.map((p) => p.northFt)), Math.max(...reach.map((p) => p.northFt))]
  // Room for letters and lengths around the outside.
  const border = 38
  const scale = Math.min((width - border * 2) / Math.max(1, east - west), (most - border * 2) / Math.max(1, north - south), 9)
  const height = Math.min(most, Math.max(130, (north - south) * scale + border * 2))
  const [left, bottom] = [(width - (east - west) * scale) / 2, (height - (north - south) * scale) / 2]
  const at = (p: XY): [number, number] => [left + (p.eastFt - west) * scale, bottom + (p.northFt - south) * scale]

  const lines: PaperLine[] = []
  for (const run of route.open) lines.push({ kind: 'open', points: [at(run.from), at(run.to)] })
  for (const run of route.runs) {
    const openings = route.gates.filter((placed) => placed.run.id === run.id).sort((a, b) => a.fromFt - b.fromFt)
    let from = 0
    for (const placed of openings) {
      if (placed.fromFt > from) lines.push({ kind: 'fence', points: [at(alongRun(run, from)), at(alongRun(run, placed.fromFt))] })
      lines.push({ kind: 'gate', points: [at(alongRun(run, placed.fromFt)), at(alongRun(run, placed.toFt))] })
      from = placed.toFt
    }
    if (run.lengthFt > from) lines.push({ kind: 'fence', points: [at(alongRun(run, from)), at(run.to)] })
  }
  const spin = route.outside === 'right' ? 1 : -1
  /** Out of the yard, across a run, on paper. */
  const outward = (from: XY, to: XY): [number, number] => { const d = distanceFt(from, to) || 1; return [((to.northFt - from.northFt) / d) * spin, (-(to.eastFt - from.eastFt) / d) * spin] }
  route.gates.forEach((placed, i) => {
    for (const { hinge, arc } of swings[i]) {
      lines.push({ kind: 'leaf', points: [at(hinge), at(arc[arc.length - 1])] }, { kind: 'swing', points: arc.map(at) })
    }
    const path = slidePath(placed, route.outside)
    if (path) {
      // Beside the fence on the yard side, with a small head in the direction it rolls.
      const [nx, ny] = outward(placed.run.from, placed.run.to)
      const shift = ([x, y]: [number, number]): [number, number] => [x - nx * 5, y - ny * 5]
      const towardsStart = path.fromFt < placed.fromFt
      const [start, end] = [shift(at(alongRun(placed.run, placed.centerFt))), shift(at(alongRun(placed.run, towardsStart ? Math.max(0, path.fromFt) : Math.min(placed.run.lengthFt, path.toFt))))]
      const d = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1
      const [ux, uy] = [(end[0] - start[0]) / d, (end[1] - start[1]) / d]
      lines.push({ kind: 'slide', points: [start, end] }, { kind: 'slide', points: [[end[0] - ux * 5 - uy * 3, end[1] - uy * 5 + ux * 3], end, [end[0] - ux * 5 + uy * 3, end[1] - uy * 5 - ux * 3]] })
    }
  })

  const posts = route.points.map(({ point }) => at(point))
  const labels: PaperLabel[] = []
  const inside = (box: Box) => box.x >= 1 && box.y >= 1 && box.x + box.width <= width - 1 && box.y + box.height <= height - 1
  const solid = [...lines]
  const dots: Box[] = posts.map(([x, y]) => ({ x: x - 3, y: y - 3, width: 6, height: 6 }))
  const free = (box: Box) => inside(box) && labels.every((label) => apart(box, label)) && dots.every((dot) => apart(box, dot, 0.5)) && solid.every((line) => line.points.slice(1).every((p, i) => !hitsLine(box, line.points[i], p)))
  const boxAt = (x: number, y: number, text: string, size: number): Box => { const w = measure(text, size); return { x: x - w / 2, y: y - size * 0.36, width: w, height: size * 0.72 } }

  function put(kind: PaperLabel['kind'], text: string, size: number, spots: Iterable<[number, number]>, anchor?: [number, number]): boolean {
    for (const [x, y] of Array.from(spots)) {
      const box = boxAt(x, y, text, size)
      if (!free(box)) continue
      labels.push({ kind, text, size, ...box })
      // Far from its place a label needs a thin line back to it.
      if (anchor && Math.hypot(x - anchor[0], y - anchor[1]) > 24 + box.width / 2) {
        const edge: [number, number] = [Math.min(box.x + box.width + 1.5, Math.max(box.x - 1.5, anchor[0])), Math.min(box.y + box.height + 1.5, Math.max(box.y - 1.5, anchor[1]))]
        const leader: PaperLine = { kind: 'leader', points: [edge, anchor] }
        lines.push(leader)
        solid.push(leader)
      }
      return true
    }
    return false
  }
  function* around([x, y]: [number, number], first: [number, number], distances: number[]): Generator<[number, number]> {
    const start = Math.atan2(first[1], first[0])
    for (const d of distances) for (const turn of [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180]) { const a = start + (turn * Math.PI) / 180; yield [x + Math.cos(a) * d, y + Math.sin(a) * d] }
  }

  // Letters first: every table on the page uses them.
  const count = posts.length
  const closed = request.plan!.closed || Math.abs(signedArea(route.points.map(({ point }) => point))) > 1
  route.points.forEach(({ point, name }, i) => {
    const before = i || request.plan!.closed ? route.points[(i + count - 1) % count].point : null
    const after = i < count - 1 || request.plan!.closed ? route.points[(i + 1) % count].point : null
    const sides = [before && outward(before, point), after && outward(point, after)].filter((v): v is [number, number] => Boolean(v))
    const sum = sides.reduce<[number, number]>((v, w) => [v[0] + w[0], v[1] + w[1]], [0, 0])
    const first: [number, number] = closed && Math.hypot(...sum) > 0.1 ? sum : sides[0]
    put('corner', name, 9, around(posts[i], first, [11, 14, 18, 24, 32, 42, 54]), posts[i])
  })
  for (const placed of route.gates) {
    const middle = at(alongRun(placed.run, placed.centerFt))
    const [nx, ny] = outward(placed.run.from, placed.run.to)
    // The id holds the place in the request, so the drawing and the gate table use the same number.
    put('gate', `Gate ${placed.gate.id.slice(1)}`, 8, around(middle, [nx, ny], [13, 18, 24, 32, 42, 54, 68]), middle)
  }
  const missing: string[] = []
  for (const run of [...route.runs].sort((a, b) => b.lengthFt - a.lengthFt)) {
    const [nx, ny] = outward(run.from, run.to)
    const text = feet(run.lengthFt)
    const half = Math.abs(nx) * measure(text, 8) / 2
    const spots: [number, number][] = [11, 17].flatMap((d) => [1, -1].flatMap((side) => [0.5, 0.35, 0.65, 0.22, 0.78].map((t): [number, number] => { const [x, y] = at(alongRun(run, run.lengthFt * t)); return [x + nx * (d - 4 + half) * side, y + ny * (d - 4 + half) * side + ny * side * 2] })))
    if (!put('length', text, 8, spots)) missing.push(run.name)
  }

  const bar = [...ROUND].reverse().find((value) => value * scale <= width * 0.25) ?? ROUND[0]
  return { width, height, lines, posts, labels, scale: { feet: bar, width: bar * scale }, left: missing }
}
