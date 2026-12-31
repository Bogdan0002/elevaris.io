import * as THREE from 'three'
import { sameDesign, type FenceDesign } from '@/lib/fence/design'
import { SAMPLE_PROPERTY, type Property } from '@/lib/fence/property'
import { alongRun, gateNotes, insideRing, readRoute, type Run, type Sketch, type XY } from '@/lib/fence/route'
import { YARD } from '@/lib/fence/yard'
import { clonePose, createEngine, ease, type Pose } from './engine'
import { FT } from './fence'
import { clearParts } from './kit'
import { mow } from './lawn'
import { buildRoute, type BuiltRoute } from './route'
import { SAMPLE_HOUSE, at, buildYard } from './yard'

/** The drawn line in 3D, on the invented sample yard or on what is known about a real lot. */

export type YardView = 'whole' | 'aerial' | 'yard' | 'gate'

/** Where a corner letter or a length belongs on the canvas, in pixels. Corners go by their point, lengths by their run. */
export interface Mark { id: string; x: number; y: number }

export interface YardStageOptions {
  design: FenceDesign
  sketch: Sketch
  /** Leave out for the sample yard. */
  property?: Property
  reducedMotion?: boolean
  onReady?: () => void
  onLost?: () => void
  onMove?: () => void
  /** A run was tapped. `null` for a tap beside the fence. */
  onRun?: (id: string | null) => void
  onMarks?: (marks: Mark[]) => void
  /** The house turned into an outline because it stood in front of the fence, or came back. */
  onHouse?: (veiled: boolean) => void
}

export interface AerialPicture { width: number; height: number; west: number; east: number; south: number; north: number; passes?: number }

export interface YardPicture {
  width: number
  height: number
  passes?: number
  view?: YardView
  gateOpen?: boolean
  dusk?: boolean
  pose?: { eastFt: number; northFt: number; up?: number; around: number; above: number; distance: number }
}

const FOV = 35
const RISE_MS = 800
/** With the camera this high above a tiny angle, roofs barely lean, like on a real aerial photo. */
const PHOTO_HEIGHT = 430
const degrees = (radians: number) => (radians * 180) / Math.PI

export type YardStage = ReturnType<typeof createYardStage>

