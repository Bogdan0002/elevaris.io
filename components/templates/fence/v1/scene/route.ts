import * as THREE from 'three'
import type { FenceDesign } from '@/lib/fence/design'
import { layoutRoute, type RouteLayout } from '@/lib/fence/layout'
import type { RouteReading } from '@/lib/fence/route'
import { fenceKit, type Joint } from './fence'
import { clearParts, createShapes } from './kit'
import type { Materials } from './materials'

/** Panels are never wider than 8 ft, like the ones on a truck. */
const PANEL = 2.44

export interface BuiltRoute {
  group: THREE.Group
  layout: RouteLayout
  /** Turn this around y to swing the gate, or null without a placed gate. */
  leaf: THREE.Group | null
  dispose: () => void
}

const NONE: Joint = { face: 0, cap: 0, strip: null }

/** The drawn line as a real fence: the same posts, boards and gate as in the showroom, on as many runs as were drawn. */
export function buildRoute(design: FenceDesign, route: RouteReading, materials: Materials): BuiltRoute {
  const group = new THREE.Group()
  // Panel widths differ from line to line. Their shapes go away with this fence instead of piling up.
  const shapes = createShapes()
  const { parts, style, drawGate } = fenceKit(design, shapes, materials)
  const layout = layoutRoute(route, style.post, PANEL)
  const closed = layout.corners.length === layout.runs.length
  const { corner } = style
  let leaf: THREE.Group | null = null

  layout.runs.forEach((run, index) => {
    const frame = new THREE.Matrix4().makeRotationY(run.yaw).setPosition(run.x, 0, run.z)
    parts.frame = frame
    const before = layout.corners[index]
    const after = layout.corners[(index + 1) % layout.corners.length]
    const joint = (turn: number, miter: number, ends: boolean, isLoose: boolean) => (!corner ? NONE : isLoose ? corner.loose : corner.joint(turn, miter, ends))
    const start = joint(before.turn, run.startMiter, false, !closed && index === 0)
    const end = joint(after.turn, run.endMiter, true, !closed && index === layout.runs.length - 1)

    for (const { s, gateSide } of run.posts) style.drawPost(s, gateSide)
    for (const bay of run.bays) {
      const atGate = (s: number) => (run.gate && (Math.abs(s - run.gate.from) < 1e-6 || Math.abs(s - run.gate.to) < 1e-6) ? style.post / 2 : 0)
      const [first, last] = [bay.from < 1e-6, bay.to > run.length - 1e-6]
      style.drawBay(bay.from, bay.to, {
        from: first ? start.face : atGate(bay.from),
        to: last ? end.face : atGate(bay.to),
        capFrom: first ? start.cap : 0,
        capTo: last ? end.cap : 0,
      })
    }
    if (corner) {
      if (start.strip !== null) corner.drawStrip(-start.strip)
      if (end.strip !== null) corner.drawStrip(run.length + end.strip)
    }
    if (run.gate) {
      leaf = drawGate(run.gate)
      const place = new THREE.Group()
      place.applyMatrix4(frame)
      place.add(leaf)
      group.add(place)
    }
  })

  for (const post of layout.corners) {
    parts.frame = new THREE.Matrix4().makeRotationY(post.yaw).setPosition(post.x, 0, post.z)
    if (corner) corner.drawPost()
    else style.drawPost(0)
  }
  parts.build(group)

  return {
    group,
    layout,
    leaf,
    dispose() {
      if (leaf) clearParts(leaf)
      clearParts(group)
      shapes.dispose()
    },
  }
}
