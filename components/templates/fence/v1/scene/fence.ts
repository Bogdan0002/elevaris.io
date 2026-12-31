import * as THREE from 'three'
import { STYLES, type CapId } from '@/lib/fence/catalog'
import type { FenceDesign } from '@/lib/fence/design'
import type { GateOpening } from '@/lib/fence/layout'
import { Parts, clearParts, seeded, type Placement, type Shapes } from './kit'
import type { Materials } from './materials'

/** One world scale for everything: 1 unit is 1 meter. */
export const FT = 0.3048
const IN = 0.0254
const QUARTER = Math.PI / 2

/** How far a bay's face and cap reach past the post center at a joint, and where the cover strip over it sits. */
export interface Joint {
  face: number
  cap: number
  strip: number | null
}

interface Ends { from?: number; to?: number; capFrom?: number; capTo?: number }

interface Style {
  /** Post thickness along the run. */
  post: number
  /** `extra` makes the post taller, where the ground drops away under a level panel. */
  drawPost: (s: number, gateSide?: -1 | 1, extra?: number) => void
  /** For faces that run past the posts, so they meet properly where the line turns. `ends` is true for the run that stops at the corner. */
  corner?: { drawPost: (extra?: number) => void; joint: (turn: number, miter: number, ends: boolean) => Joint; drawStrip?: (s: number) => void; loose: Joint }
  /** One bay between two post centers. `ends` makes the face reach past a post center, by so many meters. */
  drawBay: (from: number, to: number, ends?: Ends) => void
  /** A gate leaf from x=0 to x=width. `back` is the z of its rear face in the fence. Inside the leaf that face is z=0. */
  leaf: { back: number; front: number; draw: (parts: Parts, width: number) => void }
}

export interface BuiltGate {
  id: string
  group: THREE.Group
  /** 0 is shut, 1 is fully open. */
  set: (open: number) => void
  dispose: () => void
}

export const OPEN_ANGLE = THREE.MathUtils.degToRad(85)
const GAP = 0.012

