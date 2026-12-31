import * as THREE from 'three'
import { sameDesign, type FenceDesign } from '@/lib/fence/design'
import { clonePose, createEngine, ease, type Limits, type Pose } from './engine'
import { GATE_CENTER, OPEN_ANGLE, buildFence, type BuiltFence } from './fence'
import { buildGarden } from './garden'

/** The showroom: one fence in a garden, seen from a few fixed places. */

export const UPRIGHT = '(orientation: portrait)'

export type ViewId = 'start' | 'front' | 'back' | 'gate' | 'privacy'

interface View extends Pose {
  limits: Limits
}

const EYE = 5.5 * 0.3048
const FOV = 35
/**
 * The pictures are made in two shapes, one for upright screens. A canvas shows the same middle part of its picture
 * that `object-fit: cover` does, so the live view lines up with the picture it replaces.
 */
const FRAMES = { wide: { aspect: 1.5, fov: FOV }, tall: { aspect: 0.78, fov: 45 } }

const frontLimits: View['limits'] = { around: [-40, 58], above: [-3, 30], distance: [2.4, 9.2] }
const backLimits: View['limits'] = { around: [142, 218], above: [-3, 24], distance: [2.2, 4.5] }

const VIEWS: Record<Exclude<ViewId, 'privacy'>, View> = {
  start: { target: new THREE.Vector3(-0.35, 1.13, 0), around: 27, above: 4, distance: 7.2, limits: frontLimits },
  front: { target: new THREE.Vector3(0, 1.0, 0), around: 0, above: 4, distance: 8.2, limits: frontLimits },
  back: { target: new THREE.Vector3(0.3, 0.98, 0), around: 199, above: 7, distance: 4.4, limits: backLimits },
  gate: { target: new THREE.Vector3(GATE_CENTER - 0.05, 0.88, -0.1), around: 24, above: 6, distance: 3.9, limits: frontLimits },
}
/** Upright screens see less of the width, so they look a little further right, where a gate would be. */
const TALL_START: Pose = { target: new THREE.Vector3(0.32, 1.08, 0), around: 25, above: 4, distance: 6.9 }
const PRIVACY = { eye: new THREE.Vector3(-1.0, EYE, 3.3), target: new THREE.Vector3(-0.97, 1.36, -5) }

export interface StageOptions {
  design: FenceDesign
  gateOpen?: boolean
  reducedMotion?: boolean
  onReady?: () => void
  onLost?: () => void
  onMove?: () => void
}

export interface Stage {
  setDesign: (design: FenceDesign) => void
  setGateOpen: (open: boolean) => void
  setView: (view: ViewId) => void
  zoom: (direction: 1 | -1) => void
  /** Draws one finished picture. Used for the request, and by scripts/fence-pictures.mjs for every still on the site. */
  picture: (options: PictureOptions) => HTMLCanvasElement
  dispose: () => void
}

export interface PictureOptions {
  width: number
  height: number
  passes?: number
  design?: FenceDesign
  gateOpen?: boolean
  /** Defaults to the starting view with the gate closed, whatever the visitor is looking at. */
  pose?: { target: [number, number, number]; around: number; above: number; distance: number; fov?: number } | 'privacy'
}

