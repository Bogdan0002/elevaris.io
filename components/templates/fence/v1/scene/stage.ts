import * as THREE from 'three'
import { sameDesign, type FenceDesign, type Look } from '@/lib/fence/design'
import { newGate, type FenceGate } from '@/lib/fence/gates'
import { clonePose, createEngine, ease, type Limits, type Pose } from './engine'
import { FT } from './fence'
import { buildRoute, type BuiltRoute } from './route'
import { buildShowroom, showLine, type ShowLine } from './showroom'

/** The showroom: one design at a home, seen from a few fixed places. */

export const UPRIGHT = '(orientation: portrait)'

/** `privacy` looks at the yard from outside, `privacy-in` looks out from the yard, both from the same height. */
export type ViewId = 'start' | 'front' | 'back' | 'gate' | 'privacy' | 'privacy-in'
type Orbit = Exclude<ViewId, 'privacy' | 'privacy-in'>

/** Eyes of someone about 5 ft 9 in tall. */
export const EYE_FT = 5.4
const EYE = EYE_FT * FT
/**
 * The pictures are made in two shapes, one for upright screens. A canvas shows the same middle part of its picture
 * that `object-fit: cover` does, so the live view lines up with the picture it replaces.
 */
const FRAMES = { wide: { aspect: 1.5, fov: 35 }, tall: { aspect: 0.78, fov: 45 } }

const OUTSIDE: Limits = { around: [-52, 60], above: [-3, 32], distance: [1.5, 11] }
const INSIDE: Limits = { around: [136, 224], above: [-3, 24], distance: [1.4, 4.5] }
const STILL: Record<'privacy' | 'privacy-in', { eye: THREE.Vector3; target: THREE.Vector3 }> = {
  privacy: { eye: new THREE.Vector3(-0.9, EYE, 3.4), target: new THREE.Vector3(-0.62, 1.42, -5) },
  'privacy-in': { eye: new THREE.Vector3(-0.6, EYE, -3.5), target: new THREE.Vector3(-1.2, 1.5, 8) },
}
const spot = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** A design with its gates, wherever those may stand on the real line. */
export interface Shown { design: FenceDesign; gates: readonly FenceGate[] }

const doors = ({ gates }: Shown) => gates.map((gate) => [gate.id, gate.kind, gate.widthFt, gate.hinge, gate.opens, gate.slides, gate.powered].join()).join(';')
const sameLook = (a: Shown, b: Shown) => sameDesign(a.design, b.design) && doors(a) === doors(b)
/** A look from a link or a preset only says what kind of gates there are. */
export const shownLook = (look: Look): Shown => ({ design: look.design, gates: look.gates.map((gate, i) => newGate(`shown-${i}`, gate.kind, gate.widthFt)) })

export interface StageOptions {
  look: Shown
  /** The gate being worked on, when there are several. */
  focus?: string | null
  dusk?: boolean
  reducedMotion?: boolean
  /** Inside a page that scrolls. It also keeps the wide view on an upright phone, like the picture it replaces. */
  page?: boolean
  onReady?: () => void
  onLost?: () => void
  onMove?: () => void
}

export interface PictureOptions {
  width: number
  height: number
  passes?: number
  look?: Shown
  gateOpen?: boolean
  dusk?: boolean
  /** Without any fence, for the before picture. */
  bare?: boolean
  /** Defaults to the starting view, whatever the visitor is looking at. */
  view?: ViewId
  pose?: { target: [number, number, number]; around: number; above: number; distance: number; fov?: number }
}

export type Stage = ReturnType<typeof createStage>

