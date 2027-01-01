import { gateRange, type Sketch, type XY } from './route'

/**
 * Ready-made layouts and where they stand on a property. A layout is drawn in a frame of its own with the house side at
 * the bottom, so moving or turning it never changes a length, a gate or a price. No map and no pixels in here.
 */

export type ShapeId = 'backyard' | 'straight' | 'corner' | 'rectangle'
export const SHAPES: Record<ShapeId, { label: string; text: string; deep: boolean; closed: boolean }> = {
  backyard: { label: 'Backyard', text: 'Two sides and the back', deep: true, closed: false },
  straight: { label: 'One side', text: 'A single straight run', deep: false, closed: false },
  corner: { label: 'L-shape', text: 'One side and the back', deep: true, closed: false },
  rectangle: { label: 'All around', text: 'A closed rectangle', deep: true, closed: true },
}
export const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[]
export const SIZE_FT = { least: 8, most: 300 }
export const sizeOf = (value: number, before: number) => (Number.isFinite(value) ? Math.min(SIZE_FT.most, Math.max(SIZE_FT.least, Math.round(value * 2) / 2)) : before)

/** The corners of a layout around the middle of its house side. The back is up. */
export function shapePoints(shape: ShapeId, wideFt: number, deepFt: number): XY[] {
  const [w, d] = [wideFt / 2, deepFt]
  const [a, b, c, e] = [[-w, 0], [-w, d], [w, d], [w, 0]].map(([eastFt, northFt]) => ({ eastFt, northFt }))
  if (shape === 'straight') return [a, e]
  return shape === 'corner' ? [a, b, c] : [a, b, c, e]
}

/** The middle of a gate at a share of a run, 0 to 1, kept clear of the posts. Null when it doesn't fit. */
export function gateSpot(lengthFt: number, widthFt: number, share: number): number | null {
  const range = gateRange(lengthFt, widthFt)
  return range && Math.min(range[1], Math.max(range[0], lengthFt * share))
}

/** Where a layout stands: the middle of its house side in feet from the property's fixed spot, and its turn, counterclockwise. */
export interface Pose { eastFt: number; northFt: number; turn: number }
export const HOME_POSE: Pose = { eastFt: 0, northFt: 0, turn: 0 }

export function placeAt(pose: Pose, at: XY): XY {
  const [c, s] = [Math.cos((pose.turn * Math.PI) / 180), Math.sin((pose.turn * Math.PI) / 180)]
  return { eastFt: pose.eastFt + at.eastFt * c - at.northFt * s, northFt: pose.northFt + at.eastFt * s + at.northFt * c }
}
export const placeSketch = (sketch: Sketch, pose: Pose): Sketch => ({ ...sketch, points: sketch.points.map((point) => ({ id: point.id, ...placeAt(pose, point) })) })

/** One step of `feet` as seen on screen, when the camera looks along `heading`: right and away from the viewer. */
export function nudged(pose: Pose, right: number, away: number, heading: number): Pose {
  const [c, s] = [Math.cos((heading * Math.PI) / 180), Math.sin((heading * Math.PI) / 180)]
  return { ...pose, eastFt: pose.eastFt + right * c + away * s, northFt: pose.northFt - right * s + away * c }
}
/** Turns a layout so its back points at `at`. Unchanged when that is the spot it stands on. */
export function facing(pose: Pose, at: XY): Pose {
  const [east, north] = [at.eastFt - pose.eastFt, at.northFt - pose.northFt]
  return Math.hypot(east, north) < 1 ? pose : turned({ ...pose, turn: 0 }, (Math.atan2(north, east) * 180) / Math.PI - 90)
}
export const turned = (pose: Pose, by: number): Pose => ({ ...pose, turn: (((pose.turn + by) % 360) + 360) % 360 })

/** Which ready-made layout a line still is, and its size. Null once a corner was moved by hand. */
export function shapeOf({ points, closed }: Pick<Sketch, 'points' | 'closed'>): { shape: ShapeId; wideFt: number; deepFt: number } | null {
  if (points.length < 2) return null
  const span = (values: number[]) => Math.max(...values) - Math.min(...values)
  const [wideFt, deepFt] = [span(points.map((at) => at.eastFt)), span(points.map((at) => at.northFt))]
  const shape = SHAPE_IDS.find((id) => {
    const wanted = shapePoints(id, wideFt, deepFt)
    return SHAPES[id].closed === closed && wanted.length === points.length && wanted.every((at, i) => Math.hypot(at.eastFt - points[i].eastFt, at.northFt - points[i].northFt) < 0.01)
  })
  return shape ? { shape, wideFt, deepFt } : null
}
