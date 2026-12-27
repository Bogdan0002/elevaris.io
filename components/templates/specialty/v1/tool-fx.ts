import type { WashTool } from '@/lib/previews/specialty/types'

// What flies, drips and steams when one of the cleaning tools touches the picture.
// Everything is in pixels of the picture (1280 wide), time is in milliseconds.

export interface ToolLook {
  image: string
  /** Where the working edge sits in the tool's own picture, 0 to 1. */
  grip: [number, number]
  /** Size of the tool's picture compared to the brush radius. */
  size: number
  /** Brush radius on the picture. */
  brush: number
  /** 0 is a soft edge, close to 1 leaves a sharp stripe. */
  edge: number
  /** How far it leans or turns with the hand. `follow` turns the handle the way it is pulled. */
  lean: number | 'follow'
  /** The nozzle hovers this far (in brush radii) from the spot it hits. */
  away?: [number, number]
}

export const TOOL_LOOKS: Record<WashTool, ToolLook> = {
  squeegee: { image: '/room-studio/tool-squeegee.webp', grip: [0.5, 0.235], size: 3.1, brush: 92, edge: 0.88, lean: 'follow' },
  jet: { image: '/room-studio/tool-jet.webp', grip: [0.065, 0.05], size: 4.4, brush: 78, edge: 0.84, lean: 7, away: [0.95, 0.85] },
  steam: { image: '/room-studio/tool-steam.webp', grip: [0.5, 0.78], size: 2.95, brush: 92, edge: 0.86, lean: 10 },
  vacuum: { image: '/room-studio/tool-brush.webp', grip: [0.5, 0.49], size: 2.35, brush: 88, edge: 0.55, lean: 0 },
  scoop: { image: '/room-studio/tool-scoop.webp', grip: [0.27, 0.2], size: 3.7, brush: 74, edge: 0.5, lean: 14 },
  scraper: { image: '/room-studio/tool-scraper.webp', grip: [0.33, 0.21], size: 3.3, brush: 84, edge: 0.7, lean: 12 },
}

type Kind = 'leaf' | 'crumb' | 'bubble' | 'drip' | 'puff' | 'spray' | 'lint' | 'goo'
export interface Particle { kind: Kind; x: number; y: number; vx: number; vy: number; g: number; r: number; born: number; life: number; turn: number; color: string }

const LEAVES = ['#8a4b1f', '#b0672a', '#6d3a17', '#c98436', '#54331a', '#99591f']
const LINT = ['#8d877f', '#a59d93', '#746e67', '#b9b1a6']
const GOO = ['#7a4a12', '#9c6418', '#5b350c', '#b87a22']
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]
const between = (low: number, high: number) => low + Math.random() * (high - low)
export const LIMIT = 460

