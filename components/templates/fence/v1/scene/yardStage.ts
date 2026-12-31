import * as THREE from 'three'
import { sameDesign, type FenceDesign } from '@/lib/fence/design'
import { alongRun, gateCanSwing, readRoute, type RouteReading, type Sketch } from '@/lib/fence/route'
import { YARD } from '@/lib/fence/yard'
import { clonePose, createEngine, ease, type Pose } from './engine'
import { FT, OPEN_ANGLE } from './fence'
import { bladeGeometry } from './garden'
import { Parts, clearParts, seeded } from './kit'
import { buildRoute, type BuiltRoute } from './route'
import { at, buildYard, ridgeOf } from './yard'

/** The drawn line in 3D, on the sample yard or, for a real property, on plain grass. */

export type YardView = 'whole' | 'aerial' | 'yard' | 'gate'

/** Where a corner letter or the gate label belongs on the canvas, in pixels. `null` when it is out of sight. */
export interface Mark { id: string; x: number; y: number }

export interface YardStageOptions {
  design: FenceDesign
  sketch: Sketch
  reducedMotion?: boolean
  onReady?: () => void
  onLost?: () => void
  onMove?: () => void
  /** A run was tapped. `null` for a tap beside the fence. */
  onRun?: (id: string | null) => void
  onMarks?: (marks: Mark[]) => void
  onHouse?: (hidden: boolean) => void
}

export interface AerialPicture { width: number; height: number; west: number; east: number; south: number; north: number; passes?: number }

const FOV = 35
const RISE_MS = 800
/** With the camera this high above a tiny angle, roofs barely lean, like on a real aerial photo. */
const PHOTO_HEIGHT = 430

export type YardStage = ReturnType<typeof createYardStage>

