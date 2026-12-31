import type { Camera, CameraId } from './types'
import { placeAt, type Pose } from '../placement'
import { aroundPoints } from '../view'
import { alongRun, inward, type RouteReading } from '../route'

/** Where each view stands, worked out from the layout alone. `route` is in the layout's own frame, `pose` says where that is. */
export function cameraFor(id: CameraId, route: RouteReading, pose: Pose, upright: boolean): Camera {
  const points = route.points.map(({ point }) => point)
  const box = points.length ? aroundPoints(points) : { west: -30, east: 30, south: 0, north: 40 }
  const middle = { eastFt: (box.west + box.east) / 2, northFt: (box.south + box.north) / 2 }
  const span = Math.max(40, Math.hypot(box.east - box.west, box.north - box.south))
  // On an upright phone the width is what runs out first.
  const far = upright ? 1.75 : 1
  // Looking from the back towards the house shows the most fence.
  const back = -pose.turn
  const [east, north] = [pose.eastFt, pose.northFt]
  const compass = (degrees: number) => ((degrees % 360) + 360) % 360
  switch (id) {
    case 'satellite': return { at: placeAt(pose, middle), up: 0, range: span * 2.6 * far, tilt: 0, heading: 0 }
    case 'aerial': return { at: placeAt(pose, middle), up: 0, range: span * 3.4 * far, tilt: 48, heading: compass(back + 28) }
    case 'angled': return { at: placeAt(pose, middle), up: 3, range: span * 1.75 * far, tilt: 64, heading: compass(back + 28) }
    case 'detail': {
      const gate = route.gates[0]
      const run = gate?.run ?? route.runs.reduce<typeof route.runs[number] | null>((best, item) => (best && best.lengthFt >= item.lengthFt ? best : item), null)
      if (!run) return { at: { eastFt: east, northFt: north }, up: 3, range: 40, tilt: 74, heading: compass(back) }
      const into = inward(run, route.outside)
      // From outside, a little to the side, so posts and boards have depth.
      const heading = (Math.atan2(into.eastFt, into.northFt) * 180) / Math.PI - pose.turn + 24
      return { at: placeAt(pose, alongRun(run, gate?.centerFt ?? run.lengthFt / 2)), up: 3, range: 27 * (upright ? 1.35 : 1), tilt: 77, heading: compass(heading) }
    }
    case 'yard': {
      // From the house towards the far fence, a little above head height. Lower, the picture of the surroundings falls apart.
      const deep = box.north - box.south
      const target = deep > 10 ? { eastFt: middle.eastFt, northFt: box.south + deep * 0.8 } : middle
      return { at: placeAt(pose, target), up: 3.5, range: Math.max(28, deep * 0.72), tilt: 80, heading: compass(back + (deep > 10 ? 8 : 200)) }
    }
  }
}