/** One touch of the tool. `dirty` says if there was still something to take off here. */
export function spawn(list: Particle[], tool: WashTool, x: number, y: number, brush: number, dirty: boolean, now: number) {
  const add = (kind: Kind, part: Partial<Particle>) => {
    if (list.length < LIMIT) list.push({ kind, x, y, vx: 0, vy: 0, g: 0, r: 6, born: now, life: 900, turn: between(-6, 6), color: '#fff', ...part })
  }
  const around = (reach = 0.9): [number, number] => { const angle = Math.random() * Math.PI * 2; const far = Math.sqrt(Math.random()) * brush * reach; return [x + Math.cos(angle) * far, y + Math.sin(angle) * far] }
  if (tool === 'scoop') {
    if (!dirty) return
    for (let index = 0; index < 2; index += 1) { const [px, py] = around(); add('leaf', { x: px, y: py, vx: between(-230, 260), vy: between(-560, -190), g: 1150, r: between(11, 25), life: between(900, 1500), color: pick(LEAVES) }) }
    for (let index = 0; index < 3; index += 1) { const [px, py] = around(); add('crumb', { x: px, y: py, vx: between(-200, 200), vy: between(-380, -60), g: 1300, r: between(1.5, 5), life: between(500, 900), color: pick(['#2d2017', '#40301f', '#1f1711']) }) }
  } else if (tool === 'squeegee') {
    if (Math.random() < 0.55) { const [px, py] = around(1); add('bubble', { x: px, y: py + brush * 0.2, vx: between(-12, 12), vy: between(20, 110), r: between(2, 8), life: between(500, 1300) }) }
    if (Math.random() < 0.3) add('drip', { x: x + between(-brush, brush), y: y + brush * 0.35, vy: between(120, 420), r: between(1.5, 3.4), life: between(600, 1300), color: dirty ? 'rgba(214,205,186,0.75)' : 'rgba(235,246,255,0.8)' })
  } else if (tool === 'jet') {
    for (let index = 0; index < 3; index += 1) { const angle = Math.random() * Math.PI * 2; add('spray', { x: x + Math.cos(angle) * brush * 0.5, y: y + Math.sin(angle) * brush * 0.4, vx: Math.cos(angle) * between(160, 620), vy: Math.sin(angle) * between(120, 380) - 120, g: 900, r: between(1.2, 3), life: between(240, 560) }) }
    if (Math.random() < 0.6) { const [px, py] = around(0.8); add('puff', { x: px, y: py, vx: between(-90, 60), vy: between(-90, -10), r: between(34, 78), life: between(500, 1100) }) }
    if (dirty && Math.random() < 0.5) add('drip', { x: x + between(-brush, brush), y: y + brush * 0.5, vx: between(-26, 26), vy: between(120, 360), r: between(2, 5), life: between(700, 1500), color: 'rgba(84,72,52,0.5)' })
  } else if (tool === 'steam') {
    if (Math.random() < 0.6) add('puff', { x: x + between(-brush, brush), y: y - brush * 0.1, vx: between(-30, 30), vy: between(-190, -70), r: between(30, 74), life: between(900, 1900) })
    if (dirty && Math.random() < 0.6) { const [px, py] = around(); add('lint', { x: px, y: py, r: between(1.5, 4), life: between(220, 420), color: '#6f5a40' }) }
  } else if (tool === 'vacuum') {
    if (!dirty) return
    for (let index = 0; index < 5; index += 1) { const angle = Math.random() * Math.PI * 2; const far = brush * between(0.9, 2.1); add('lint', { x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far, r: between(2, 9), life: between(260, 620), color: pick(LINT) }) }
  } else {
    if (!dirty) return
    for (let index = 0; index < 2; index += 1) { const [px, py] = around(); add('goo', { x: px, y: py + brush * 0.3, vx: between(-60, 60), vy: between(-60, 90), g: 900, r: between(4, 13), life: between(700, 1300), color: pick(GOO) }) }
    if (Math.random() < 0.7) { const [px, py] = around(0.8); add('bubble', { x: px, y: py, vx: between(-10, 10), vy: between(15, 70), r: between(3, 10), life: between(500, 1100) }) }
  }
}

let cloud: HTMLCanvasElement | undefined
/** A soft white puff, drawn once and stamped from then on. */
export function puff(): HTMLCanvasElement {
  if (cloud) return cloud
  cloud = document.createElement('canvas')
  cloud.width = 128
  cloud.height = 128
  const pen = cloud.getContext('2d')!
  const soft = pen.createRadialGradient(64, 64, 0, 64, 64, 64)
  soft.addColorStop(0, 'rgba(255,255,255,0.55)')
  soft.addColorStop(0.45, 'rgba(255,255,255,0.26)')
  soft.addColorStop(1, 'rgba(255,255,255,0)')
  pen.fillStyle = soft
  pen.fillRect(0, 0, 128, 128)
  return cloud
}