export function createYardStage(canvas: HTMLCanvasElement, options: YardStageOptions) {
  const sample = options.sketch.source === 'sample'
  const picture = YARD.picture
  const yardCenter = at((picture.west + picture.east) / 2, (picture.south + picture.north) / 2)

  const engine = createEngine(canvas, {
    reducedMotion: options.reducedMotion,
    onReady: options.onReady,
    onLost: options.onLost,
    onMove: options.onMove,
    onTap: (x, y) => options.onRun?.(runUnder(x, y)),
    fov: () => FOV,
    depth: [0.3, 900],
    shadow: { center: [yardCenter.x, 0.6, yardCenter.z], sun: 38, sky: 40, away: 80, far: 170 },
    farSky: 9,
    pan(target) {
      const box = reach()
      target.x = Math.min(box.max.x + 6, Math.max(box.min.x - 6, target.x))
      target.z = Math.min(box.max.z + 6, Math.max(box.min.z - 6, target.z))
    },
  })
  const { scene, camera, shapes, materials } = engine
  const yard = buildYard(shapes, materials, engine.small, sample ? 'sample' : 'neutral')
  scene.add(yard.group)
  const haze = new THREE.Fog(new THREE.Color(0.66, 0.74, 0.8), 55, 330)
  scene.fog = haze

  // ---- State ----
  let design = options.design
  let sketch = options.sketch
  let route = readRoute(sketch)
  let fence: BuiltRoute | null = null
  let open = 0
  let openTo = 0
  let swing: { from: number; to: number; start: number } | null = null
  let rise: { start: number } | null = null
  let hidden = false
  let shown = false

  const grass = new THREE.Group()
  scene.add(grass)
  const blade = shapes.once('blade', () => bladeGeometry())
  const accent = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.52, 0.06) })
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, 1), accent)
  strip.visible = false
  scene.add(strip)
  let active: string | null = null

  const height = () => design.height * FT
  const spots = (): THREE.Vector3[] => route.points.map(({ point }) => new THREE.Vector3(point.eastFt * FT, 0, -point.northFt * FT))
  function reach() {
    const box = new THREE.Box3()
    spots().forEach((spot) => box.expandByPoint(spot))
    if (box.isEmpty()) box.set(new THREE.Vector3(0, 0, -18), new THREE.Vector3(24, 0, 0))
    return box
  }

  function build() {
    if (fence) {
      scene.remove(fence.group)
      fence.dispose()
    }
    fence = route.runs.length ? buildRoute(design, route, materials) : null
    if (fence) scene.add(fence.group)
    if (!sample) {
      const middle = reach().getCenter(new THREE.Vector3())
      engine.aim(middle.x, middle.z)
    }
    applyGate()
  }
  function applyGate() {
    if (fence?.leaf) fence.leaf.rotation.y = OPEN_ANGLE * ease(open)
  }
  const canSwing = () => gateCanSwing(route, sample ? YARD.house : null)

  /** Real blades along the foot of the fence and wherever Yard view looks from. Further out the ground is enough. */
  function mow() {
    clearParts(grass)
    if (!route.runs.length) return
    const random = seeded(77)
    const between = (from: number, to: number) => from + random() * (to - from)
    const blades = new Parts()
    const paved = (east: number, north: number) => sample && ((north < 0.4 && north > YARD.house.south && east > YARD.house.west && east < YARD.house.east) || (east > YARD.patio.west && east < YARD.patio.east && north < YARD.patio.north && north > 0) || north < YARD.street.north + 8)
    const put = (x: number, z: number) => {
      if (paved(x / FT, -z / FT)) return
      const light = between(0.7, 1.4)
      const dry = random() < 0.07 ? 0.5 : random() * 0.12
      blades.add(blade, materials.setting.blade(), {
        x, z, y: -0.004,
        yaw: random() * Math.PI * 2,
        pitch: between(-0.1, 0.62),
        scale: [between(1, 1.7) * (engine.small ? 1.7 : 1.15), between(0.5, 1.05), 1],
        tint: new THREE.Color((0.128 + dry * 0.17) * light, (0.192 + dry * 0.07) * light, 0.056 * light),
      })
    }
    const total = engine.small ? 15000 : 60000
    for (const run of route.runs) {
      const count = Math.round((total * 0.55 * run.lengthFt) / route.totalFt)
      for (let i = 0; i < count; i++) {
        const spot = alongRun(run, random() * run.lengthFt)
        const [nx, nz] = [(run.to.northFt - run.from.northFt) / run.lengthFt, (run.to.eastFt - run.from.eastFt) / run.lengthFt]
        const away = between(-1, 1) * Math.pow(random(), 0.7) * 1.1
        put(spot.eastFt * FT + nx * away, -spot.northFt * FT + nz * away)
      }
    }
    const from = poseOf('yard')
    const [eye, target] = [engine.position(from), from.target]
    for (let i = 0; i < total * 0.45; i++) {
      const t = Math.sqrt(random()) * 0.92
      const wide = 1.4 + t * 7
      const dir = new THREE.Vector3().subVectors(target, eye).setY(0)
      const along = eye.clone().addScaledVector(dir, 0.12 + t * 0.9)
      const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(between(-1, 1) * wide)
      // Thins out towards the edges, so the patch never shows its shape.
      if (random() < Math.pow(Math.abs(side.length() / wide), 2.4) || random() < t * t * 0.7) continue
      put(along.x + side.x, along.z + side.z)
    }
    blades.build(grass, { cast: false })
  }

  // ---- Views ----
  /** Every corner, on the ground and at the top of its post. */
  function outline() {
    return spots().flatMap((spot) => [spot, spot.clone().setY(height())])
  }
  /** The nearest distance from which all of it is in the picture, and the target that centers it. */
  function fit(around: number, above: number, room = 0.84, shape?: number): Pose {
    const points = outline()
    const box = reach()
    const pose: Pose = { target: box.getCenter(new THREE.Vector3()), around, above, distance: 30 }
    pose.target.y = above > 80 ? 0 : 0.6
    const aspect = shape ?? (canvas.clientWidth && canvas.clientHeight ? canvas.clientWidth / canvas.clientHeight : 1)
    const probe = new THREE.PerspectiveCamera(FOV, aspect, 0.3, 900)
    let [near, far] = [5, 160]
    for (let i = 0; i < 26; i++) {
      pose.distance = (near + far) / 2
      let edges = [1, -1, 1, -1]
      for (let again = 0; again < 3; again++) {
        probe.position.copy(engine.position(pose))
        probe.lookAt(pose.target)
        probe.updateMatrixWorld()
        edges = [Infinity, -Infinity, Infinity, -Infinity]
        for (const point of points) {
          const seen = point.clone().project(probe)
          edges = [Math.min(edges[0], seen.x), Math.max(edges[1], seen.x), Math.min(edges[2], seen.y), Math.max(edges[3], seen.y)]
        }
        // Shift the target so the outline sits in the middle.
        const [dx, dy] = [(edges[0] + edges[1]) / 2, (edges[2] + edges[3]) / 2]
        const half = pose.distance * Math.tan((FOV * Math.PI) / 360)
        const a = (around * Math.PI) / 180
        const deep = (dy * half) / Math.max(0.4, Math.sin((above * Math.PI) / 180))
        pose.target.x += Math.cos(a) * dx * half * aspect - Math.sin(a) * deep
        pose.target.z += -Math.sin(a) * dx * half * aspect - Math.cos(a) * deep
      }
      const size = Math.max(edges[1] - edges[0], edges[3] - edges[2]) / 2
      if (size > room || !Number.isFinite(size)) near = pose.distance
      else far = pose.distance
    }
    pose.distance = Math.max(9, far)
    return pose
  }

  /** Which way a run's good side faces, as a camera direction in degrees. */
  function outwards(run: RouteReading['runs'][number]) {
    const side = route.outside === 'right' ? 1 : -1
    const [east, north] = [side * (run.to.northFt - run.from.northFt), side * -(run.to.eastFt - run.from.eastFt)]
    return (Math.atan2(east, -north) * 180) / Math.PI
  }

  function poseOf(view: YardView): Pose {
    if (view === 'aerial' || !route.runs.length) return fit(0, 89.9, 0.8)
    if (view === 'gate' && route.gate) {
      const spot = alongRun(route.gate.run, route.gate.centerFt)
      const { x, z } = at(spot.eastFt, spot.northFt)
      return { target: new THREE.Vector3(x, height() * 0.5, z), around: outwards(route.gate.run) + 26, above: 7, distance: aspectFor(5.4) }
    }
    if (view === 'yard') {
      const aspect = canvas.clientWidth && canvas.clientHeight ? canvas.clientWidth / canvas.clientHeight : 1
      const corner = bestCorner()
      if (corner) {
        const distance = Math.min(15, Math.max(6, corner.reach * FT * 0.72))
        const { x, z } = at(corner.eastFt, corner.northFt)
        const a = (corner.around * Math.PI) / 180
        // A little in front of the corner, so both runs open up to the sides.
        return { target: new THREE.Vector3(x + Math.sin(a) * 1.5, height() * (aspect < 1 ? 0.35 : 0.5), z + Math.cos(a) * 1.5), around: corner.around + 6, above: 6, distance }
      }
      const run = route.runs.reduce((best, item) => (item.lengthFt > best.lengthFt ? item : best))
      const spot = alongRun(run, run.lengthFt * (run.lengthFt > 30 ? 0.3 : 0.5))
      const { x, z } = at(spot.eastFt, spot.northFt)
      return { target: new THREE.Vector3(x, height() * 0.5, z), around: outwards(run) + 180 - 24, above: 5, distance: Math.min(12, Math.max(6, run.lengthFt * FT * 0.6)) }
    }
    return fit(sample ? -50 : bestSide(), 34)
  }
  /** The corner worth standing in front of: two long runs with the yard between them, the one with the gate if possible. */
  function bestCorner() {
    let best: { eastFt: number; northFt: number; around: number; reach: number; score: number } | null = null
    route.runs.forEach((run, i) => {
      const next = route.runs[i + 1] ?? (sketch.closed ? route.runs[0] : undefined)
      if (!next || next === run) return
      const [a, b] = [{ e: run.from.eastFt - run.to.eastFt, n: run.from.northFt - run.to.northFt }, { e: next.to.eastFt - next.from.eastFt, n: next.to.northFt - next.from.northFt }]
      const turn = a.e * b.n - a.n * b.e
      const angle = Math.abs(Math.atan2(turn, a.e * b.e + a.n * b.n))
      // Only corners that point outwards have the yard between their runs.
      if ((route.outside === 'left' ? turn : -turn) < 0 || angle < 0.7 || angle > 2.5) return
      const [east, north] = [a.e / run.lengthFt + b.e / next.lengthFt, a.n / run.lengthFt + b.n / next.lengthFt]
      const reach = Math.min(run.lengthFt, next.lengthFt)
      const score = reach * (route.gate && (route.gate.run === run || route.gate.run === next) ? 1.6 : 1)
      if (!best || score > best.score) best = { eastFt: run.to.eastFt, northFt: run.to.northFt, around: (Math.atan2(east, -north) * 180) / Math.PI, reach, score }
    })
    return best as { eastFt: number; northFt: number; around: number; reach: number } | null
  }
  const aspectFor = (distance: number) => distance * Math.max(1, 1.05 / (canvas.clientWidth && canvas.clientHeight ? canvas.clientWidth / canvas.clientHeight : 1))
  function bestSide() {
    const run = route.runs.reduce((best, item) => (item.lengthFt > best.lengthFt ? item : best))
    return outwards(run) - 32
  }

  // ---- The house steps aside when it hides the fence ----
  const houseBox = new THREE.Box3(
    new THREE.Vector3(at(YARD.house.west, 0).x - 0.5, 0, at(0, YARD.house.north).z - 0.5),
    new THREE.Vector3(at(YARD.house.east, 0).x + 0.5, (ridgeOf(YARD.house) + 3) / 2, at(0, YARD.house.south).z + 0.5),
  )
  const ray = new THREE.Ray()
  const hit = new THREE.Vector3()
  function covered() {
    let [behind, seen] = [0, 0]
    for (const run of route.runs) for (let s = 1.5; s < run.lengthFt; s += 4) {
      const spot = alongRun(run, s)
      const point = new THREE.Vector3(spot.eastFt * FT, height() * 0.6, -spot.northFt * FT)
      const view = point.clone().project(camera)
      if (Math.abs(view.x) > 1.05 || Math.abs(view.y) > 1.05 || view.z > 1) continue
      seen++
      ray.origin.copy(camera.position)
      ray.direction.subVectors(point, camera.position).normalize()
      if (ray.intersectBox(houseBox, hit) && hit.distanceTo(camera.position) < point.distanceTo(camera.position)) behind++
    }
    return seen ? behind / seen : 0
  }
  function checkHouse() {
    if (!sample || !route.runs.length) return
    const inside = houseBox.containsPoint(camera.position)
    const share = inside ? 1 : covered()
    const next = hidden ? share > 0.12 : share > 0.24
    if (next === hidden) return
    hidden = next
    engine.hold()
    yard.house.visible = !hidden
    options.onHouse?.(hidden)
  }

  // ---- Tapping a run ----
  function runUnder(x: number, y: number): string | null {
    const caster = new THREE.Raycaster()
    caster.setFromCamera(new THREE.Vector2((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2), camera)
    let best: { id: string; distance: number } | null = null
    for (const run of route.runs) {
      const [a, b] = [at(run.from.eastFt, run.from.northFt), at(run.to.eastFt, run.to.northFt)]
      const wall = new THREE.Plane().setFromCoplanarPoints(new THREE.Vector3(a.x, 0, a.z), new THREE.Vector3(b.x, 0, b.z), new THREE.Vector3(a.x, 1, a.z))
      const point = caster.ray.intersectPlane(wall, new THREE.Vector3())
      const along = point && ((point.x - a.x) * (b.x - a.x) + (point.z - a.z) * (b.z - a.z)) / (run.lengthFt * FT)
      const onWall = point && along! >= 0 && along! <= run.lengthFt * FT && point.y > -0.4 && point.y < height() + 0.4
      // From above there is hardly any wall to hit, so the ground next to it counts too.
      const ground = caster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -height() / 2), new THREE.Vector3())
      let found = onWall ? point : null
      if (!found && ground) {
        const t = Math.min(1, Math.max(0, ((ground.x - a.x) * (b.x - a.x) + (ground.z - a.z) * (b.z - a.z)) / (run.lengthFt * FT) ** 2))
        const gap = Math.hypot(ground.x - a.x - (b.x - a.x) * t, ground.z - a.z - (b.z - a.z) * t)
        if (gap < Math.max(0.7, camera.position.distanceTo(ground) * 0.022)) found = ground
      }
      if (!found) continue
      const distance = found.distanceTo(camera.position)
      if (!best || distance < best.distance) best = { id: run.id, distance }
    }
    return best?.id ?? null
  }

  function showActive() {
    const run = route.runs.find((item) => item.id === active)
    strip.visible = Boolean(run)
    if (!run) return
    const middle = alongRun(run, run.lengthFt / 2)
    const { x, z } = at(middle.eastFt, middle.northFt)
    strip.position.set(x, 0.02, z)
    strip.rotation.y = Math.atan2(run.to.northFt - run.from.northFt, run.to.eastFt - run.from.eastFt)
    strip.scale.set(run.lengthFt * FT, 1, 0.62)
  }

  function sendMarks() {
    checkHouse()
    if (!options.onMarks) return
    const marks: Mark[] = []
    const place = (id: string, spot: THREE.Vector3) => {
      const seen = spot.project(camera)
      if (seen.z < 1 && Math.abs(seen.x) < 1.1 && Math.abs(seen.y) < 1.1) marks.push({ id, x: ((seen.x + 1) / 2) * canvas.clientWidth, y: ((1 - seen.y) / 2) * canvas.clientHeight })
    }
    // Up close the letters would float in front of fences they stand behind.
    if (camera.position.y > 4.5) route.points.forEach(({ point }) => place(point.id, new THREE.Vector3(point.eastFt * FT, height() + 0.3, -point.northFt * FT)))
    options.onMarks(marks)
  }

  build()
  engine.start({
    pose: poseOf('whole'),
    limits: { around: [-Infinity, Infinity], above: [3, 89.9], distance: [3.2, 120] },
    animate(now) {
      let moving = false
      if (swing) {
        const t = Math.min(1, (now - swing.start) / 1050)
        open = swing.from + (swing.to - swing.from) * t
        applyGate()
        if (t >= 1) swing = null
        moving = true
      }
      if (rise && fence) {
        const t = Math.min(1, (now - rise.start) / RISE_MS)
        // Out of the ground, quickly at first.
        fence.group.position.y = -(height() + 0.2) * Math.pow(1 - t, 2.4)
        if (t >= 1) rise = null
        moving = true
      }
      return moving
    },
    onFrame: sendMarks,
    dispose() {
      fence?.dispose()
      clearParts(grass)
      strip.geometry.dispose()
      accent.dispose()
      yard.dispose()
    },
  })
  // The blades can wait until the visitor has something to look at.
  let grown = ''
  function grow() {
    const key = route.runs.map((run) => `${run.from.eastFt},${run.from.northFt},${run.to.eastFt},${run.to.northFt}`).join(';')
    if (key === grown) return
    grown = key
    mow()
  }

  return {
    /** The first look: straight down like the drawing, then over to the side while the fence comes up. */
    arrive(from: { eastFt: number; northFt: number; scale: number } | null) {
      if (engine.dead()) return
      grow()
      const whole = poseOf('whole')
      if (shown || engine.reduced || !from) {
        if (!shown) engine.pose = whole
        shown = true
        engine.change()
        return
      }
      shown = true
      const { x, z } = at(from.eastFt, from.northFt)
      const distance = canvas.clientHeight / (2 * Math.tan((FOV * Math.PI) / 360) * (from.scale / FT))
      engine.pose = { target: new THREE.Vector3(x, 0, z), around: 0, above: 89.9, distance: Math.min(120, distance) }
      if (fence) fence.group.position.y = -(height() + 0.2)
      rise = { start: performance.now() + 120 }
      engine.goTo(whole, false, RISE_MS + 50)
    },
    setDesign(next: FenceDesign) {
      if (engine.dead() || sameDesign(next, design)) return
      engine.hold()
      design = next
      build()
      engine.change()
    },
    /** A line that can't be built keeps the last good one standing. */
    setSketch(next: Sketch) {
      const reading = readRoute(next)
      if (engine.dead() || next === sketch || (!reading.ok && reading.runs.length)) return
      engine.hold()
      sketch = next
      route = reading
      if (!canSwing()) {
        open = openTo = 0
        swing = null
      }
      build()
      showActive()
      if (shown) grow()
      engine.change()
    },
    setActive(run: string | null) {
      if (active === run) return
      active = run
      showActive()
      engine.change()
    },
    canSwing,
    setGateOpen(value: boolean) {
      if (engine.dead() || !fence?.leaf || openTo === Number(value) || (value && !canSwing())) return
      openTo = Number(value)
      if (engine.reduced) {
        engine.hold()
        open = openTo
        applyGate()
      } else swing = { from: open, to: openTo, start: performance.now() }
      engine.change()
    },
    view(id: YardView) {
      if (engine.dead()) return
      const to = poseOf(id)
      // The short way round.
      const from = engine.pose
      to.around = from.around + ((((to.around - from.around) % 360) + 540) % 360) - 180
      if (engine.pose.above > 89) to.around = ((to.around + 180) % 360 + 360) % 360 - 180
      engine.goTo(to, false, 850)
    },
    zoom: engine.zoom,
    /** A camera position of choice, to look at joints and hardware up close. */
    look(eastFt: number, northFt: number, around: number, above: number, distance: number) {
      const { x, z } = at(eastFt, northFt)
      engine.goTo({ target: new THREE.Vector3(x, height() * 0.6, z), around, above, distance }, true, 1)
    },
    /** Numbers for the checks: where the opening and the posts really are, in feet. */
    measure() {
      const run = fence?.layout.runs.find((item) => item.gate)
      const spot = (s: number) => run && { eastFt: (run.x + Math.cos(run.yaw) * s) / FT, northFt: -(run.z - Math.sin(run.yaw) * s) / FT }
      return {
        gate: run ? { a: spot(run.gate!.from), b: spot(run.gate!.to), leaf: Boolean(fence?.leaf) } : null,
        posts: fence ? fence.layout.corners.length + fence.layout.runs.reduce((sum, item) => sum + item.posts.length, 0) : 0,
        bays: fence ? fence.layout.runs.map((item) => item.bays.length) : [],
        houseHidden: hidden,
        pose: clonePose(engine.pose),
      }
    },
    /** For the request: always the whole line, whatever the visitor was looking at. */
    picture(size: { width: number; height: number; passes?: number }) {
      const kept = { house: yard.house.visible, strip: strip.visible }
      return engine.picture({
        ...size,
        arrange() {
          strip.visible = false
          engine.frameFor(size.width / size.height)
          const pose = fit(sample ? -50 : bestSide(), 34, 0.88, size.width / size.height)
          engine.look(engine.position(pose), pose.target)
          yard.house.visible = sample && covered() <= 0.24
        },
        restore() {
          strip.visible = kept.strip
          yard.house.visible = kept.house
        },
      })
    },
    /** The sample yard from straight above, without a fence. The flat drawing uses it as its background. */
    aerial({ width, height: tall, passes, ...block }: AerialPicture) {
      const deep = (block.north - block.south) * FT
      const kept = [haze.near, haze.far]
      return engine.picture({
        width,
        height: tall,
        passes,
        arrange() {
          if (fence) fence.group.visible = false
          grass.visible = strip.visible = false
          yard.house.visible = true
          ;[haze.near, haze.far] = [5000, 6000]
          // From this high up the near end has to come along, or close surfaces flicker.
          camera.near = PHOTO_HEIGHT - 40
          engine.frameFor(width / tall, (2 * Math.atan(deep / 2 / PHOTO_HEIGHT) * 180) / Math.PI)
          const middle = at((block.west + block.east) / 2, (block.south + block.north) / 2)
          engine.look(new THREE.Vector3(middle.x, PHOTO_HEIGHT, middle.z + 0.01), new THREE.Vector3(middle.x, 0, middle.z))
        },
        restore() {
          if (fence) fence.group.visible = true
          grass.visible = true
          camera.near = 0.3
          camera.updateProjectionMatrix()
          yard.house.visible = !hidden
          ;[haze.near, haze.far] = kept
          showActive()
        },
      })
    },
    dispose: engine.dispose,
  }
}
