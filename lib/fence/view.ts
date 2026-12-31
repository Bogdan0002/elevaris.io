import type { Block } from './route'

/** What part of the yard the flat drawing shows. It never touches the route. North is always up. */
export interface PlanView {
  eastFt: number
  northFt: number
  /** Pixels per foot. */
  scale: number
  width: number
  height: number
}

type XY = { eastFt: number; northFt: number }

export function toScreen(view: PlanView, at: XY): [number, number] {
  return [view.width / 2 + (at.eastFt - view.eastFt) * view.scale, view.height / 2 - (at.northFt - view.northFt) * view.scale]
}

export function toYard(view: PlanView, x: number, y: number): XY {
  return { eastFt: view.eastFt + (x - view.width / 2) / view.scale, northFt: view.northFt - (y - view.height / 2) / view.scale }
}

export const MAX_SCALE = 34

/** Keeps the picture filling the frame. `bounds` is null on a live map, which has no edge. */
export function keepInside(view: PlanView, bounds: Block | null): PlanView {
  if (!bounds) return { ...view, scale: Math.min(MAX_SCALE, Math.max(0.6, view.scale)) }
  const least = Math.max(view.width / (bounds.east - bounds.west), view.height / (bounds.north - bounds.south))
  const scale = Math.min(MAX_SCALE, Math.max(least, view.scale))
  const [halfWide, halfTall] = [view.width / 2 / scale, view.height / 2 / scale]
  const hold = (value: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value)))
  return { ...view, scale, eastFt: hold(view.eastFt, bounds.west + halfWide, bounds.east - halfWide), northFt: hold(view.northFt, bounds.south + halfTall, bounds.north - halfTall) }
}

/** Zooms so that whatever is under (x, y) stays there. */
export function zoomAt(view: PlanView, factor: number, x: number, y: number, bounds: Block | null): PlanView {
  const under = toYard(view, x, y)
  const { scale } = keepInside({ ...view, scale: view.scale * factor }, bounds)
  return keepInside({ ...view, scale, eastFt: under.eastFt - (x - view.width / 2) / scale, northFt: under.northFt + (y - view.height / 2) / scale }, bounds)
}

export function panBy(view: PlanView, dx: number, dy: number, bounds: Block | null): PlanView {
  return keepInside({ ...view, eastFt: view.eastFt - dx / view.scale, northFt: view.northFt + dy / view.scale }, bounds)
}

/** `room` is what labels and buttons need around the box, in pixels. */
export function fitBlock(size: { width: number; height: number }, block: Block, bounds: Block | null, room = { x: 34, top: 34, bottom: 34 }): PlanView {
  const wide = Math.max(12, block.east - block.west)
  const tall = Math.max(12, block.north - block.south)
  const scale = Math.min((size.width - room.x * 2) / wide, (size.height - room.top - room.bottom) / tall)
  const center = { eastFt: (block.west + block.east) / 2, northFt: (block.south + block.north) / 2 + (room.top - room.bottom) / 2 / scale }
  return keepInside({ ...center, scale, ...size }, bounds)
}

export function aroundPoints(points: readonly XY[]): Block {
  const [e, n] = [points.map((p) => p.eastFt), points.map((p) => p.northFt)]
  return { west: Math.min(...e), east: Math.max(...e), south: Math.min(...n), north: Math.max(...n) }
}

/** A round length for the scale bar that fits in the given pixels. */
export function scaleBar(scale: number, most = 110) {
  const ft = [5, 10, 20, 25, 50, 100, 200].filter((value) => value * scale <= most).pop() ?? 5
  return { ft, width: ft * scale }
}
