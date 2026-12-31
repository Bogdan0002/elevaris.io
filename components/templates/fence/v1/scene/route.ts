import * as THREE from 'three'
import { STYLES } from '@/lib/fence/catalog'
import type { FenceDesign } from '@/lib/fence/design'
import { layoutRoute, type Ground, type RouteLayout } from '@/lib/fence/layout'
import type { RouteReading } from '@/lib/fence/route'
import { FT, fenceKit, type BuiltGate, type Joint } from './fence'
import { clearParts, createShapes } from './kit'
import type { Materials } from './materials'

export interface BuiltRoute {
  group: THREE.Group
  layout: RouteLayout
  gates: BuiltGate[]
  dispose: () => void
}

const NONE: Joint = { face: 0, cap: 0, strip: null }
const level: Ground = () => 0

/**
 * A drawn line as a real fence. The showroom, the yard and every picture come from here.
 *
 * On a slope the posts stay upright and start at the ground. Panels either lean with the ground or step down level,
 * whichever the style allows. A gate always hangs level, clear of the higher side.
 */
export function buildRoute(design: FenceDesign, route: RouteReading, materials: Materials, ground: Ground = level): BuiltRoute {
  const group = new THREE.Group()
  // Panel widths differ from line to line. Their shapes go away with this fence instead of piling up.
  const shapes = createShapes()
  const kit = fenceKit(design, shapes, materials)
  const { parts, style } = kit
  const layout = layoutRoute(route, style.post, STYLES[design.style].bayFt * FT)
  const { corner } = style
  const gates: BuiltGate[] = []
  /** How high the fence stands at each corner post. */
  const corners = layout.corners.map(({ x, z }) => ground(x, z))

  layout.runs.forEach((run) => {
    const flat = new THREE.Matrix4().makeRotationY(run.yaw).setPosition(run.x, 0, run.z)
    const lifted = (y: number) => new THREE.Matrix4().makeTranslation(0, y, 0).multiply(flat)
    const under = (s: number) => ground(run.x + Math.cos(run.yaw) * s, run.z - Math.sin(run.yaw) * s)
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-6
    /** What each post has to reach up to. */
    const tops: { s: number; y: number }[] = []
    const topAt = (s: number, least: number) => tops.reduce((y, top) => (near(top.s, s) ? Math.max(y, top.y) : y), least)
    const [before, after] = [layout.corners[run.startCorner], layout.corners[run.endCorner]]
    const start = !corner ? NONE : before.loose ? corner.loose : corner.joint(before.turn, run.startMiter, false)
    const end = !corner ? NONE : after.loose ? corner.loose : corner.joint(after.turn, run.endMiter, true)
    const atGate = (s: number) => (run.gates.some((gate) => near(s, gate.from) || near(s, gate.to)) ? style.post / 2 : 0)

    for (const bay of run.bays) {
      const [low, high] = [under(bay.from), under(bay.to)]
      if (kit.slope === 'rack') {
        const lean = (high - low) / (bay.to - bay.from)
        parts.frame = lifted(low - lean * bay.from).multiply(new THREE.Matrix4().set(1, 0, 0, 0, lean, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1))
      } else {
        const y = Math.max(low, high)
        parts.frame = lifted(y)
        tops.push({ s: bay.from, y }, { s: bay.to, y })
      }
      const [first, last] = [bay.from < 1e-6, bay.to > run.length - 1e-6]
      style.drawBay(bay.from, bay.to, {
        from: first ? start.face : atGate(bay.from),
        to: last ? end.face : atGate(bay.to),
        capFrom: first ? start.cap : 0,
        capTo: last ? end.cap : 0,
      })
    }
    for (const opening of run.gates) {
      const y = Math.max(under(opening.from), under(opening.to), under((opening.from + opening.to) / 2))
      tops.push({ s: opening.from, y }, { s: opening.to, y })
      parts.frame = lifted(y)
      const gate = kit.drawGate(opening)
      const place = new THREE.Group()
      place.applyMatrix4(parts.frame)
      place.add(gate.group)
      group.add(place)
      gates.push(gate)
    }
    for (const { s, gateSide } of run.posts) {
      const y = under(s)
      parts.frame = lifted(y)
      style.drawPost(s, gateSide, topAt(s, y) - y)
    }
    corners[run.startCorner] = topAt(0, corners[run.startCorner])
    corners[run.endCorner] = topAt(run.length, corners[run.endCorner])
    if (corner?.drawStrip) {
      for (const [joint, at, s] of [[start, 0, -(start.strip ?? 0)], [end, run.length, run.length + (end.strip ?? 0)]] as const) {
        if (joint.strip === null) continue
        parts.frame = lifted(topAt(at, under(at)))
        corner.drawStrip(s)
      }
    }
  })

  layout.corners.forEach((post, i) => {
    const y = ground(post.x, post.z)
    parts.frame = new THREE.Matrix4().makeRotationY(post.yaw).setPosition(post.x, y, post.z)
    if (corner) corner.drawPost(corners[i] - y)
    else style.drawPost(0, undefined, corners[i] - y)
  })
  parts.build(group)

  return {
    group,
    layout,
    gates,
    dispose() {
      gates.forEach((gate) => gate.dispose())
      clearParts(group)
      shapes.dispose()
    },
  }
}