/** The parts of one design, ready to be placed along any straight run. `parts.frame` says where that run is. */
export function fenceKit(design: FenceDesign, shapes: Shapes, materials: Materials) {
  const parts = new Parts()
  const height = design.height * FT
  const random = seeded(design.style.length * 97 + design.height)
  const main = materials.fence(design.style, design.finish)
  const hardware = materials.hardware(design.hardware)
  const black = materials.metal('hardware')
  const lattice = design.topper === 'lattice' || design.style === 'vinyl-lattice' ? FT : 0
  const style: Style = {
    'vinyl-privacy': vinyl, 'vinyl-semi': vinyl, 'vinyl-lattice': vinyl, 'vinyl-picket': picket,
    'horizontal-wood': plankWall, 'wood-dog-ear': plankWall, 'wood-board-on-board': plankWall, 'wood-shadowbox': shadowbox,
    'flat-top-aluminum': aluminum, 'aluminum-spear': aluminum, 'aluminum-ornamental': aluminum,
    'chain-link': chainLink, 'chain-link-slats': chainLink,
    'composite-horizontal': composite, 'composite-vertical': composite,
  }[design.style]()
  return { parts, style, height, bay: STYLES[design.style].bayFt * FT, slope: STYLES[design.style].slope, drawGate }

  /** Small differences from board to board: lighter or darker, and a little warmer or cooler. */
  function shade(amount: number) {
    const light = 1 - amount + random() * amount * 1.5
    const warm = (random() - 0.4) * amount * 0.5
    return new THREE.Color(light * (1 + warm * 0.35), light, light * (1 - warm))
  }

  // ---- Boards ----------------------------------------------------------------------------------
  function lying(target: Parts, length: number, wide: number, deep: number, place: Placement, amount = 0.2) {
    target.add(shapes.box(length, wide, deep, 0.0035, true), main, { tint: shade(amount), ...place })
  }
  function standing(target: Parts, length: number, wide: number, deep: number, place: Placement, amount = 0.14) {
    lying(target, length, wide, deep, { roll: QUARTER, ...place }, amount)
  }
  function crossed(target: Parts, from: number, to: number, bottom: number, top: number, z: number) {
    target.add(shapes.lattice(to - from, top - bottom), main, { x: (from + to) / 2, y: (bottom + top) / 2, z, tint: shade(0.05) })
  }

  // ---- Post caps and lights --------------------------------------------------------------------
  function cap(target: Parts, s: number, y: number, size: number, surface: THREE.Material, kind: CapId = design.cap) {
    const wide = size + 0.022
    if (design.light === 'solar') {
      const lamp = Math.max(0.075, size * 0.86)
      target.add(shapes.box(wide, 0.02, wide, 0.004), black, { x: s, y: y + 0.01 })
      target.add(shapes.box(lamp, 0.062, lamp, 0.008), materials.lamp(), { x: s, y: y + 0.05 })
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) target.add(shapes.box(0.01, 0.064, 0.01, 0.002), black, { x: s + (dx * lamp) / 2, y: y + 0.05, z: (dz * lamp) / 2 })
      target.add(shapes.box(wide + 0.03, 0.014, wide + 0.03, 0.004), black, { x: s, y: y + 0.088 })
      target.add(pyramid(wide + 0.026, 0.024), black, { x: s, y: y + 0.107 })
      return
    }
    if (kind === 'dome') return
    target.add(shapes.box(wide, 0.024, wide, 0.004), surface, { x: s, y: y + 0.012 })
    if (kind === 'flat') target.add(shapes.box(wide - 0.018, 0.008, wide - 0.018, 0.003), surface, { x: s, y: y + 0.027 })
    if (kind === 'pyramid') target.add(pyramid(wide - 0.006, size * 0.36), surface, { x: s, y: y + 0.024 + size * 0.18 })
    if (kind === 'ball') {
      const r = Math.max(0.03, size * 0.42)
      target.add(shapes.once(`neck ${r.toFixed(3)}`, () => new THREE.CylinderGeometry(r * 0.42, r * 0.72, 0.026, 24)), surface, { x: s, y: y + 0.036 })
      target.add(shapes.once(`ball ${r.toFixed(3)}`, () => new THREE.SphereGeometry(r, 28, 18)), surface, { x: s, y: y + 0.044 + r * 0.94 })
    }
  }
  function pyramid(wide: number, tall: number) {
    return shapes.once(`pyramid ${wide.toFixed(3)} ${tall.toFixed(3)}`, () => {
      const geometry = new THREE.CylinderGeometry(0.006, wide / Math.SQRT2, tall, 4, 1).rotateY(Math.PI / 4).toNonIndexed()
      geometry.computeVertexNormals()
      return geometry
    })
  }

  // ---- Gates -----------------------------------------------------------------------------------

  /** Everything between two gate posts, in the same frame as the run. */
  function drawGate(opening: GateOpening): BuiltGate {
    const { gate } = opening
    const face = style.post / 2
    const [from, to] = [opening.from + face, opening.to - face]
    const group = new THREE.Group()
    const moving: ((open: number) => void)[] = []
    if (gate.kind === 'slide') slider(group, moving, from, to, opening.slide)
    else if (gate.kind === 'double') {
      const middle = (from + to) / 2
      swinging(group, moving, from, middle, 'from', gate.opens, 'bolt')
      swinging(group, moving, middle, to, 'to', gate.opens, 'latch')
    } else swinging(group, moving, from, to, opening.hinge, gate.opens, 'latch', true)
    if (gate.powered) {
      const side = opening.hinge === 'from' || gate.kind !== 'walk' ? from - face * 2 - 0.02 : to + face * 2 + 0.02
      parts.add(shapes.box(0.2, 0.3, 0.13, 0.012), materials.setting.plain('opener', new THREE.Color(0.12, 0.125, 0.13), 0.5), { x: side, y: 0.42, z: -face - 0.1 })
      parts.add(shapes.box(0.03, 0.42, 0.03, 0.004), black, { x: side, y: 0.21, z: -face - 0.1 })
    }
    return {
      id: gate.id,
      group,
      set: (open) => moving.forEach((move) => move(open)),
      dispose: () => clearParts(group),
    }
  }

  /** One leaf on hinges. It is drawn from the hinge outwards and mirrored for the other side, so its good face stays outside. */
  function swinging(group: THREE.Group, moving: ((open: number) => void)[], a: number, b: number, hinge: 'from' | 'to', opens: 'in' | 'out', closing: 'latch' | 'bolt', catchOnPost = false) {
    const leaf = new THREE.Group()
    const target = new Parts()
    const thick = style.leaf.front - style.leaf.back
    // Pins stand on the side the gate opens to. Everything in the leaf is drawn relative to them.
    const pin = opens === 'in' ? 0 : thick
    const width = b - a - GAP * (catchOnPost ? 2 : 1.5)
    const way = hinge === 'from' ? 1 : -1
    leaf.position.set(hinge === 'from' ? a + GAP : b - GAP, 0, style.leaf.back + pin)
    leaf.scale.x = way
    target.frame = new THREE.Matrix4().makeTranslation(0, 0, -pin)
    style.leaf.draw(target, width)

    const out = opens === 'in' ? -1 : 1
    const slim = STYLES[design.style].family === 'aluminum' || STYLES[design.style].family === 'chain-link'
    const barrel = shapes.once('hinge-barrel', () => new THREE.CylinderGeometry(0.0095, 0.0095, 0.1, 14))
    const knuckle = shapes.once('hinge-knuckle', () => new THREE.CylinderGeometry(0.0115, 0.0115, 0.014, 14))
    const postEdge = hinge === 'from' ? a : b
    const heights = [0.26, ...(height > 1.7 || width > 1.6 ? [height * 0.52] : []), height - 0.27]
    for (const y of heights) {
      const z = pin + out * 0.009
      target.add(barrel, hardware, { x: -GAP / 2, y, z })
      for (const step of [-0.045, 0, 0.045]) target.add(knuckle, hardware, { x: -GAP / 2, y: y + step, z })
      const strap = slim ? 0.045 : Math.min(0.42, width * 0.24)
      target.add(shapes.box(strap, 0.045, 0.005, 0.002), hardware, { x: strap / 2, y, z: pin + out * 0.003 })
      if (!slim) for (const x of [0.03, strap * 0.55, strap - 0.02]) target.add(bolt(), hardware, { x, y, z: pin + out * 0.006, pitch: QUARTER })
      // The half that stays on the post.
      parts.add(shapes.box(0.05, 0.09, 0.005, 0.002), hardware, { x: postEdge - way * 0.026, y, z: style.leaf.back + pin + out * 0.004 })
    }

    const latchY = Math.min(0.98, height - 0.3)
    if (closing === 'latch') {
      const latchX = width - 0.045
      for (const side of [1, -1]) latch(target, latchX, latchY, side === 1 ? thick : 0, side as 1 | -1)
      target.add(shapes.box(0.022, 0.03, 0.016, 0.003), hardware, { x: width + 0.004, y: latchY + 0.03, z: thick / 2 })
      if (catchOnPost) parts.add(shapes.box(0.005, 0.09, 0.034, 0.002), hardware, { x: hinge === 'from' ? b - 0.003 : a + 0.003, y: latchY + 0.03, z: style.leaf.back + thick / 2 })
    } else {
      // The leaf that stays shut is pinned to the ground by a rod.
      target.add(shapes.once('rod', () => new THREE.CylinderGeometry(0.008, 0.008, 0.62, 12)), hardware, { x: width - 0.05, y: 0.32, z: -0.014 })
      for (const y of [0.2, 0.5]) target.add(shapes.box(0.05, 0.02, 0.026, 0.003), hardware, { x: width - 0.05, y, z: -0.012 })
      target.add(shapes.box(0.05, 0.012, 0.012, 0.004), hardware, { x: width - 0.03, y: 0.62, z: -0.014 })
    }
    target.build(leaf)
    group.add(leaf)
    const turn = way * (opens === 'in' ? 1 : -1) * OPEN_ANGLE
    moving.push((open) => { leaf.rotation.y = turn * open })
  }
  function bolt() {
    return shapes.once('bolt', () => new THREE.CylinderGeometry(0.0055, 0.0065, 0.004, 10))
  }

  function latch(target: Parts, x: number, y: number, z: number, side: 1 | -1) {
    const out = (value: number) => z + side * value
    if (design.latch === 'ring') {
      target.add(shapes.once('ring-plate', () => new THREE.CylinderGeometry(0.034, 0.036, 0.007, 28)), hardware, { x, y, z: out(0.0035), pitch: QUARTER })
      target.add(shapes.once('ring', () => new THREE.TorusGeometry(0.037, 0.0058, 12, 36)), hardware, { x, y: y - 0.026, z: out(0.016), pitch: side * -0.12 })
      target.add(shapes.box(0.02, 0.02, 0.02, 0.005), hardware, { x, y: y + 0.01, z: out(0.012) })
      return
    }
    target.add(shapes.box(0.042, design.latch === 'keyed' ? 0.21 : 0.17, 0.007, 0.003), hardware, { x, y: design.latch === 'keyed' ? y - 0.02 : y, z: out(0.0035) })
    target.add(shapes.once('latch-stem', () => new THREE.CylinderGeometry(0.008, 0.008, 0.04, 12)), hardware, { x, y: y + 0.03, z: out(0.022), pitch: QUARTER })
    target.add(shapes.box(0.115, 0.016, 0.014, 0.006), hardware, { x: x - 0.045, y: y + 0.03, z: out(0.044) })
    if (design.latch === 'keyed') {
      target.add(shapes.once('cylinder', () => new THREE.CylinderGeometry(0.0125, 0.0135, 0.014, 22)), hardware, { x, y: y - 0.062, z: out(0.012), pitch: QUARTER })
      target.add(shapes.box(0.0022, 0.012, 0.002, 0.0006), materials.setting.plain('keyhole', new THREE.Color(0.004, 0.004, 0.004), 1), { x, y: y - 0.062, z: out(0.0196) })
    }
  }

  /** A leaf that rolls on a track behind the fence. */
  function slider(group: THREE.Group, moving: ((open: number) => void)[], from: number, to: number, way: -1 | 1) {
    const clear = to - from
    const lap = 0.12
    const width = clear + lap * 2
    const thick = style.leaf.front - style.leaf.back
    const z = -style.post / 2 - 0.055 - thick
    const leaf = new THREE.Group()
    leaf.position.set(from - lap, 0, z)
    const target = new Parts()
    target.frame = new THREE.Matrix4().makeTranslation(0, 0.055, 0).multiply(new THREE.Matrix4().makeScale(1, (height - 0.055) / height, 1))
    style.leaf.draw(target, width)
    target.frame = new THREE.Matrix4()
    target.add(shapes.box(width, 0.06, 0.05, 0.004), black, { x: width / 2, y: 0.092, z: thick / 2 })
    const wheel = shapes.once('wheel', () => new THREE.CylinderGeometry(0.045, 0.045, 0.026, 24))
    for (const x of [0.35, width - 0.35]) target.add(wheel, hardware, { x, y: 0.056, z: thick / 2, pitch: QUARTER })
    const pull = way > 0 ? 0.13 : width - 0.13
    for (const side of [1, -1]) target.add(shapes.box(0.022, 0.24, 0.02, 0.007), hardware, { x: pull, y: Math.min(1, height - 0.3), z: (side > 0 ? thick : 0) + side * 0.02 })
    target.build(leaf)
    group.add(leaf)
    moving.push((open) => { leaf.position.x = from - lap + way * open * (clear + 0.04) })
    // Track along the opening and the stretch behind the fence.
    const long = clear * 2 + lap * 2 + 0.1
    parts.add(shapes.box(long, 0.014, 0.05, 0.003), black, { x: (from + to) / 2 + (way * clear) / 2, y: 0.007, z: z + thick / 2 })
    // A roller guide on the post it passes.
    const guide = way > 0 ? to + style.post / 2 : from - style.post / 2
    parts.add(shapes.box(0.07, 0.02, 0.12 + thick, 0.004), black, { x: guide, y: height - 0.12, z: -style.post / 2 - 0.045 - thick / 2 })
  }

  // ---- Styles ----------------------------------------------------------------------------------

  /** Privacy, spaced and lattice-top vinyl: routed 5 in posts with the rails running into them. */
  function vinyl(): Style {
    const post = 5 * IN
    const ground = 0.05
    const rail = 5.5 * IN
    const railDepth = 1.75 * IN
    const open = design.style === 'vinyl-semi'
    const boardTop = height - rail - lattice + (lattice ? 0.02 : 0)

    /** Interlocking boards. Their softened edges meet in a real V, which is what draws the seams. */
    function boards(target: Parts, from: number, to: number, bottom: number, top: number, z: number) {
      if (open) {
        const gap = 0.019
        const count = Math.max(1, Math.round((to - from) / (5 * IN + gap)))
        const pitch = (to - from) / count
        for (let i = 0; i < count; i++) target.add(shapes.box(pitch - gap, top - bottom, 0.022, 0.004), main, { x: from + pitch * (i + 0.5), y: (bottom + top) / 2, z, tint: shade(0.012) })
        return
      }
      const count = Math.max(1, Math.round((to - from) / (6 * IN)))
      const pitch = (to - from) / count
      // The tongues inside the joints. Without them the sun would shine through every seam.
      target.add(shapes.box(to - from, top - bottom, 0.007, 0.001), main, { x: (from + to) / 2, y: (bottom + top) / 2, z })
      for (let i = 0; i < count; i++) {
        target.add(shapes.box(pitch, top - bottom, 0.022, 0.0065), main, { x: from + pitch * (i + 0.5), y: (bottom + top) / 2, z, tint: shade(0.03) })
      }
    }
    function fill(target: Parts, from: number, to: number, low: number, z: number, depth: number) {
      const long = to - from + 0.012
      const middle = (from + to) / 2
      for (const y of [low + rail / 2, height - rail / 2]) target.add(shapes.box(long, rail, depth, 0.006), main, { x: middle, y, z })
      boards(target, from, to, low + rail - 0.02, boardTop + (lattice ? 0 : 0.02), z)
      if (lattice) {
        const slim = 0.07
        target.add(shapes.box(long, slim, depth, 0.006), main, { x: middle, y: boardTop, z })
        crossed(target, from, to, boardTop + slim / 2 - 0.006, height - rail + 0.006, z)
      }
    }

    return {
      post,
      drawPost(s, _gateSide, extra = 0) {
        const tall = height + 0.035 + extra
        parts.add(shapes.box(post, tall, post, 0.007), main, { x: s, y: tall / 2 })
        cap(parts, s, tall - 0.004, post, main)
      },
      drawBay(from, to) { fill(parts, from + post / 2, to - post / 2, ground, 0, railDepth) },
      leaf: {
        back: -railDepth / 2,
        front: railDepth / 2,
        draw(target, width) {
          const z = railDepth / 2
          const stile = 3.5 * IN
          const bottom = ground + 0.012
          const tall = height - bottom
          for (const x of [stile / 2, width - stile / 2]) target.add(shapes.box(stile, tall, railDepth, 0.006), main, { x, y: bottom + tall / 2, z })
          fill(target, stile, width - stile, bottom, z, railDepth - 0.004)
        },
      },
    }
  }

  /** The front yard classic: pointed pickets on two rails, lower in the middle of each bay. */
  function picket(): Style {
    const post = 4 * IN
    const [wide, deep, gap] = [3 * IN, 0.022, 2.4 * IN]
    const [railTall, railDepth] = [3.5 * IN, 1.5 * IN]
    const rails = [0.2, height - 0.3]

    function pickets(target: Parts, from: number, to: number, z: number, dip: number) {
      const count = Math.max(1, Math.round((to - from - gap) / (wide + gap)))
      const pitch = (to - from) / count
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count
        const tall = Math.round((height - 0.05 - dip * Math.sin(Math.PI * t)) * 200) / 200
        target.add(shapes.clipped(tall, wide, deep, wide * 0.42), main, { x: from + pitch * (i + 0.5), y: 0.05 + tall / 2, z, roll: QUARTER, tint: shade(0.012) })
        for (const y of rails) target.add(bolt(), main, { x: from + pitch * (i + 0.5), y, z: z + deep / 2 + 0.001, pitch: QUARTER })
      }
    }
    const across = (target: Parts, from: number, to: number, z: number) => { for (const y of rails) target.add(shapes.box(to - from + 0.01, railTall, railDepth, 0.005), main, { x: (from + to) / 2, y, z }) }

    return {
      post,
      drawPost(s, _gateSide, extra = 0) {
        const tall = height + 0.03 + extra
        parts.add(shapes.box(post, tall, post, 0.006), main, { x: s, y: tall / 2 })
        cap(parts, s, tall - 0.004, post, main)
      },
      drawBay(from, to) {
        const [a, b] = [from + post / 2, to - post / 2]
        across(parts, a, b, -0.004)
        pickets(parts, a, b, railDepth / 2 - 0.004 + deep / 2, Math.min(0.16, (b - a) * 0.07))
      },
      leaf: {
        back: -railDepth / 2 - 0.004,
        front: railDepth / 2 - 0.004 + deep,
        draw(target, width) {
          across(target, 0.01, width - 0.01, railDepth / 2)
          for (const x of [0.03, width - 0.03]) target.add(shapes.box(0.06, height - 0.22, railDepth - 0.004, 0.005), main, { x, y: height / 2 - 0.02, z: railDepth / 2 })
          const [low, high] = rails
          target.add(shapes.box(Math.hypot(width - 0.12, high - low) - 0.05, 0.06, railDepth - 0.012, 0.004), main, { x: width / 2, y: (low + high) / 2, z: railDepth / 2 - 0.002, roll: Math.atan2(high - low, width - 0.12) })
          pickets(target, 0, width, railDepth + deep / 2, -0.05)
        },
      },
    }
  }

  /** Wood with its boards on the outside of the posts: horizontal, dog-ear and board on board. The framing shows from the yard. */
  function plankWall(): Style {
    const kind = design.style
    const post = 3.5 * IN
    const thick = 0.019
    const ground = 0.045
    const topped = kind !== 'wood-dog-ear'
    const capThick = topped ? 1.5 * IN : 0
    const front = post / 2
    const layers = kind === 'wood-board-on-board' ? 2 : 1
    const outer = front + thick * layers
    const boardTop = height - capThick - lattice
    const field = boardTop - ground
    const railZ = front - 0.75 * IN - (kind === 'horizontal-wood' ? 0.007 : 0)

    /** Horizontal boards with a lap behind each gap, so the seams are dark lines instead of daylight. */
    function horizontal(target: Parts, from: number, to: number, z: number) {
      const gap = 0.0065
      const rows = Math.round(field / (5.5 * IN + gap))
      const pitch = field / rows
      const middle = (from + to) / 2
      for (let row = 0; row < rows; row++) {
        const y = ground + pitch * (row + 0.5)
        lying(target, to - from - 0.002, pitch - gap, thick, { x: middle, y, z }, 0.3)
        if (row) target.add(shapes.box(to - from - 0.004, 0.032, 0.007, 0.001, true), main, { x: middle, y: y - pitch / 2, z: z - thick / 2 - 0.001, tint: new THREE.Color(0.42, 0.38, 0.36) })
      }
    }
    const nails = (target: Parts, x: number, z: number, heights: number[]) => { for (const y of heights) for (const side of [-1, 1]) target.add(shapes.once('nail', () => new THREE.CylinderGeometry(0.0036, 0.0036, 0.0016, 8)), materials.hardware('steel'), { x: x + side * 0.038, y, z, pitch: QUARTER, tint: new THREE.Color(0.5, 0.48, 0.46) }) }
    const railHeights = height > 2 ? [0.24, height * 0.36, height * 0.64, boardTop - 0.16] : height > 1.4 ? [0.24, height * 0.5, boardTop - 0.16] : [0.24, boardTop - 0.16]

    function upright(target: Parts, from: number, to: number, z: number) {
      const wide = 5.5 * IN
      if (layers === 1) {
        // New cedar boards stand almost edge to edge.
        const count = Math.max(1, Math.round((to - from) / (wide + 0.004)))
        const pitch = (to - from) / count
        for (let i = 0; i < count; i++) {
          const x = from + pitch * (i + 0.5)
          const tall = Math.round((boardTop - ground - random() * 0.006) * 500) / 500
          target.add(shapes.clipped(tall, Math.round((pitch - 0.004) * 1000) / 1000, thick, 0.034), main, { x, y: ground + tall / 2, z: z + thick / 2 + random() * 0.0015, roll: QUARTER, tint: shade(0.3) })
          nails(target, x, z + thick + 0.0018, railHeights)
        }
        return
      }
      const count = Math.max(1, Math.round((to - from) / (9 * IN)))
      const pitch = (to - from) / count
      for (let i = 0; i <= count; i++) {
        // The boards behind meet in halves at the ends of a bay.
        const [a, b] = [Math.max(from, from + pitch * i - wide / 2), Math.min(to, from + pitch * i + wide / 2)]
        standing(target, field, b - a - 0.001, thick, { x: (a + b) / 2, y: ground + field / 2, z: z + thick / 2 }, 0.3)
        if (i === count) break
        const x = from + pitch * (i + 0.5)
        standing(target, field, wide, thick, { x, y: ground + field / 2, z: z + thick * 1.5 + 0.0005 }, 0.3)
        nails(target, x, z + thick * 2 + 0.001, railHeights)
      }
    }
    const surface = (target: Parts, from: number, to: number, z: number) => (kind === 'horizontal-wood' ? horizontal(target, from, to, z + thick / 2) : upright(target, from, to, z))

    function topOf(target: Parts, from: number, to: number, z: number, inner: { from: number; to: number }) {
      if (!lattice) return
      const slim = 0.045
      lying(target, inner.to - inner.from, 0.07, slim, { x: (inner.from + inner.to) / 2, y: boardTop + 0.005, z: z - slim / 2 + thick })
      crossed(target, inner.from, inner.to, boardTop + 0.03, height - capThick - 0.002, z)
    }

    return {
      post,
      drawPost(s, gateSide, extra = 0) {
        const tall = height - capThick + (topped ? 0 : 0.03) + extra
        standing(parts, tall, post, post, { x: s, y: tall / 2 })
        // The trim covers the joint between two bays. Beside a gate it lines up with the opening.
        if (kind === 'horizontal-wood') standing(parts, tall - 0.02, post, thick, { x: s, y: 0.02 + tall / 2, z: outer + thick / 2 })
        if (gateSide && topped) lying(parts, post + 0.02, 0.15, capThick, { x: s - gateSide * 0.01, y: tall + capThick / 2 + 0.0005, z: 0.018, pitch: QUARTER })
        if (!topped || design.cap !== 'flat' || design.light !== 'none') cap(parts, s, topped ? tall + capThick - 0.002 : tall - 0.003, post, main)
      },
      corner: {
        drawPost(extra = 0) {
          const tall = height - capThick + (topped ? 0 : 0.03) + extra
          standing(parts, tall, post, post, { x: 0, y: tall / 2 })
          if (!topped || design.cap !== 'flat' || design.light !== 'none') cap(parts, 0, topped ? tall + capThick - 0.002 : tall - 0.003, post, main)
        },
        joint(turn, miter, ends) {
          const strip = outer + thick
          const trimmed = kind === 'horizontal-wood'
          const [capOut, capIn] = [0.093, 0.057]
          const square = Math.abs(Math.abs(turn) - 90) < 1
          const cover = (value: number) => (trimmed ? value : null)
          if (Math.abs(turn) < 3) return { face: 0, cap: 0, strip: trimmed && ends ? 0 : null }
          if (turn > 0) return square
            ? { face: ends ? outer : front, cap: ends ? capOut : -capIn, strip: cover((ends ? strip : outer) - post / 2) }
            : { face: outer * miter, cap: capOut * miter, strip: cover(strip * miter - post / 2) }
          return square
            ? { face: ends ? -front : -outer, cap: ends ? capIn : -capOut, strip: cover(-(ends ? outer : strip) - post / 2) }
            : { face: outer * miter + 0.012, cap: -capIn * miter, strip: cover(strip * miter - post / 2) }
        },
        drawStrip(s) {
          standing(parts, height - capThick - 0.02, post, thick, { x: s, y: 0.02 + (height - capThick) / 2, z: outer + thick / 2 })
        },
        loose: { face: post / 2, cap: post / 2 + 0.012, strip: kind === 'horizontal-wood' ? 0 : null },
      },
      drawBay(from, to, ends) {
        const middle = (from + to) / 2
        const [a, b] = [from + post / 2, to - post / 2]
        surface(parts, from - (ends?.from ?? 0), to + (ends?.to ?? 0), front)
        topOf(parts, from, to, front - 0.012, { from: a, to: b })
        if (kind === 'horizontal-wood') {
          // The back of the bay: a stud halfway and a rail under the cap.
          standing(parts, boardTop - ground, 3.5 * IN, 1.5 * IN, { x: middle, y: (boardTop + ground) / 2, z: railZ })
          for (const y of [0.24, boardTop - 0.06]) for (const side of [-1, 1]) {
            const half = (to - from) / 2 - post / 2 - 1.75 * IN
            if (half > 0.03) lying(parts, half, 3.5 * IN, 1.5 * IN, { x: middle + side * (1.75 * IN + half / 2), y, z: railZ })
          }
        } else for (const y of railHeights) lying(parts, b - a, 3.5 * IN, 1.5 * IN, { x: middle, y, z: railZ })
        if (!topped) return
        const [capFrom, capTo] = [from - (ends?.capFrom ?? 0), to + (ends?.capTo ?? 0)]
        lying(parts, capTo - capFrom - 0.002, 0.15, capThick, { x: (capFrom + capTo) / 2, y: height - capThick / 2, z: 0.018, pitch: QUARTER }, 0.12)
      },
      leaf: {
        back: front - 1.5 * IN - 0.007,
        front: outer,
        draw(target, width) {
          const frameZ = 0.75 * IN
          const boardZ = 1.5 * IN + 0.007
          const stile = 3.5 * IN
          const bottom = ground + 0.02
          const top = height - (topped ? capThick : 0.12)
          surface(target, 0, width, boardZ)
          topOf(target, 0, width, boardZ - 0.012, { from: stile, to: width - stile })
          const posts = [stile / 2, ...(width > 1.7 ? [width / 2] : []), width - stile / 2]
          for (const x of posts) standing(target, top - bottom, stile, 1.5 * IN, { x, y: (top + bottom) / 2, z: frameZ })
          const [low, high] = [bottom + stile / 2 + 0.1, Math.min(top, boardTop) - stile / 2 - (topped ? 0 : 0.02)]
          for (let i = 0; i + 1 < posts.length; i++) {
            const [a, b] = [posts[i] + stile / 2, posts[i + 1] - stile / 2]
            for (const y of [low, high]) lying(target, b - a, stile, 1.5 * IN, { x: (a + b) / 2, y, z: frameZ })
            // The brace carries the free corner back down to the lower hinge.
            const dy = high - low - stile
            lying(target, Math.hypot(b - a, dy) - 0.05, stile, 1.3 * IN, { x: (a + b) / 2, y: (low + high) / 2, z: frameZ - 0.002, roll: Math.atan2(dy, b - a) })
          }
          if (topped) lying(target, width, thick * layers + 1.5 * IN + 0.012, capThick, { x: width / 2, y: height - capThick / 2, z: (thick * layers + 1.5 * IN) / 2 + 0.008, pitch: QUARTER })
        },
      },
    }
  }

  /** Boards in turn on both sides of the rails. Straight on it looks closed, at an angle light comes through. */
  function shadowbox(): Style {
    const post = 3.5 * IN
    const thick = 0.019
    const ground = 0.045
    const wide = 5.5 * IN
    const half = 0.75 * IN
    const tall = height - ground
    const rails = height > 2 ? [0.24, height * 0.36, height * 0.64, height - 0.2] : height > 1.4 ? [0.24, height * 0.5, height - 0.2] : [0.24, height - 0.2]

    function boards(target: Parts, from: number, to: number, z: number) {
      const count = Math.max(1, Math.round((to - from - wide) / (4.5 * IN)))
      const pitch = (to - from - wide) / count
      for (let i = 0; i <= count; i++) target.add(shapes.clipped(Math.round(tall * 1000) / 1000, wide, thick, 0.03), main, { x: from + wide / 2 + pitch * i, y: ground + tall / 2, z: z + (i % 2 ? -1 : 1) * (half + thick / 2), roll: QUARTER, tint: shade(0.3) })
    }

    return {
      post,
      drawPost(s, _gateSide, extra = 0) {
        const high = height + 0.045 + extra
        standing(parts, high, post, post, { x: s, y: high / 2 })
        cap(parts, s, high - 0.003, post, main)
      },
      drawBay(from, to) {
        const [a, b] = [from + post / 2, to - post / 2]
        for (const y of rails) lying(parts, b - a, 3.5 * IN, half * 2, { x: (a + b) / 2, y, z: 0 })
        boards(parts, a, b, 0)
      },
      leaf: {
        back: -half - thick,
        front: half + thick,
        draw(target, width) {
          const z = half + thick
          for (const y of rails) lying(target, width - 0.02, 3.5 * IN, half * 2, { x: width / 2, y, z })
          boards(target, 0, width, z)
          const [low, high] = [rails[0], rails[rails.length - 1]]
          lying(target, Math.hypot(width - 0.2, high - low) - 0.08, 3.5 * IN, half * 1.7, { x: width / 2, y: (low + high) / 2, z: z - 0.001, roll: Math.atan2(high - low, width - 0.2) })
        },
      },
    }
  }

  function aluminum(): Style {
    const post = design.height >= 6 ? 2.5 * IN : 2 * IN
    const slim = 0.625 * IN
    const railTall = 1.1 * IN
    const railDepth = 1 * IN
    const ground = 0.05
    const spear = design.style === 'aluminum-spear'
    const rings = design.style === 'aluminum-ornamental'
    const top = spear ? height - 0.17 : height - railTall / 2
    // Two rails close together at the top is what makes these profiles recognizable.
    const second = top - (rings ? 0.118 : 0.16)
    const rails = [top, second, 0.15, ...(design.height >= 6 ? [height * 0.5] : [])]
    const tip = shapes.once('spear', () => {
      const profile = [[0, 0], [0.0105, 0.001], [0.012, 0.008], [0.0085, 0.013], [0.0062, 0.02], [0.0118, 0.036], [0.0095, 0.05], [0.0045, 0.078], [0, 0.092]].map(([x, y]) => new THREE.Vector2(x, y))
      return new THREE.LatheGeometry(profile, 12)
    })
    const ring = shapes.once('scroll', () => new THREE.TorusGeometry(0.0385, 0.0052, 10, 36))

    function panel(target: Parts, from: number, to: number, z: number, bottom: number) {
      const middle = (from + to) / 2
      for (const y of rails) target.add(shapes.box(to - from + 0.006, railTall, railDepth, 0.002), main, { x: middle, y, z })
      const count = Math.max(0, Math.round((to - from) / 0.113) - 1)
      const pitch = (to - from) / (count + 1)
      const upTo = spear ? height - 0.09 : height - railTall + 0.004
      for (let i = 0; i <= count; i++) {
        if (rings) target.add(ring, main, { x: from + pitch * (i + 0.5), y: (top + second) / 2, z })
        if (!i) continue
        const x = from + pitch * i
        target.add(shapes.box(slim, upTo - bottom, slim, 0.0015), main, { x, y: (bottom + upTo) / 2, z })
        if (spear) target.add(tip, main, { x, y: upTo - 0.002, z })
      }
    }

    return {
      post,
      drawPost(s, _gateSide, extra = 0) {
        const tall = height + (spear ? 0.02 : 0.045) + extra
        parts.add(shapes.box(post, tall, post, 0.003), main, { x: s, y: tall / 2 })
        cap(parts, s, tall - 0.002, post, main)
      },
      drawBay(from, to) { panel(parts, from + post / 2, to - post / 2, 0, ground) },
      leaf: {
        back: -0.0205,
        front: 0.0205,
        draw(target, width) {
          const frame = 0.041
          const bottom = ground + 0.01
          const tall = (spear ? top + railTall / 2 : height) - bottom
          for (const x of [frame / 2, width - frame / 2]) target.add(shapes.box(frame, tall, frame, 0.003), main, { x, y: bottom + tall / 2, z: frame / 2 })
          panel(target, frame, width - frame, frame / 2, bottom + 0.02)
          if (width > 1.7) target.add(shapes.box(Math.hypot(width - 0.1, second - 0.15) - 0.03, 0.022, 0.012, 0.002), main, { x: width / 2, y: (second + 0.15) / 2, z: 0.006, roll: Math.atan2(second - 0.15, width - 0.1) })
        },
      },
    }
  }

  function chainLink(): Style {
    const post = 2.375 * IN
    const radius = post / 2
    const slats = design.style === 'chain-link-slats'
    const rail = 0.021
    const mesh = materials.weave(design.finish)
    const cell = 0.0737
    const low = 0.03
    const slat = slats ? materials.setting.plain(`slat-${design.finish}`, design.finish === 'black' ? new THREE.Color(0.026, 0.03, 0.028) : new THREE.Color(0.2, 0.225, 0.22), 0.6) : null
    const pipe = (long: number, r: number) => shapes.once(`pipe ${long.toFixed(3)} ${r}`, () => new THREE.CylinderGeometry(r, r, long, 20, 1, true))
    const across = (target: Parts, from: number, to: number, y: number, z: number, r: number) => target.add(pipe(to - from, r), main, { x: (from + to) / 2, y, z, roll: QUARTER })

    function stand(s: number, r: number, extra = 0) {
      const tall = height + 0.012 + extra
      parts.add(pipe(tall, r), main, { x: s, y: tall / 2 })
      parts.add(shapes.once(`dome ${r.toFixed(4)}`, () => new THREE.SphereGeometry(r * 1.12, 22, 10, 0, Math.PI * 2, 0, QUARTER)), main, { x: s, y: tall - 0.004, scale: [1, 0.72, 1] })
      parts.add(shapes.once(`collar ${r.toFixed(4)}`, () => new THREE.CylinderGeometry(r * 1.13, r * 1.13, 0.03, 22)), main, { x: s, y: tall - 0.017 })
    }

    function woven(target: Parts, from: number, to: number, bottom: number, top: number, z: number) {
      const [wide, tall] = [to - from, top - bottom]
      const sheet = shapes.once(`mesh ${wide.toFixed(3)} ${tall.toFixed(3)}`, () => {
        const geometry = new THREE.PlaneGeometry(wide, tall)
        const { position, uv } = geometry.attributes
        for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) + wide / 2) / cell, (position.getY(i) + tall / 2) / cell)
        return geometry
      })
      if (slat) {
        const count = Math.floor(wide / cell)
        const start = from + (wide - count * cell) / 2
        for (let i = 0; i < count; i++) target.add(shapes.box(0.06, tall - 0.03, 0.0035, 0.001), slat, { x: start + cell * (i + 0.5), y: (bottom + top) / 2, z: z - 0.003, tint: shade(0.05) })
      }
      target.add(sheet, mesh, { x: (from + to) / 2, y: (bottom + top) / 2, z })
    }

    return {
      post,
      drawPost: (s, gateSide, extra) => stand(s, gateSide ? radius * 1.12 : radius, extra),
      corner: {
        drawPost: (extra) => stand(0, radius * 1.12, extra),
        // The meshes meet at the outer edge of the corner post.
        joint: (_turn, miter) => ({ face: Math.max(-radius, Math.min(radius * 1.6, radius * miter)), cap: 0, strip: null }),
        loose: { face: radius * 0.4, cap: 0, strip: null },
      },
      drawBay(from, to, ends) {
        across(parts, from + radius * 0.8, to - radius * 0.8, height - rail, 0, rail)
        parts.add(pipe(to - from, 0.0028), main, { x: (from + to) / 2, y: low + 0.012, z: radius + 0.001, roll: QUARTER })
        woven(parts, from - (ends?.from ?? 0), to + (ends?.to ?? 0), low, height - 0.004, radius + 0.003)
        const tie = shapes.once('tie', () => new THREE.TorusGeometry(0.0245, 0.0018, 6, 20))
        for (let s = from + 0.4; s < to - 0.2; s += 0.6) parts.add(tie, main, { x: s, y: height - rail, z: 0.003, yaw: QUARTER })
        for (const y of [height * 0.25, height * 0.5, height * 0.75]) parts.add(shapes.once('band', () => new THREE.CylinderGeometry(radius * 1.06, radius * 1.06, 0.018, 20)), main, { x: from, y })
      },
      leaf: {
        back: -rail,
        front: rail,
        draw(target, width) {
          const [bottom, top] = [0.075, height - rail]
          for (const y of [bottom, top, ...(height > 1.4 ? [(bottom + top) / 2] : [])]) across(target, rail, width - rail, y, rail, rail * 0.94)
          const uprights = [rail, ...(width > 1.9 ? [width / 2] : []), width - rail]
          for (const x of uprights) target.add(pipe(top - bottom + rail * 2, rail), main, { x, y: (bottom + top) / 2, z: rail })
          woven(target, rail, width - rail, bottom, top, rail * 2 + 0.002)
        },
      },
    }
  }

  /** Grooved boards slotted into slim metal posts. */
  function composite(): Style {
    const post = 2.75 * IN
    const upright = design.style === 'composite-vertical'
    const deep = 0.022
    const low = 0.05
    const [railTall, railDepth] = [0.045, 0.036]
    const top = height - lattice

    function boards(target: Parts, from: number, to: number, bottom: number, high: number, z: number) {
      const wide = 0.146
      const [span, length] = upright ? [to - from, high - bottom] : [high - bottom, to - from]
      const count = Math.max(1, Math.round(span / wide))
      const pitch = span / count
      target.add(shapes.box(to - from, high - bottom, 0.006, 0.001), black, { x: (from + to) / 2, y: (bottom + high) / 2, z })
      const board = shapes.grooved(Math.round(length * 1000) / 1000, Math.round((pitch - 0.0055) * 10000) / 10000, deep)
      for (let i = 0; i < count; i++) target.add(board, main, upright
        ? { x: from + pitch * (i + 0.5), y: (bottom + high) / 2, z, roll: QUARTER, tint: shade(0.12) }
        : { x: (from + to) / 2, y: bottom + pitch * (i + 0.5), z, tint: shade(0.12) })
    }
    function fill(target: Parts, from: number, to: number, bottom: number, z: number) {
      const middle = (from + to) / 2
      for (const y of [bottom + railTall / 2, ...(lattice ? [top] : []), height - railTall / 2]) target.add(shapes.box(to - from + 0.004, railTall, railDepth, 0.003), black, { x: middle, y, z })
      boards(target, from, to, bottom + railTall - 0.004, (lattice ? top - railTall / 2 : height - railTall) + 0.004, z)
      if (lattice) crossed(target, from, to, top + railTall / 2 - 0.003, height - railTall + 0.003, z)
    }

    return {
      post,
      drawPost(s, _gateSide, extra = 0) {
        const tall = height + 0.02 + extra
        parts.add(shapes.box(post, tall, post, 0.0035), black, { x: s, y: tall / 2 })
        cap(parts, s, tall - 0.002, post, black)
      },
      drawBay(from, to) { fill(parts, from + post / 2, to - post / 2, low, 0) },
      leaf: {
        back: -railDepth / 2,
        front: railDepth / 2,
        draw(target, width) {
          const frame = 0.05
          const bottom = low + 0.012
          for (const x of [frame / 2, ...(width > 1.9 ? [width / 2] : []), width - frame / 2]) target.add(shapes.box(frame, height - bottom, railDepth + 0.002, 0.003), black, { x, y: (height + bottom) / 2, z: railDepth / 2 })
          fill(target, frame, width - frame, bottom, railDepth / 2)
        },
      },
    }
  }
}