export function createStage(canvas: HTMLCanvasElement, options: StageOptions) {
  const upright = options.page ? { matches: false } : matchMedia(UPRIGHT)
  function fovFor(aspect: number, tall: boolean, fov?: number) {
    const shape = tall ? FRAMES.tall : FRAMES.wide
    const half = Math.tan(THREE.MathUtils.degToRad((fov ?? shape.fov) / 2))
    return THREE.MathUtils.radToDeg(2 * Math.atan(aspect > shape.aspect ? (half * shape.aspect) / aspect : half))
  }

  const engine = createEngine(canvas, {
    reducedMotion: options.reducedMotion,
    page: options.page,
    onReady: options.onReady,
    onLost: options.onLost,
    onMove: options.onMove,
    fov: (aspect) => fovFor(aspect, upright.matches),
    depth: [0.08, 200],
    shadow: { center: [-0.4, 0.6, -0.6], sun: 9.4, sky: 10.5, away: 24, far: 50 },
  })
  const { scene, shapes, materials } = engine

  // The sunlit house wall lights the back of the fence.
  const bounce = new THREE.DirectionalLight(new THREE.Color(1, 0.9, 0.76), 1.5)
  bounce.position.set(-0.5, 0.35, -5)
  scene.add(bounce)
  const room = buildShowroom(shapes, materials, engine.small)
  scene.add(room.group)
  const lamps = new THREE.Group()
  scene.add(lamps)

  // ---- State ----
  let look = options.look
  let focus = options.focus ?? null
  let line: ShowLine = showLine(look.gates, focus)
  let fence: BuiltRoute = buildRoute(look.design, line.route, materials)
  scene.add(fence.group)
  let open = 0
  let openTo = 0
  let swing: { from: number; to: number; start: number } | null = null
  let view: ViewId = 'start'
  let limits = OUTSIDE
  let before: { view: Orbit; pose: Pose } | null = null

  /** The gate in question: the one being worked on, or the only one there is. */
  const doorway = () => {
    const chosen = look.gates.find((gate) => gate.id === focus) ?? look.gates[0]
    return chosen ? (chosen.kind === 'walk' ? line.walk : line.drive) : null
  }
  function poseOf(id: Orbit, tall = upright.matches): Pose {
    const { walk, drive } = line
    if (id === 'back') return { target: spot(0.3, 0.98, 0), around: 199, above: 7, distance: 4.4 }
    if (id === 'gate') {
      const gate = doorway() ?? { x: 1.9, width: 1.22 }
      const wide = Math.max(0, gate.width - 1.3)
      return { target: spot(gate.x - 0.05, 0.92, -0.1), around: gate === drive ? 18 : 24, above: 6, distance: (tall ? 4.1 : 3.9) + wide * (tall ? 1.9 : 1.15) }
    }
    if (drive) {
      // Wide gates stand further left, so the view moves there.
      const middle = walk ? (drive.x - drive.width / 2 + walk.x) / 2 : drive.x + 1.1
      const across = walk ? walk.x - drive.x + drive.width / 2 + 1.6 : drive.width + 3.4
      return { target: spot(middle, 1.12, 0), around: id === 'front' ? 4 : 20, above: 5, distance: Math.min(11, Math.max(7.4, across * (tall ? 1.35 : 0.98))) }
    }
    if (id === 'front') return { target: spot(0, 1, 0), around: 0, above: 4, distance: 8.2 }
    // Upright screens see less of the width, so they look a little further right, where a gate would be.
    return tall ? { target: spot(0.32, 1.12, 0), around: 25, above: 4, distance: 6.9 } : { target: spot(-0.35, 1.2, 0), around: 27, above: 4, distance: 7.3 }
  }

  function applyGates() {
    // One gate at a time: the one being worked on, or all when none is.
    const ids = new Set(focus && fence.gates.some((gate) => gate.id === focus) ? [focus] : fence.gates.map((gate) => gate.id))
    for (const gate of fence.gates) gate.set(ids.has(gate.id) ? ease(open) : 0)
  }
  function light(dusk: boolean) {
    engine.dusk = dusk
    bounce.intensity = dusk ? 0.12 : 1.5
    lamps.clear()
    if (!dusk) return
    const porch = new THREE.PointLight(new THREE.Color(1, 0.68, 0.36), 7, 9, 1.8)
    porch.position.set(0.2, 2.4, -4.2)
    lamps.add(porch)
    if (look.design.light !== 'solar') return
    // A few posts are enough to carry the glow. More lights would only cost time.
    const posts = fence.layout.corners.map(({ x, z }) => ({ x, z }))
    for (const run of fence.layout.runs) for (const { s } of run.posts) posts.push({ x: run.x + Math.cos(run.yaw) * s, z: run.z - Math.sin(run.yaw) * s })
    posts.sort((a, b) => Math.hypot(a.x, a.z * 3) - Math.hypot(b.x, b.z * 3))
    for (const post of posts.slice(0, engine.small ? 4 : 7)) for (const side of [1]) {
      const glow = new THREE.PointLight(new THREE.Color(1, 0.6, 0.26), 1.5, 4.5, 1.9)
      glow.position.set(post.x, look.design.height * FT + 0.16, post.z + side * 0.2)
      lamps.add(glow)
    }
  }
  function rebuild(next: Shown, about = focus) {
    scene.remove(fence.group)
    fence.dispose()
    look = next
    focus = about
    line = showLine(look.gates, focus)
    fence = buildRoute(look.design, line.route, materials)
    scene.add(fence.group)
    room.arrange(line)
    applyGates()
    if (engine.dusk) light(true)
  }
  room.arrange(line)
  if (options.dusk) light(true)

  engine.start({
    pose: poseOf('start'),
    limits,
    animate(now) {
      if (!swing) return false
      const t = Math.min(1, (now - swing.start) / 1250)
      open = swing.from + (swing.to - swing.from) * t
      applyGates()
      if (t >= 1) swing = null
      return true
    },
    dispose() {
      fence.dispose()
      room.dispose()
    },
  })
  const move = (to: number) => {
    openTo = to
    if (engine.reduced) {
      engine.hold()
      open = to
      applyGates()
    } else swing = { from: open, to, start: performance.now() }
    engine.change()
  }
  /** Leaves a view with a fixed eye. Goes back to where the visitor was, unless they asked for another view. */
  function release(next: Orbit) {
    engine.hold()
    view = next
    engine.fixed = null
    limits = engine.limits = next === 'back' ? INSIDE : OUTSIDE
    engine.pose = clonePose(before && next === before.view ? before.pose : poseOf(next))
    before = null
    engine.change()
  }

  return {
    setLook(next: Shown, about: string | null = focus) {
      if (engine.dead() || (sameLook(next, look) && about === focus)) return
      const changed = doors(next) !== doors(look)
      engine.hold()
      const was = [line.drive?.x, line.drive?.width, Boolean(line.walk), focus].join()
      if (!next.gates.length) {
        open = openTo = 0
        swing = null
      }
      rebuild(next, about)
      if (view === 'gate' && !next.gates.length) {
        view = 'start'
        engine.goTo(poseOf('start'), false, 900)
      } else if (changed && (view === 'gate' || view === 'start') && was !== [line.drive?.x, line.drive?.width, Boolean(line.walk), focus].join()) engine.goTo(poseOf(view), false, 900)
      engine.change()
    },
    setGateOpen(value: boolean) {
      if (!engine.dead() && fence.gates.length && openTo !== Number(value)) move(Number(value))
    },
    setDusk(on: boolean) {
      if (engine.dead() || engine.dusk === on) return
      engine.hold()
      light(on)
      engine.change()
    },
    setView(next: ViewId) {
      if (engine.dead() || next === view) return
      if (next === 'privacy' || next === 'privacy-in') {
        if (view !== 'privacy' && view !== 'privacy-in') before = { view, pose: clonePose(engine.heading ?? engine.pose) }
        engine.stop()
        engine.hold()
        view = next
        engine.fixed = STILL[next]
        engine.change()
        return
      }
      if (view === 'privacy' || view === 'privacy-in') return release(next)
      const to = next === 'back' ? INSIDE : OUTSIDE
      const over = limits !== to
      limits = engine.limits = to
      view = next
      engine.goTo(poseOf(next), over, over ? 1700 : 900)
    },
    /** Opens the walk gate and goes through it into the yard. False when there is none. */
    walkThrough(): boolean {
      if (engine.dead() || !line.walk || engine.heading) return false
      if (view === 'privacy' || view === 'privacy-in') release('start')
      const { x } = line.walk
      move(1)
      limits = engine.limits = INSIDE
      view = 'back'
      engine.goTo(poseOf('back'), false, 4600, [spot(x + 0.15, EYE, 3.2), spot(x, EYE, 0.6), spot(x - 0.05, EYE, -1.4), spot(x - 0.7, EYE * 0.97, -3.1)])
      return true
    },
    zoom(direction: 1 | -1) {
      if (view !== 'privacy' && view !== 'privacy-in') engine.zoom(direction)
    },
    picture({ width, height, passes, look: asked, gateOpen = false, dusk = false, bare = false, view: id = 'start', pose }: PictureOptions) {
      const kept = { look, focus, open, dusk: engine.dusk }
      return engine.picture({
        width,
        height,
        passes,
        arrange() {
          if (asked && !sameLook(asked, look)) rebuild(asked, null)
          open = gateOpen ? 1 : 0
          applyGates()
          if (dusk !== engine.dusk) light(dusk)
          fence.group.visible = !bare
          const tall = width < height
          engine.frameFor(width / height, fovFor(width / height, tall, pose?.fov))
          if (id === 'privacy' || id === 'privacy-in') engine.look(STILL[id].eye, STILL[id].target)
          else {
            const at: Pose = pose ? { ...pose, target: spot(...pose.target) } : poseOf(id, tall)
            engine.look(engine.position(at), at.target)
          }
        },
        restore() {
          fence.group.visible = true
          open = kept.open
          if (!sameLook(kept.look, look) || kept.focus !== focus) rebuild(kept.look, kept.focus)
          else applyGates()
          if (kept.dusk !== engine.dusk) light(kept.dusk)
        },
      })
    },
    dispose: engine.dispose,
  }
}