/** `to` is where the tool is right now, for things that get sucked in. */
export function draw(pen: CanvasRenderingContext2D, item: Particle, now: number, to: [number, number]) {
  const age = (now - item.born) / item.life
  const seconds = (now - item.born) / 1000
  let x = item.x + item.vx * seconds
  let y = item.y + item.vy * seconds + 0.5 * item.g * seconds * seconds
  pen.globalAlpha = Math.min(1, (1 - age) * 2)
  pen.fillStyle = item.color
  if (item.kind === 'leaf') {
    const { r } = item
    pen.save()
    pen.translate(x, y)
    pen.rotate(item.turn * (0.4 + seconds))
    pen.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(seconds * 7 + item.turn)))
    pen.beginPath()
    pen.moveTo(-r, 0)
    pen.quadraticCurveTo(-r * 0.3, -r * 0.8, r, 0)
    pen.quadraticCurveTo(-r * 0.3, r * 0.8, -r, 0)
    pen.fill()
    pen.strokeStyle = 'rgba(40,22,8,0.55)'
    pen.lineWidth = 1.2
    pen.beginPath()
    pen.moveTo(-r * 1.35, 0)
    pen.lineTo(r * 0.8, 0)
    pen.stroke()
    pen.restore()
  } else if (item.kind === 'bubble') {
    const r = item.r * (1 - age * 0.35)
    pen.globalAlpha = (1 - age) * 0.9
    pen.fillStyle = 'rgba(244,249,255,0.7)'
    pen.strokeStyle = 'rgba(255,255,255,0.95)'
    pen.lineWidth = 1.1
    pen.beginPath()
    pen.arc(x, y, r, 0, Math.PI * 2)
    pen.fill()
    pen.stroke()
  } else if (item.kind === 'drip') {
    pen.strokeStyle = item.color
    pen.lineCap = 'round'
    pen.lineWidth = item.r
    pen.beginPath()
    pen.moveTo(x, Math.max(item.y, y - 90))
    pen.lineTo(x, y)
    pen.stroke()
    pen.beginPath()
    pen.arc(x, y, item.r * 1.1, 0, Math.PI * 2)
    pen.fill()
  } else if (item.kind === 'puff') {
    const r = item.r * (0.6 + age * 1.5)
    pen.globalAlpha = (1 - age) * Math.min(1, age * 8) * 0.85
    pen.drawImage(puff(), x - r, y - r, r * 2, r * 2)
  } else if (item.kind === 'spray') {
    pen.strokeStyle = 'rgba(240,249,255,0.9)'
    pen.lineWidth = item.r
    pen.beginPath()
    pen.moveTo(x, y)
    pen.lineTo(x - item.vx * 0.022, y - (item.vy + item.g * seconds) * 0.022)
    pen.stroke()
  } else if (item.kind === 'lint') {
    // Falls into the tool, faster the closer it gets, with a little swirl.
    const pull = age * age
    const swirl = Math.sin(age * 5 + item.turn) * (1 - age) * 22
    x = item.x + (to[0] - item.x) * pull + swirl
    y = item.y + (to[1] - item.y) * pull - swirl * 0.5
    pen.globalAlpha = Math.min(1, age * 5) * 0.9
    pen.beginPath()
    pen.ellipse(x, y, item.r * (1.2 - age * 0.6), item.r * (0.8 - age * 0.4), item.turn + age * 5, 0, Math.PI * 2)
    pen.fill()
  } else {
    const stretch = item.kind === 'goo' ? 1 + Math.min(1.4, Math.abs(item.vy + item.g * seconds) / 420) : 1
    pen.beginPath()
    pen.ellipse(x, y, item.r / Math.sqrt(stretch), item.r * stretch, 0, 0, Math.PI * 2)
    pen.fill()
    if (item.kind === 'goo') {
      pen.fillStyle = 'rgba(255,226,160,0.6)'
      pen.beginPath()
      pen.arc(x - item.r * 0.25, y - item.r * 0.4 * stretch, item.r * 0.2, 0, Math.PI * 2)
      pen.fill()
    }
  }
}

/** The fan of water between the nozzle and the spot it hits. */
export function drawJet(pen: CanvasRenderingContext2D, from: [number, number], to: [number, number], brush: number) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  const long = Math.hypot(dx, dy) || 1
  const [nx, ny] = [(-dy / long) * brush * 0.85, (dx / long) * brush * 0.85]
  const fan = pen.createLinearGradient(from[0], from[1], to[0], to[1])
  fan.addColorStop(0, 'rgba(255,255,255,0.95)')
  fan.addColorStop(0.5, 'rgba(236,247,255,0.5)')
  fan.addColorStop(1, 'rgba(236,247,255,0.22)')
  pen.globalAlpha = 1
  pen.fillStyle = fan
  pen.beginPath()
  pen.moveTo(from[0] - nx * 0.04, from[1] - ny * 0.04)
  pen.lineTo(to[0] - nx, to[1] - ny)
  pen.quadraticCurveTo(to[0] + dx * 0.16, to[1] + dy * 0.16, to[0] + nx, to[1] + ny)
  pen.lineTo(from[0] + nx * 0.04, from[1] + ny * 0.04)
  pen.fill()
  pen.strokeStyle = 'rgba(255,255,255,0.75)'
  for (let index = 0; index < 9; index += 1) {
    const side = Math.random() * 2 - 1
    pen.lineWidth = 0.8 + Math.random() * 1.8
    pen.beginPath()
    pen.moveTo(from[0], from[1])
    pen.lineTo(to[0] + nx * side, to[1] + ny * side)
    pen.stroke()
  }
}
