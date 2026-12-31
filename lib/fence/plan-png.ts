import { drawPlan } from './plan-drawing'
import type { FenceRequest } from './request'

/**
 * The plan as a PNG, for emails: mail programs show neither SVG nor drawings in code. Written by hand because it has to
 * give the same picture in the browser, where the demo shows the email, and on the server, which has no image library.
 */

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb
/** Sharp on phones too. The email shows it at half the size. */
const SCALE = 2
const WIDTH = 500, HEIGHT = 300
const STEPS = 5

/** Letters as dots in five columns. Neighbors get joined into strokes, which looks like handwriting on a plan. */
const FONT: Record<string, string> = {
  0: '3e5149453e', 1: '00427f4000', 2: '4261514946', 3: '2141454b31', 4: '1814127f10', 5: '2745454539', 6: '3c4a494930', 7: '0171090503', 8: '3649494936', 9: '064949291e',
  A: '7e1111117e', B: '7f49494936', C: '3e41414122', D: '7f4141221c', E: '7f49494941', F: '7f09090901', G: '3e4149497a', H: '7f0808087f', I: '00417f4100', J: '2040413f01', K: '7f08142241', L: '7f40404040', M: '7f020c027f',
  N: '7f0408107f', O: '3e4141413e', P: '7f09090906', Q: '3e4151215e', R: '7f09192946', S: '4649494931', T: '01017f0101', U: '3f4040403f', V: '1f2040201f', W: '3f4038403f', X: '6314081463', Y: '0708700807', Z: '6151494543',
  a: '2054545478', b: '7f48444438', c: '3844444420', d: '384444487f', e: '3854545418', f: '087e090102', g: '0c5252523e', h: '7f08040478', i: '00447d4000', j: '2040443d00', k: '7f10284400', l: '00417f4000', m: '7c04180478',
  n: '7c08040478', o: '3844444438', p: '7c14141408', q: '081414187c', r: '7c08040408', s: '4854545420', t: '043f444020', u: '3c4040207c', v: '1c2040201c', w: '3c4030403c', x: '4428102844', y: '0c5050503c', z: '4464544c44',
  '.': '0060600000', ',': '0050300000', '-': '0808080808', '–': '0808080808',
}
const UNIT = 0.105
const measure = (text: string, size: number) => text.length * size * UNIT * 6

export interface PlanPicture { base64: string; width: number; height: number }

export function planPng(request: Pick<FenceRequest, 'plan' | 'gates'>, colors: { ink: string; action: string; accent: string }): PlanPicture | null {
  const plan = drawPlan(request, WIDTH, HEIGHT, measure)
  if (!plan) return null
  const foot = 22, width = WIDTH * SCALE, height = Math.ceil(plan.height + foot) * SCALE
  const pixels = new Uint8Array(width * height)
  const top = (y: number) => plan.height - y

  /** One stroke with soft edges. Colors sit in the palette in steps from paper to full, so stronger always wins. */
  function stroke(x1: number, y1: number, x2: number, y2: number, wide: number, color: number) {
    const [ax, ay, bx, by, half] = [x1 * SCALE, y1 * SCALE, x2 * SCALE, y2 * SCALE, (wide * SCALE) / 2]
    const [dx, dy] = [bx - ax, by - ay], long = dx * dx + dy * dy
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - half - 1)); y <= Math.min(height - 1, Math.max(ay, by) + half + 1); y += 1) {
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - half - 1)); x <= Math.min(width - 1, Math.max(ax, bx) + half + 1); x += 1) {
        const at = long ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long)) : 0
        const step = Math.round(Math.max(0, Math.min(1, half + 0.5 - Math.hypot(x - ax - at * dx, y - ay - at * dy))) * STEPS)
        const now = pixels[y * width + x]
        if (step && (now === 0 || step >= ((now - 1) % STEPS) + 1)) pixels[y * width + x] = color * STEPS + step
      }
    }
  }
  function dashed(points: readonly (readonly [number, number])[], wide: number, color: number, on?: number, off = 0) {
    let used = 0
    for (let i = 1; i < points.length; i += 1) {
      const [[x1, y1], [x2, y2]] = [points[i - 1], points[i]], long = Math.hypot(x2 - x1, y2 - y1)
      if (!on || !long) { stroke(x1, top(y1), x2, top(y2), wide, color); continue }
      for (let at = -used; at < long; at += on + off) {
        const [from, to] = [Math.max(0, at) / long, Math.min(long, at + on) / long]
        if (to > from) stroke(x1 + (x2 - x1) * from, top(y1 + (y2 - y1) * from), x1 + (x2 - x1) * to, top(y1 + (y2 - y1) * to), wide, color)
      }
      used = (used + long) % (on + off)
    }
  }
  function write(text: string, x: number, base: number, size: number, color: number, wide: number) {
    const unit = size * UNIT
    Array.from(text).forEach((letter, i) => {
      const code = FONT[letter]
      if (!code) return
      const lit = (column: number, row: number) => column >= 0 && column < 5 && row >= 0 && row < 7 && Boolean((parseInt(code.slice(column * 2, column * 2 + 2), 16) >> row) & 1)
      const at = (column: number, row: number): [number, number] => [x + (i * 6 + column + 0.5) * unit, base - (6 - row) * unit]
      for (let column = 0; column < 5; column += 1) for (let row = 0; row < 7; row += 1) {
        if (!lit(column, row)) continue
        const from = at(column, row)
        stroke(...from, ...from, wide, color)
        if (lit(column + 1, row)) stroke(...from, ...at(column + 1, row), wide, color)
        if (lit(column, row + 1)) stroke(...from, ...at(column, row + 1), wide, color)
        for (const side of [-1, 1]) if (lit(column + side, row + 1) && !lit(column + side, row) && !lit(column, row + 1)) stroke(...from, ...at(column + side, row + 1), wide, color)
      }
    })
  }

  const [INK, ACTION, ACCENT] = [0, 1, 2]
  const LOOK = { fence: [3, ACTION], open: [1, INK, 2, 4], gate: [2.4, ACCENT, 4, 3], leaf: [1.6, ACCENT], swing: [0.9, ACCENT, 2, 3], slide: [1.4, ACCENT], leader: [0.7, INK] } as const
  for (const line of plan.lines) { const [wide, color, on, off] = LOOK[line.kind] as readonly number[]; dashed(line.points, wide, color, on, off) }
  for (const [x, y] of plan.posts) for (const row of [-1.6, 0, 1.6]) stroke(x - 1.6, top(y) + row, x + 1.6, top(y) + row, 2.4, INK)
  for (const label of plan.labels) write(label.text, label.x + (label.width - measure(label.text, label.size * 1.12)) / 2, top(label.y), label.size * 1.12, label.kind === 'gate' ? ACCENT : INK, label.kind === 'corner' ? 1.7 : 1.25)
  const end = 8 + plan.scale.width, low = plan.height + foot - 8
  for (const [x1, y1, x2, y2] of [[8, low, end, low], [8, low - 5, 8, low], [end, low - 5, end, low]]) stroke(x1, y1, x2, y2, 1.1, INK)
  write(`${plan.scale.feet} ft`, end + 6, low, 9.5, INK, 1.1)

  const palette: Rgb[] = [[255, 255, 255]]
  for (const color of [colors.ink, colors.action, colors.accent].map(rgb)) for (let step = 1; step <= STEPS; step += 1) palette.push(color.map((part) => Math.round(255 + ((part - 255) * step) / STEPS)) as Rgb)
  return { base64: base64(png(pixels, width, height, palette)), width: width / SCALE, height: height / SCALE }
}