export function createStage(canvas: HTMLCanvasElement, options: StageOptions): Stage {
  const upright = matchMedia(UPRIGHT)
  function fovFor(aspect: number, tall: boolean, fov?: number) {
    const shape = tall ? FRAMES.tall : FRAMES.wide
    const half = Math.tan(THREE.MathUtils.degToRad((fov ?? shape.fov) / 2))
    return THREE.MathUtils.radToDeg(2 * Math.atan(aspect > shape.aspect ? (half * shape.aspect) / aspect : half))
  }

  const engine = createEngine(canvas, {
    reducedMotion: options.reducedMotion,
    onReady: options.onReady,
    onLost: options.onLost,
    onMove: options.onMove,
    fov: (aspect) => fovFor(aspect, upright.matches),
    depth: [0.08, 160],
    shadow: { center: [0, 0.6, -0.4], sun: 8.4, sky: 9.5, away: 22, far: 46 },
  })
  const { scene, shapes, materials } = engine

  // The sunlit house wall lights the back of the fence.
  const bounce = new THREE.DirectionalLight(new THREE.Color(1, 0.86, 0.68), 1.9)
  bounce.position.set(-0.5, 0.35, -5)
  scene.add(bounce)

  const garden = buildGarden(shapes, materials, engine.small)
  scene.add(garden.group)

  // ---- State ----
  let design = options.design
  let open = options.gateOpen ? 1 : 0
  let openTo = open
  let swing: { from: number; to: number; start: number } | null = null
  let fence: BuiltFence = buildFence(design, shapes, materials)
  scene.add(fence.group)
  const startPose = () => (upright.matches ? TALL_START : VIEWS.start)
  const poseOf = (id: Exclude<ViewId, 'privacy'>) => (id === 'start' ? startPose() : VIEWS[id])
  let view: ViewId = 'start'
  let limits = VIEWS.start.limits
  let before: { view: ViewId; pose: Pose } | null = null

  function applyDesign() {
    garden.setPath(design.gate === 'walk')
    if (fence.leaf) fence.leaf.rotation.y = OPEN_ANGLE * ease(open)
  }
  function rebuild(next: FenceDesign) {
    scene.remove(fence.group)
    fence.dispose()
    design = next
    fence = buildFence(design, shapes, materials)
    scene.add(fence.group)
  }
  applyDesign()

  engine.start({
    pose: clonePose(startPose()),
    limits,
    animate(now) {
      if (!swing) return false
      const t = Math.min(1, (now - swing.start) / 1050)
      open = swing.from + (swing.to - swing.from) * t
      if (fence.leaf) fence.leaf.rotation.y = OPEN_ANGLE * ease(open)
      if (t >= 1) swing = null
      return true
    },
    dispose() {
      fence.dispose()
      garden.dispose()
    },
  })

  return {
    setDesign(next) {
      if (engine.dead() || sameDesign(next, design)) return
      engine.hold()
      if (next.gate === 'none' || design.gate === 'none') {
        // A new gate starts closed.
        open = openTo = 0
        swing = null
      }
      rebuild(next)
      applyDesign()
      if (view === 'gate' && design.gate === 'none') {
        view = 'start'
        engine.goTo(startPose(), false, 900)
      }
      engine.change()
    },
    setGateOpen(value) {
      if (engine.dead() || !fence.leaf || openTo === Number(value)) return
      openTo = Number(value)
      if (engine.reduced) {
        engine.hold()
        open = openTo
        applyDesign()
      } else swing = { from: open, to: openTo, start: performance.now() }
      engine.change()
    },
    setView(next) {
      if (engine.dead()) return
      if (next === 'privacy') {
        if (view === 'privacy') return
        before = { view, pose: clonePose(engine.heading ?? engine.pose) }
        engine.stop()
        engine.hold()
        view = 'privacy'
        engine.fixed = PRIVACY
        engine.change()
        return
      }
      const over = limits !== VIEWS[next].limits
      limits = engine.limits = VIEWS[next].limits
      if (view === 'privacy') {
        // Back to exactly where the visitor was, unless they asked for another view.
        engine.hold()
        view = next
        engine.fixed = null
        engine.pose = clonePose(before && next === before.view ? before.pose : poseOf(next))
        before = null
        engine.change()
        return
      }
      view = next
      engine.goTo(poseOf(next), over, over ? 1700 : 900)
    },
    zoom(direction) {
      if (view === 'privacy') return
      engine.zoom(direction)
    },
    picture({ width, height, passes, design: asked, gateOpen = false, pose: from }) {
      const kept = { design, open }
      return engine.picture({
        width,
        height,
        passes,
        arrange() {
          if (asked && !sameDesign(asked, design)) rebuild(asked)
          open = gateOpen ? 1 : 0
          applyDesign()
          if (from === 'privacy') {
            engine.frameFor(width / height, fovFor(width / height, width < height))
            engine.look(PRIVACY.eye, PRIVACY.target)
          } else {
            const at: Pose = from ? { ...from, target: new THREE.Vector3(...from.target) } : width < height ? TALL_START : VIEWS.start
            engine.frameFor(width / height, fovFor(width / height, width < height, from?.fov))
            engine.look(engine.position(at), at.target)
          }
        },
        restore() {
          if (!sameDesign(kept.design, design)) rebuild(kept.design)
          open = kept.open
          applyDesign()
        },
      })
    },
    dispose: engine.dispose,
  }
}
