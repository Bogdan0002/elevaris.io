import * as THREE from 'three'
import type { FenceDesign } from '@/lib/fence/design'
import { Parts, clearParts, seeded, type Placement, type Shapes } from './kit'
import type { Materials } from './materials'

/** One world scale for everything: 1 unit is 1 meter. */
export const FT = 0.3048
const IN = 0.0254

/** The front run along x, and how far the sides go back to the house wall. */
export const RUN = 4.8
export const DEPTH = 5

/** How far a bay's face and cap reach past the post center at a joint, and where the cover strip over it sits. */
export interface Joint {
  face: number
  cap: number
  strip: number | null
}

interface Style {
  /** Post thickness along the run. */
  post: number
  drawPost: (s: number, gateSide?: -1 | 1) => void
  /** For faces that run past the posts, so they meet properly where the line turns. `ends` is true for the run that stops at the corner. */
  corner?: { drawPost: () => void; joint: (turn: number, miter: number, ends: boolean) => Joint; drawStrip: (s: number) => void; loose: Joint }
  /** One bay between two post centers. `ends` makes the face reach past a post center, by so many meters. */
  drawBay: (from: number, to: number, ends?: { from?: number; to?: number; capFrom?: number; capTo?: number }) => void
  /** A gate leaf from x=0 at the hinge. `back` is the z of its rear face in the fence, where the hinge pins sit. */
  leaf: { back: number; front: number; draw: (parts: Parts, width: number) => void }
}

/** Where the opening is. The path in the garden follows it. */
export function gateOpening(post: number) {
  const width = 4 * FT
  return { from: 0, to: width + post, clear: width, center: (width + post) / 2 }
}
export const GATE_CENTER = gateOpening(0.1).center

export const OPEN_ANGLE = THREE.MathUtils.degToRad(85)

export interface BuiltFence {
  group: THREE.Group
  /** Turn this around y to swing the gate. It sits on the hinge pins. */
  leaf: THREE.Group | null
  dispose: () => void
}

export function buildFence(design: FenceDesign, shapes: Shapes, materials: Materials): BuiltFence {
  const group = new THREE.Group()
  const { parts, style, drawGate } = fenceKit(design, shapes, materials)

  // ---- Front run ----
  const posts = [-RUN, -RUN / 2, 0, RUN / 2, RUN]
  const opening = gateOpening(style.post)
  if (design.gate === 'walk') {
    // The left bays stay where they are. The gate takes its opening first, the right side is divided over what is left.
    const middle = (opening.to + RUN) / 2
    posts.splice(3, 1, opening.to, middle)
  }
  posts.forEach((s, i) => {
    const next = posts[i + 1]
    const gateHere = design.gate === 'walk'
    style.drawPost(s, gateHere && s === 0 ? 1 : gateHere && s === opening.to ? -1 : undefined)
    if (next === undefined || (gateHere && s === 0)) return
    style.drawBay(s, next, { from: gateHere && s === opening.to ? style.post / 2 : 0, to: gateHere && next === 0 ? style.post / 2 : 0 })
  })

  // ---- Side runs back to the house. Their good side faces out as well. ----
  const sides: [THREE.Matrix4, number[], number][] = [
    [new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(-RUN, 0, -DEPTH), [0.06, DEPTH / 2, DEPTH], 2],
    [new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(RUN, 0, 0), [0, DEPTH / 2, DEPTH - 0.06], 0],
  ]
  for (const [frame, stops, corner] of sides) {
    parts.frame = frame
    stops.forEach((s, i) => {
      if (i !== corner) style.drawPost(s)
      if (i < 2) style.drawBay(s, stops[i + 1])
    })
  }
  parts.frame = new THREE.Matrix4()

  const leaf = design.gate === 'walk' ? drawGate(opening) : null
  if (leaf) group.add(leaf)
  parts.build(group)

  return {
    group,
    leaf,
    dispose() {
      if (leaf) clearParts(leaf)
      clearParts(group)
    },
  }
}