export function createYardStage(canvas: HTMLCanvasElement, options: YardStageOptions) {
  const property = options.property ?? SAMPLE_PROPERTY
  const sample = property.kind === 'sample'
  const { house } = property
  const middle = at((YARD.picture.west + YARD.picture.east) / 2, (YARD.picture.south + YARD.picture.north) / 2)

  const engine = createEngine(canvas, {
    reducedMotion: options.reducedMotion,
    onReady: options.onReady,
    onLost: options.onLost,
    onMove: options.onMove,
    onTap: (x, y) => options.onRun?.(runUnder(x, y)),
    fov: () => FOV,
    depth: [0.3, 900],
    shadow: { center: [middle.x, 0.6, middle.z], sun: 38, sky: 40, away: 80, far: 170 },
    // A late summer afternoon: the sun stands in the west, a little to the north.
    sun: [-0.7, 0.62, -0.32],
    farSky: 9,
    pan(target) {
      const box = reach()
      target.x = Math.min(box.max.x + 6, Math.max(box.min.x - 6, target.x))
      target.z = Math.min(box.max.z + 6, Math.max(box.min.z - 6, target.z))
    },
  })
  const { scene, camera, shapes, materials } = engine
  const yard = buildYard(shapes, materials, engine.small, property)
  const { ground } = yard
  scene.add(yard.group)
  const [DAY, NIGHT] = [new THREE.Color(0.66, 0.74, 0.8), new THREE.Color(0.1, 0.11, 0.17)]
  const haze = new THREE.Fog(DAY.clone(), 55, 330)
  scene.fog = haze

  // ---- State ----
  let design = options.design
  let sketch = options.sketch
  let route = readRoute(sketch)
  let fence: BuiltRoute | null = null
  let focus: string | null = null
  let open = 0
  let openTo = 0
  let swing: { from: number; to: number; start: number } | null = null
  let rise: { start: number } | null = null
  let shown = false
  let veiled = false
  /** The visitor wants to see the whole house, whatever it hides. */
  let solid = false
  let active: string | null = null

  const grass = new THREE.Group()
  const lights = new THREE.Group()
  const accent = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.52, 0.06) })
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, 1), accent)
  strip.visible = false
  scene.add(grass, lights, strip)

  const height = () => design.height * FT
  const spot = (p: XY, up = 0) => {
    const { x, z } = at(p.eastFt, p.northFt)
    return new THREE.Vector3(x, ground(x, z) + up, z)
  }
  const spots = () => route.points.map(({ point }) => spot(point))
  function reach() {
    const box = new THREE.Box3().setFromPoints(spots())
    if (box.isEmpty()) box.setFromPoints((property.lot?.ring ?? [{ eastFt: 0, northFt: 0 }, { eastFt: 80, northFt: 60 }]).map((p) => spot(p)))
    return box
  }

  function build() {
    if (fence) {
      scene.remove(fence.group)
      fence.dispose()
    }
    fence = route.runs.length ? buildRoute(design, route, materials, ground) : null
    if (fence) scene.add(fence.group)
    if (!sample) {
      const center = reach().getCenter(new THREE.Vector3())
      engine.aim(center.x, center.z)
    }
    applyGates()
    if (engine.dusk) lightUp()
  }
  /** Gates that would hit something stay shut. */
  function movable() {
    const blocked = gateNotes(route, house?.ring ?? null).filter((note) => note.kind !== 'corner').map((note) => note.gate)
    return route.gates.map(({ gate }) => gate.id).filter((id) => !blocked.includes(id))
  }
  /** The one being worked on, when it has a place on the line. */
  const single = () => (route.gates.some(({ gate }) => gate.id === focus) ? focus : null)
  function canOpen() {
    const [free, one] = [movable(), single()]
    return one ? free.includes(one) : free.length > 0
  }
  function applyGates() {
    const [free, one] = [movable(), single()]
    fence?.gates.forEach((gate) => gate.set(free.includes(gate.id) && (!one || gate.id === one) ? ease(open) : 0))
  }
  function lightUp() {
    lights.clear()
    if (design.light !== 'solar' || !fence) return
    const posts = fence.layout.corners.map(({ x, z }) => ({ x, z }))
    for (const run of fence.layout.runs) for (const { s } of run.posts) posts.push({ x: run.x + Math.cos(run.yaw) * s, z: run.z - Math.sin(run.yaw) * s })
    // A few lights carry the glow of all of them.
    const most = Math.min(engine.small ? 5 : 9, posts.length)
    for (let i = 0; i < most; i++) {
      const { x, z } = posts[Math.floor((i * posts.length) / most)]
      const glow = new THREE.PointLight(new THREE.Color(1, 0.6, 0.26), 3.4, 8, 1.7)
      glow.position.set(x, ground(x, z) + height() + 0.3, z)
      lights.add(glow)
    }
  }
  function setDusk(on: boolean) {
    engine.dusk = on
    haze.color.copy(on ? NIGHT : DAY)
    const line = yard.group.getObjectByName('lot') as THREE.LineLoop | undefined
    if (line) (line.material as THREE.LineDashedMaterial).opacity = on ? 0.18 : 0.75
    lights.clear()
    if (on) lightUp()
  }

  /** Real blades along the foot of the fence and wherever Yard view looks from. Further out the ground is enough. */
  function plant() {
    clearParts(grass)
    if (!route.runs.length) return
    const paved = (east: number, north: number) => (house !== null && insideRing({ eastFt: east, northFt: north }, house.ring))
      || (sample && ((east > YARD.patio.west && east < YARD.patio.east && north < YARD.patio.north && north > -1) || north < YARD.street.north + 9 || (north > 0 && north < 4.4 && east > 15 && east < 65)))
    const free = (x: number, z: number) => (paved(x / FT, -z / FT) ? null : { x, z })
    const kit = { shapes, materials, small: engine.small }
    const total = engine.small ? 15000 : 62000
    mow(grass, kit, Math.round(total * 0.55), 77, (random) => {
      // Longer runs get more of them.
      let along = random() * route.totalFt
      const run = route.runs.find((item) => (along -= item.lengthFt) < 0) ?? route.runs[0]
      const p = alongRun(run, random() * run.lengthFt)
      const [nx, nz] = [(run.to.northFt - run.from.northFt) / run.lengthFt, (run.to.eastFt - run.from.eastFt) / run.lengthFt]
      const away = (random() * 2 - 1) * Math.pow(random(), 0.7) * 1.1
      return free(p.eastFt * FT + nx * away, -p.northFt * FT + nz * away)
    }, ground)
    const from = poseOf('yard')
    const eye = engine.position(from)
    const dir = from.target.clone().sub(eye).setY(0)
    const aside = new THREE.Vector3(-dir.z, 0, dir.x).normalize()
    mow(grass, kit, Math.round(total * 0.45), 78, (random) => {
      const t = Math.sqrt(random()) * 0.92
      const wide = 1.4 + t * 7
      const off = (random() * 2 - 1) * wide
      // Thins out towards the edges, so the patch never shows its shape.
      if (random() < Math.pow(Math.abs(off / wide), 2.4) || random() < t * t * 0.7) return null
      const p = eye.clone().addScaledVector(dir, 0.12 + t * 0.9).addScaledVector(aside, off)
      return free(p.x, p.z)
    }, ground)
  }

  // ---- Views ----
  const wallTop = (sample ? (SAMPLE_HOUSE.wallFt + SAMPLE_HOUSE.ridgeFt) / 2 : (house?.wallFt ?? 9) + 3) * FT
  const houseCorners = (house?.ring ?? []).map((p) => spot(p))
  const aspect = () => (canvas.clientWidth && canvas.clientHeight ? canvas.clientWidth / canvas.clientHeight : 1)

  /** The nearest distance from which the whole fence is in the picture, and the target that centers it. `home` counts the house in as well. */
  function fit(around: number, above: number, room: number, shape = aspect(), home = false): Pose {
    const points = spots().flatMap((point) => [point, point.clone().setY(point.y + height())])
    if (home) for (const point of houseCorners) points.push(point, point.clone().setY(point.y + wallTop))
    if (!points.length) points.push(...(property.lot?.ring ?? [{ eastFt: 0, northFt: 0 }, { eastFt: 80, northFt: 60 }]).map((p) => spot(p)))
    const pose: Pose = { target: new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3()), around, above, distance: 30 }
    pose.target.y = ground(pose.target.x, pose.target.z) + (above > 80 ? 0 : 0.6)
    const probe = new THREE.PerspectiveCamera(FOV, shape, 0.3, 900)
    let [near, far] = [5, 190]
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
        pose.target.x += Math.cos(a) * dx * half * shape - Math.sin(a) * deep
        pose.target.z += -Math.sin(a) * dx * half * shape - Math.cos(a) * deep
      }
      const size = Math.max(edges[1] - edges[0], edges[3] - edges[2]) / 2
      if (size > room || !Number.isFinite(size)) near = pose.distance
      else far = pose.distance
    }
    pose.distance = Math.max(9, far)
    return pose
  }

  /** Which way a run's good side faces, as a camera direction in degrees. */
  function outwards(run: Run) {
    const side = route.outside === 'right' ? 1 : -1
    const [east, north] = [side * (run.to.northFt - run.from.northFt), side * -(run.to.eastFt - run.from.eastFt)]
    return degrees(Math.atan2(east, -north))
  }
  const longest = () => route.runs.reduce((best, item) => (item.lengthFt > best.lengthFt ? item : best))
  /** From behind the fence towards the house, so both are in the picture. Without a house, the good side of the longest run. */
  function bestSide() {
    if (houseCorners.length) {
      const home = houseCorners.reduce((sum, point) => sum.addScaledVector(point, 1 / houseCorners.length), new THREE.Vector3())
      const away = reach().getCenter(new THREE.Vector3()).sub(home).setY(0)
      if (away.length() > 3) return degrees(Math.atan2(away.x, away.z)) + 32
    }
    return outwards(longest()) - 32
  }
  /** The gate being worked on, or the first one that has a place. */
  /** Asked for again, the next gate comes into view. */
  let door = 0
  const doorway = () => (door ? route.gates[door % route.gates.length] : route.gates.find(({ gate }) => gate.id === focus) ?? route.gates[0])

  function poseOf(view: YardView, shape?: number): Pose {
    if (view === 'aerial' || !route.runs.length) return fit(0, 89.9, 0.8, shape)
    const door = doorway()
    if (view === 'gate' && door) {
      const distance = (4.4 + door.gate.widthFt * 0.3) * Math.max(1, 1.05 / aspect())
      return { target: spot(alongRun(door.run, door.centerFt), height() * 0.5), around: outwards(door.run) + 26, above: 8, distance }
    }
    if (view === 'yard') {
      const corner = bestCorner()
      if (corner) {
        const a = (corner.around * Math.PI) / 180
        // A little in front of the corner, so both runs open up to the sides.
        const target = spot(corner, height() * (aspect() < 1 ? 0.35 : 0.5)).add(new THREE.Vector3(Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5))
        return { target, around: corner.around + 6, above: 6, distance: Math.min(15, Math.max(6, corner.reach * FT * 0.72)) }
      }
      const run = longest()
      return { target: spot(alongRun(run, run.lengthFt * (run.lengthFt > 30 ? 0.3 : 0.5)), height() * 0.5), around: outwards(run) + 180 - 24, above: 5, distance: Math.min(12, Math.max(6, run.lengthFt * FT * 0.6)) }
    }
    return fit(bestSide(), 28, 0.88, shape, Boolean(house))
  }
  /** The corner worth standing in front of: two long runs with the yard between them, the one with a gate if possible. */
  function bestCorner() {
    let best: (XY & { around: number; reach: number; score: number }) | null = null
    for (const run of route.runs) {
      const next = route.runs.find((item) => item !== run && item.from.id === run.to.id)
      if (!next) continue
      const [a, b] = [{ e: run.from.eastFt - run.to.eastFt, n: run.from.northFt - run.to.northFt }, { e: next.to.eastFt - next.from.eastFt, n: next.to.northFt - next.from.northFt }]
      const turn = a.e * b.n - a.n * b.e
      const angle = Math.abs(Math.atan2(turn, a.e * b.e + a.n * b.n))
      // Only corners that point outwards have the yard between their runs.
      if ((route.outside === 'left' ? turn : -turn) < 0 || angle < 0.7 || angle > 2.5) continue
      const [east, north] = [a.e / run.lengthFt + b.e / next.lengthFt, a.n / run.lengthFt + b.n / next.lengthFt]
      const long = Math.min(run.lengthFt, next.lengthFt)
      const score = long * (route.gates.some((gate) => gate.run === run || gate.run === next) ? 1.6 : 1)
      if (!best || score > best.score) best = { eastFt: run.to.eastFt, northFt: run.to.northFt, around: degrees(Math.atan2(east, -north)), reach: long, score }
    }
    return best
  }

  // ---- The house turns into an outline while it hides the fence ----
  function throughHouse(point: THREE.Vector3) {
    const from = camera.position
    const [vx, vy, vz] = [point.x - from.x, point.y - from.y, point.z - from.z]
    return houseCorners.some((a, i) => {
      const b = houseCorners[(i + 1) % houseCorners.length]
      const [dx, dz] = [b.x - a.x, b.z - a.z]
      const cross = vx * dz - vz * dx
      if (Math.abs(cross) < 1e-9) return false
      const t = ((a.x - from.x) * dz - (a.z - from.z) * dx) / cross
      const s = ((a.x - from.x) * vz - (a.z - from.z) * vx) / cross
      return t > 0 && t < 0.98 && s >= 0 && s <= 1 && from.y + vy * t < a.y + wallTop
    })
  }
  function covered() {
    let [behind, seen] = [0, 0]
    for (const run of route.runs) for (let s = 1.5; s < run.lengthFt; s += 4) {
      const point = spot(alongRun(run, s), height() * 0.6)
      const view = point.clone().project(camera)
      if (Math.abs(view.x) > 1.05 || Math.abs(view.y) > 1.05 || view.z > 1) continue
      seen++
      if (throughHouse(point)) behind++
    }
    return seen ? behind / seen : 0
  }
  function veil(on: boolean) {
    yard.house.visible = !on
    yard.ghost.visible = on
  }
  function checkHouse() {
    if (!house || !route.runs.length) return
    const { x, y, z } = camera.position
    const inside = y < wallTop + 2 && insideRing({ eastFt: x / FT, northFt: -z / FT }, house.ring)
    const next = inside || (!solid && covered() > (veiled ? 0.1 : 0.22))
    if (next === veiled) return
    veiled = next
    engine.hold()
    veil(veiled)
    options.onHouse?.(veiled)
  }

  // ---- Tapping a run ----
  function runUnder(x: number, y: number): string | null {
    const caster = new THREE.Raycaster()
    caster.setFromCamera(new THREE.Vector2((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2), camera)
    let best: { id: string; distance: number } | null = null
    for (const run of route.runs) {
      const [a, b] = [spot(run.from), spot(run.to)]
      const long = run.lengthFt * FT
      const wall = new THREE.Plane().setFromCoplanarPoints(a, b.clone().setY(a.y), a.clone().setY(a.y + 1))
      const point = caster.ray.intersectPlane(wall, new THREE.Vector3())
      const along = point ? ((point.x - a.x) * (b.x - a.x) + (point.z - a.z) * (b.z - a.z)) / long : -1
      const foot = point ? ground(point.x, point.z) : 0
      let found = point && along >= 0 && along <= long && point.y > foot - 0.4 && point.y < foot + height() + 0.4 ? point : null
      // From above there is hardly any wall to hit, so the ground next to it counts too.
      const flat = caster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -a.y - height() / 2), new THREE.Vector3())
      if (!found && flat) {
        const t = Math.min(1, Math.max(0, ((flat.x - a.x) * (b.x - a.x) + (flat.z - a.z) * (b.z - a.z)) / long ** 2))
        const gap = Math.hypot(flat.x - a.x - (b.x - a.x) * t, flat.z - a.z - (b.z - a.z) * t)
        if (gap < Math.max(0.7, camera.position.distanceTo(flat) * 0.022)) found = flat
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
    const [a, b] = [spot(run.from), spot(run.to)]
    strip.position.copy(a).lerp(b, 0.5).setY((a.y + b.y) / 2 + 0.03)
    strip.rotation.set(0, Math.atan2(run.to.northFt - run.from.northFt, run.to.eastFt - run.from.eastFt), Math.atan2(b.y - a.y, run.lengthFt * FT), 'YZX')
    strip.scale.set(run.lengthFt * FT, 1, 0.62)
  }

  function sendMarks() {
    checkHouse()
    if (!options.onMarks) return
    const marks: Mark[] = []
    const place = (id: string, p: XY) => {
      const seen = spot(p, height() + 0.3).project(camera)
      if (seen.z < 1 && Math.abs(seen.x) < 1.1 && Math.abs(seen.y) < 1.1) marks.push({ id, x: ((seen.x + 1) / 2) * canvas.clientWidth, y: ((1 - seen.y) / 2) * canvas.clientHeight })
    }
    // Up close the letters would float in front of fences they stand behind. Lengths are for the view from above.
    if (camera.position.y - reach().min.y > 4.5) route.points.forEach(({ point }) => place(point.id, point))
    if (engine.pose.above > 60) route.runs.forEach((run) => place(run.id, alongRun(run, run.lengthFt / 2)))
    options.onMarks(marks)
  }

  build()
  engine.start({
    pose: poseOf('whole'),
    limits: { around: [-Infinity, Infinity], above: [3, 89.9], distance: [3.2, 130] },
    animate(now) {
      let moving = false
      if (swing) {
        const t = Math.min(1, (now - swing.start) / 1250)
        open = swing.from + (swing.to - swing.from) * t
        applyGates()
        if (t >= 1) swing = null
        moving = true
      }
      if (rise && fence) {
        const t = Math.min(1, Math.max(0, (now - rise.start) / RISE_MS))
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
    plant()
  }

  return {
    /** The first look: straight down like the drawing, then over to the side while the fence comes up. */
    arrive(from: (XY & { scale: number }) | null) {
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
      const distance = canvas.clientHeight / (2 * Math.tan((FOV * Math.PI) / 360) * (from.scale / FT))
      engine.pose = { target: spot(from), around: whole.around > 180 ? 360 : 0, above: 89.9, distance: Math.min(130, distance) }
      if (fence) fence.group.position.y = -(height() + 0.2)
      rise = { start: performance.now() + 120 }
      engine.goTo(whole, false, RISE_MS + 350)
    },
    setDesign(next: FenceDesign) {
      if (engine.dead() || sameDesign(next, design)) return
      engine.hold()
      design = next
      build()
      engine.change()
    },
    /** A line that can't be built keeps the last good one standing. */
    setSketch(next: Sketch, about: string | null = focus) {
      if (engine.dead() || (next === sketch && about === focus)) return
      const reading = readRoute(next)
      if (!reading.ok && reading.runs.length) return
      engine.hold()
      sketch = next
      route = reading
      focus = about
      if (!canOpen()) {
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
    canOpen,
    setGateOpen(value: boolean) {
      if (engine.dead() || openTo === Number(value) || (value && !canOpen())) return
      openTo = Number(value)
      if (engine.reduced) {
        engine.hold()
        open = openTo
        applyGates()
      } else swing = { from: open, to: openTo, start: performance.now() }
      engine.change()
    },
    setDusk(on: boolean) {
      if (engine.dead() || engine.dusk === on) return
      engine.hold()
      setDusk(on)
      engine.change()
    },
    /** Keeps the house whole even where it hides the fence. */
    showHouse(on: boolean) {
      solid = on
      checkHouse()
      engine.change()
    },
    view(id: YardView, next = false) {
      if (engine.dead()) return
      if (id === 'gate') door = next ? door + 1 : 0
      const to = poseOf(id)
      // The short way round.
      const from = engine.pose
      to.around = from.around + ((((to.around - from.around) % 360) + 540) % 360) - 180
      engine.goTo(to, false, 850)
    },
    zoom: engine.zoom,
    /** A camera position of choice, to look at joints and hardware up close. */
    look(eastFt: number, northFt: number, around: number, above: number, distance: number) {
      engine.goTo({ target: spot({ eastFt, northFt }, height() * 0.6), around, above, distance }, true, 1)
    },
    /** Numbers for the checks: where the openings and the posts really are, in feet. */
    measure() {
      const runs = fence?.layout.runs ?? []
      return {
        gates: runs.flatMap((run) => run.gates.map((gate) => {
          const place = (s: number) => ({ eastFt: (run.x + Math.cos(run.yaw) * s) / FT, northFt: -(run.z - Math.sin(run.yaw) * s) / FT })
          return { id: gate.gate.id, a: place(gate.from), b: place(gate.to) }
        })),
        posts: runs.reduce((sum, item) => sum + item.posts.length, fence?.layout.corners.length ?? 0),
        bays: runs.map((item) => item.bays.length),
        veiled,
        pose: clonePose(engine.pose),
      }
    },
    /** For the request: always the whole line, whatever the visitor was looking at. */
    picture({ view = 'whole', gateOpen = false, dusk = false, pose, ...size }: YardPicture) {
      const kept = { strip: strip.visible, open, dusk: engine.dusk, rise: fence?.group.position.y ?? 0 }
      grow()
      return engine.picture({
        ...size,
        arrange() {
          strip.visible = false
          if (fence) fence.group.position.y = 0
          open = Number(gateOpen)
          applyGates()
          if (dusk !== engine.dusk) setDusk(dusk)
          engine.frameFor(size.width / size.height)
          const to = pose ? { target: spot(pose, pose.up ?? height() * 0.6), around: pose.around, above: pose.above, distance: pose.distance } : poseOf(view, size.width / size.height)
          engine.look(engine.position(to), to.target)
          veil(house !== null && covered() > 0.22)
        },
        restore() {
          strip.visible = kept.strip
          open = kept.open
          applyGates()
          if (fence) fence.group.position.y = kept.rise
          if (kept.dusk !== engine.dusk) setDusk(kept.dusk)
          veil(veiled)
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
          veil(false)
          ;[haze.near, haze.far] = [5000, 6000]
          // From this high up the near end has to come along, or close surfaces flicker.
          camera.near = PHOTO_HEIGHT - 40
          engine.frameFor(width / tall, degrees(2 * Math.atan(deep / 2 / PHOTO_HEIGHT)))
          const center = at((block.west + block.east) / 2, (block.south + block.north) / 2)
          engine.look(new THREE.Vector3(center.x, PHOTO_HEIGHT, center.z + 0.01), new THREE.Vector3(center.x, 0, center.z))
        },
        restore() {
          if (fence) fence.group.visible = true
          grass.visible = true
          camera.near = 0.3
          camera.updateProjectionMatrix()
          veil(veiled)
          ;[haze.near, haze.far] = kept
          showActive()
        },
      })
    },
    dispose: engine.dispose,
  }
}