// ---- The file format -------------------------------------------------------------------------

const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = (bytes: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < bytes.length; i += 1) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const four = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]

/** Deflate with its built-in code table, and only repeats of the byte before. A plan is mostly paper, so that is enough. */
function squeeze(data: Uint8Array): number[] {
  const out: number[] = [0x78, 0x01]
  let hold = 0, held = 0
  const bits = (value: number, count: number) => { for (let i = 0; i < count; i += 1) { hold |= ((value >> i) & 1) << held; held += 1; if (held === 8) { out.push(hold); hold = 0; held = 0 } } }
  const code = (value: number, count: number) => { for (let i = count - 1; i >= 0; i -= 1) bits((value >> i) & 1, 1) }
  const symbol = (n: number) => (n < 144 ? code(0x30 + n, 8) : n < 256 ? code(0x190 + n - 144, 9) : n < 280 ? code(n - 256, 7) : code(0xc0 + n - 280, 8))
  const again = (length: number) => {
    if (length === 258) symbol(285)
    else if (length < 11) symbol(254 + length)
    else { const extra = Math.floor(Math.log2(length - 3)) - 2, part = (length - 3) >> extra; symbol(257 + extra * 4 + part); bits((length - 3) & ((1 << extra) - 1), extra) }
    code(0, 5)
  }
  bits(1, 1); bits(1, 2)
  for (let i = 0; i < data.length;) {
    let run = 0
    while (i && run < 258 && i + run < data.length && data[i + run] === data[i - 1]) run += 1
    if (run >= 3) { again(run); i += run } else { symbol(data[i]); i += 1 }
  }
  symbol(256)
  if (held) bits(0, 8 - held)
  let a = 1, b = 0
  for (let i = 0; i < data.length; i += 1) { a = (a + data[i]) % 65521; b = (b + a) % 65521 }
  return [...out, ...four(((b << 16) | a) >>> 0)]
}

/** Four bits per dot, so at most 16 colors. */
function png(pixels: Uint8Array, width: number, height: number, palette: Rgb[]): Uint8Array {
  const row = Math.ceil(width / 2) + 1, data = new Uint8Array(row * height)
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) data[y * row + 1 + (x >> 1)] |= pixels[y * width + x] << (x & 1 ? 0 : 4)
  const part = (name: string, body: ArrayLike<number>) => { const tagged = Uint8Array.from([...Array.from(name, (letter) => letter.charCodeAt(0)), ...Array.from(body)]); return [...four(body.length), ...Array.from(tagged), ...four(crc(tagged))] }
  return Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...part('IHDR', [...four(width), ...four(height), 4, 3, 0, 0, 0]), ...part('PLTE', palette.flat()), ...part('IDAT', squeeze(data)), ...part('IEND', [])])
}

function base64(bytes: Uint8Array): string {
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...Array.from(bytes.subarray(i, i + 8192)))
  return btoa(text)
}