/** The parts of one design, ready to be placed along any straight run. `parts.frame` says where that run is. */
export function fenceKit(design: FenceDesign, shapes: Shapes, materials: Materials) {
  const parts = new Parts()
  const height = design.height * FT
  const random = seeded(design.style.length * 97 + design.height)
  const main = materials.fence(design.finish)
  const black = materials.metal('hardware')
  const style = { 'vinyl-privacy': vinyl, 'horizontal-wood': wood, 'flat-top-aluminum': aluminum }[design.style]()
  return { parts, style, height, drawGate }

  /** Hinges, latch and leaf between two gate posts. Returns the leaf; it belongs in the same frame as the run. */
  function drawGate(opening: { from: number; to: number }) {
    const gap = 0.012
    const face = style.post / 2
    const leaf = new THREE.Group()
    leaf.position.set(opening.from + face + gap, 0, style.leaf.back)
    const width = opening.to - opening.from - style.post - gap * 2
    const leafParts = new Parts()
    // Inside the leaf, z=0 is the rear face and the hinge pins stand at x=0.
    style.leaf.draw(leafParts, width)
    const thick = style.leaf.front - style.leaf.back
    const hingeHeights = [0.26, height - 0.27]
    const barrel = shapes.once('hinge-barrel', () => new THREE.CylinderGeometry(0.0095, 0.0095, 0.1, 14))
    const knuckle = shapes.once('hinge-knuckle', () => new THREE.CylinderGeometry(0.0115, 0.0115, 0.014, 14))
    for (const y of hingeHeights) {
      leafParts.add(barrel, black, { x: -gap / 2, y, z: -0.009 })
      for (const step of [-0.045, 0, 0.045]) leafParts.add(knuckle, black, { x: -gap / 2, y: y + step, z: -0.009 })
      leafParts.add(shapes.box(design.style === 'flat-top-aluminum' ? 0.045 : 0.2, 0.045, 0.005, 0.002), black, { x: design.style === 'flat-top-aluminum' ? 0.022 : 0.1, y, z: -0.003 })
      // The half that stays on the post.
      parts.add(shapes.box(0.004, 0.09, 0.05, 0.001), black, { x: opening.from + face + 0.003, y, z: style.leaf.back + 0.02 })
      parts.add(shapes.box(0.05, 0.09, 0.005, 0.002), black, { x: opening.from + face - 0.024, y, z: -face - 0.002 })
    }
    // Latch: plate and lever on both sides of the leaf, the catch on the post.
    const latchY = Math.min(0.98, height - 0.3)
    const latchX = width - 0.045
    for (const side of [1, -1]) {
      const z = side === 1 ? thick : 0
      leafParts.add(shapes.box(0.042, 0.17, 0.007, 0.003), black, { x: latchX, y: latchY, z: z + side * 0.0035 })
      leafParts.add(shapes.once('latch-stem', () => new THREE.CylinderGeometry(0.008, 0.008, 0.04, 12)), black, { x: latchX, y: latchY + 0.03, z: z + side * 0.022, pitch: Math.PI / 2 })
      leafParts.add(shapes.box(0.115, 0.016, 0.014, 0.006), black, { x: latchX - 0.045, y: latchY + 0.03, z: z + side * 0.044 })
    }
    leafParts.add(shapes.box(0.022, 0.03, 0.016, 0.003), black, { x: width + 0.004, y: latchY + 0.03, z: thick / 2 })
    parts.add(shapes.box(0.005, 0.09, 0.034, 0.002), black, { x: opening.to - face - 0.003, y: latchY + 0.03, z: style.leaf.back + thick / 2 })
    leafParts.build(leaf)
    return leaf
  }

  // ---- Styles ----------------------------------------------------------------------------------

  /** Small differences from board to board. */
  function shade(amount: number) {
    const light = 1 - amount + random() * amount * 1.4
    return new THREE.Color(light, light * (1 - random() * amount * 0.3), light * (1 - random() * amount * 0.4))
  }

  function vinyl(): Style {
    const post = 5 * IN
    const ground = 0.05
    const rail = 5.5 * IN
    const railDepth = 1.75 * IN
    const boardDepth = 0.022
    const cap = shapes.once('vinyl-cap', () => {
      const geometry = new THREE.CylinderGeometry(0.012, 0.099, 0.046, 4, 1).rotateY(Math.PI / 4).toNonIndexed()
      geometry.computeVertexNormals()
      return geometry
    })

    /** Interlocking boards. Their softened edges meet in a real V, which is what draws the seams. */
    function boards(target: Parts, from: number, to: number, bottom: number, top: number, z: number) {
      const count = Math.max(1, Math.round((to - from) / (6 * IN)))
      const pitch = (to - from) / count
      // The tongues inside the joints. Without them the sun would shine through every seam.
      target.add(shapes.box(to - from, top - bottom, 0.007, 0.001), main, { x: (from + to) / 2, y: (bottom + top) / 2, z })
      for (let i = 0; i < count; i++) {
        target.add(shapes.box(pitch, top - bottom, boardDepth, 0.0065), main, { x: from + pitch * (i + 0.5), y: (bottom + top) / 2, z, tint: shade(0.012) })
      }
    }

    return {
      post,
      drawPost(s) {
        const tall = height + 0.035
        parts.add(shapes.box(post, tall, post, 0.007), main, { x: s, y: tall / 2 })
        parts.add(shapes.box(post + 0.02, 0.026, post + 0.02, 0.005), main, { x: s, y: tall + 0.01 })
        parts.add(cap, main, { x: s, y: tall + 0.045 })
      },
      drawBay(from, to) {
        const [a, b] = [from + post / 2, to - post / 2]
        const long = b - a + 0.012
        const middle = (a + b) / 2
        parts.add(shapes.box(long, rail, railDepth, 0.006), main, { x: middle, y: ground + rail / 2 })
        parts.add(shapes.box(long, rail, railDepth, 0.006), main, { x: middle, y: height - rail / 2 })
        boards(parts, a, b, ground + rail - 0.02, height - rail + 0.02, 0)
      },
      leaf: {
        back: -railDepth / 2,
        front: railDepth / 2,
        draw(target, width) {
          const z = railDepth / 2
          const stile = 3.5 * IN
          const bottom = ground + 0.012
          const tall = height - bottom
          for (const x of [stile / 2, width - stile / 2]) target.add(shapes.box(stile, tall, railDepth, 0.006), main, { x, y: bottom + tall / 2, z })
          for (const y of [bottom + rail / 2, height - rail / 2]) target.add(shapes.box(width - stile * 2 + 0.01, rail, railDepth - 0.004, 0.005), main, { x: width / 2, y, z })
          boards(target, stile, width - stile, bottom + rail - 0.02, height - rail + 0.02, z)
        },
      },
    }
  }

  function wood(): Style {
    const post = 3.5 * IN
    const thick = 0.019
    const gap = 0.0065
    const ground = 0.045
    const capThick = 1.5 * IN
    const front = post / 2
    const faceZ = front + thick / 2
    const field = height - capThick - ground
    const rows = Math.round(field / (5.5 * IN + gap))
    const pitch = field / rows
    const quarter = Math.PI / 2

    function lying(target: Parts, length: number, wide: number, deep: number, place: Placement, amount = 0.2) {
      target.add(shapes.box(length, wide, deep, 0.0035, true), main, { tint: shade(amount), ...place })
    }
    const standing = (target: Parts, length: number, wide: number, deep: number, place: Placement) => lying(target, length, wide, deep, { roll: quarter, ...place }, 0.14)

    /** Horizontal boards with a lap behind each gap, so the seams are dark lines instead of daylight. */
    function boards(target: Parts, from: number, to: number, z: number) {
      const middle = (from + to) / 2
      for (let row = 0; row < rows; row++) {
        const y = ground + pitch * (row + 0.5)
        lying(target, to - from - 0.002, pitch - gap, thick, { x: middle, y, z }, 0.3)
        if (row) target.add(shapes.box(to - from - 0.004, 0.032, 0.007, 0.001, true), main, { x: middle, y: y - pitch / 2, z: z - thick / 2 - 0.001, tint: new THREE.Color(0.42, 0.38, 0.36) })
      }
    }

    return {
      post,
      drawPost(s, gateSide) {
        const tall = height - capThick
        standing(parts, tall, post, post, { x: s, y: tall / 2 })
        // The trim covers the joint between two bays. Beside a gate it lines up with the opening.
        standing(parts, tall - 0.02, post, thick, { x: s, y: 0.02 + tall / 2, z: front + thick * 1.5 })
        if (gateSide) lying(parts, post + 0.02, 0.15, capThick, { x: s - gateSide * 0.01, y: height - capThick / 2 + 0.0005, z: 0.018, pitch: quarter })
      },
      corner: {
        drawPost() {
          standing(parts, height - capThick, post, post, { x: 0, y: (height - capThick) / 2 })
        },
        joint(turn, miter, ends) {
          const [outer, strip] = [front + thick, front + thick * 2]
          const [capOut, capIn] = [0.093, 0.057]
          const square = Math.abs(Math.abs(turn) - 90) < 1
          if (Math.abs(turn) < 3) return { face: 0, cap: 0, strip: ends ? 0 : null }
          if (turn > 0) return square
            ? { face: ends ? outer : front, cap: ends ? capOut : -capIn, strip: (ends ? strip : outer) - post / 2 }
            : { face: outer * miter, cap: capOut * miter, strip: strip * miter - post / 2 }
          return square
            ? { face: ends ? -front : -outer, cap: ends ? capIn : -capOut, strip: -(ends ? outer : strip) - post / 2 }
            : { face: outer * miter + 0.012, cap: -capIn * miter, strip: strip * miter - post / 2 }
        },
        drawStrip(s) {
          standing(parts, height - capThick - 0.02, post, thick, { x: s, y: 0.02 + (height - capThick) / 2, z: front + thick * 1.5 })
        },
        loose: { face: post / 2, cap: post / 2 + 0.012, strip: 0 },
      },
      drawBay(from, to, ends) {
        const middle = (from + to) / 2
        boards(parts, from - (ends?.from ?? 0), to + (ends?.to ?? 0), faceZ)
        // The back of the bay: a stud halfway and a rail under the cap.
        standing(parts, height - capThick - ground, 3.5 * IN, 1.5 * IN, { x: middle, y: (height - capThick + ground) / 2, z: front - 0.75 * IN - 0.007 })
        for (const y of [0.24, height - capThick - 0.06]) for (const side of [-1, 1]) {
          const half = (to - from) / 2 - post / 2 - 1.75 * IN
          if (half > 0.03) lying(parts, half, 3.5 * IN, 1.5 * IN, { x: middle + side * (1.75 * IN + half / 2), y, z: front - 0.75 * IN - 0.007 })
        }
        const [capFrom, capTo] = [from - (ends?.capFrom ?? 0), to + (ends?.capTo ?? 0)]
        lying(parts, capTo - capFrom - 0.002, 0.15, capThick, { x: (capFrom + capTo) / 2, y: height - capThick / 2, z: 0.018, pitch: quarter }, 0.12)
      },
      leaf: {
        back: front - 1.5 * IN - 0.007,
        front: front + thick,
        draw(target, width) {
          const frameZ = 0.75 * IN
          const boardZ = 1.5 * IN + 0.007 + thick / 2
          const stile = 3.5 * IN
          const bottom = ground + 0.02
          const top = height - capThick
          boards(target, 0, width, boardZ)
          for (const x of [stile / 2, width - stile / 2]) standing(target, top - bottom, stile, 1.5 * IN, { x, y: (top + bottom) / 2, z: frameZ })
          const [low, high] = [bottom + stile / 2 + 0.1, top - stile / 2]
          for (const y of [low, high]) lying(target, width - stile * 2, stile, 1.5 * IN, { x: width / 2, y, z: frameZ })
          // The brace carries the free corner back down to the lower hinge.
          const [dx, dy] = [width - stile * 2, high - low - stile]
          lying(target, Math.hypot(dx, dy) - 0.05, stile, 1.3 * IN, { x: width / 2, y: (low + high) / 2, z: frameZ - 0.002, roll: Math.atan2(dy, dx) })
          lying(target, width, thick + 1.5 * IN + 0.012, capThick, { x: width / 2, y: height - capThick / 2, z: (thick + 1.5 * IN) / 2 + 0.008, pitch: quarter })
        },
      },
    }
  }

  function aluminum(): Style {
    const post = 2 * IN
    const picket = 0.625 * IN
    const railTall = 1.1 * IN
    const railDepth = 1 * IN
    const ground = 0.05
    // Two rails close together at the top is what makes this profile recognizable.
    const rails = [height - railTall / 2, height - 0.175, 0.15, ...(design.height === 6 ? [height * 0.5] : [])]

    function panel(target: Parts, from: number, to: number, z: number, bottom: number) {
      const middle = (from + to) / 2
      for (const y of rails) target.add(shapes.box(to - from + 0.006, railTall, railDepth, 0.002), main, { x: middle, y, z })
      const count = Math.max(0, Math.round((to - from) / 0.113) - 1)
      const pitch = (to - from) / (count + 1)
      const tall = height - railTall - bottom + 0.004
      for (let i = 1; i <= count; i++) target.add(shapes.box(picket, tall, picket, 0.0015), main, { x: from + pitch * i, y: bottom + tall / 2, z })
    }

    return {
      post,
      drawPost(s) {
        const tall = height + 0.045
        parts.add(shapes.box(post, tall, post, 0.003), main, { x: s, y: tall / 2 })
        parts.add(shapes.box(post + 0.008, 0.012, post + 0.008, 0.003), main, { x: s, y: tall + 0.005 })
      },
      drawBay(from, to) {
        panel(parts, from + post / 2, to - post / 2, 0, ground)
      },
      leaf: {
        back: -0.0205,
        front: 0.0205,
        draw(target, width) {
          const frame = 0.041
          const bottom = ground + 0.01
          for (const x of [frame / 2, width - frame / 2]) target.add(shapes.box(frame, height - bottom, frame, 0.003), main, { x, y: (height + bottom) / 2, z: frame / 2 })
          panel(target, frame, width - frame, frame / 2, bottom + 0.02)
        },
      },
    }
  }
}
