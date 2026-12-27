'use client'

import { useEffect, useRef } from 'react'
import type { SceneAir } from '@/lib/previews/specialty/room-map'

type Point = [number, number]
const between = (low: number, high: number) => low + Math.random() * (high - low)
const along = (line: Point[], share: number): Point => {
  const lengths = line.slice(1).map((point, index) => Math.hypot(point[0] - line[index][0], point[1] - line[index][1]))
  let rest = share * lengths.reduce((sum, value) => sum + value, 0)
  for (let index = 0; index < lengths.length; index += 1) {
    if (rest <= lengths[index] || index === lengths.length - 1) {
      const part = lengths[index] ? rest / lengths[index] : 0
      return [line[index][0] + (line[index + 1][0] - line[index][0]) * part, line[index][1] + (line[index + 1][1] - line[index][1]) * part]
    }
    rest -= lengths[index]
  }
  return line[0]
}

/**
 * What goes on in the picture by itself: rain that spills over a full gutter and runs off through a clean one,
 * dust in the air, grease that drips. `clean` runs from 0 (all dirty) to 1 and changes what happens while the visitor works.
 */
export function Atmosphere({ air, clean, on, size }: { air: SceneAir; clean: number; on: boolean; size: [number, number] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const now = useRef(clean)
  now.current = clean
  const [width, height] = size

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !on) return
    const pen = canvas.getContext('2d')!
    let frame = 0
    let seen = false
    let last = performance.now()
    let level = now.current

    const drops = Array.from({ length: 150 }, () => ({ x: between(-80, width), y: between(-height, height), speed: between(1050, 1750), size: between(16, 46), light: between(0.12, 0.4) }))
    const threads = (air.spill || []).flatMap((spill, group) => Array.from({ length: spill.count }, (_, index) => ({ group, share: (index + Math.random()) / spill.count, wide: between(1.2, 5.5), keep: Math.random(), phase: Math.random() * 400, wave: Math.random() * 6 })))
    const rings: Array<{ x: number; y: number; born: number }> = []
    const motes = Array.from({ length: air.dust ? 150 : 0 }, () => ({ life: Math.random(), speed: between(0.09, 0.3), x: Math.random(), y: Math.random(), angle: Math.random() * Math.PI * 2, size: between(1.5, 6.5), keep: Math.random(), tone: ['#8d877f', '#a59d93', '#6f6962', '#c0b8ab'][Math.floor(Math.random() * 4)] }))
    const breeze = Array.from({ length: air.dust ? 9 : 0 }, (_, index) => ({ at: Math.random(), y: (index + 0.5) / 9, speed: between(0.16, 0.3), bend: between(-60, 60) }))
    const grease = (air.drip || []).flatMap((drip) => Array.from({ length: drip.count }, () => ({ drip, at: along(drip.line, Math.random()), wait: between(0, 2.6), keep: Math.random(), fall: 0, size: between(3, 7) })))

    const water = (line: Point[], wide: number[], strength: number, time: number) => {
      pen.lineCap = 'round'
      pen.lineJoin = 'round'
      for (let index = 1; index < line.length; index += 1) {
        const [a, b] = [line[index - 1], line[index]]
        const middle = (wide[index - 1] + wide[index]) / 2
        pen.setLineDash([])
        pen.globalAlpha = 0.5 * strength
        pen.strokeStyle = '#a9c9dc'
        pen.lineWidth = middle
        pen.beginPath(); pen.moveTo(...a); pen.lineTo(...b); pen.stroke()
        for (let streak = 0; streak < 5; streak += 1) {
          const off = ((streak + 0.5) / 5 - 0.5) * 0.82
          pen.globalAlpha = (0.35 + 0.1 * streak) * strength
          pen.strokeStyle = streak % 2 ? '#ffffff' : '#dceefa'
          pen.lineWidth = Math.max(1, middle * 0.05)
          pen.setLineDash([26 + streak * 9, 20 + streak * 13])
          pen.lineDashOffset = -(time * (420 + streak * 70)) % 10000
          const [nx, ny] = [-(b[1] - a[1]), b[0] - a[0]]
          const long = Math.hypot(nx, ny) || 1
          pen.beginPath()
          pen.moveTo(a[0] + (nx / long) * wide[index - 1] * off, a[1] + (ny / long) * wide[index - 1] * off)
          pen.lineTo(b[0] + (nx / long) * wide[index] * off, b[1] + (ny / long) * wide[index] * off)
          pen.stroke()
        }
      }
      pen.setLineDash([])
    }

    const tick = (stamp: number) => {
      const step = Math.min(0.05, (stamp - last) / 1000)
      last = stamp
      const time = stamp / 1000
      level += (now.current - level) * Math.min(1, step * 3)
      const dirt = 1 - level
      pen.clearRect(0, 0, width, height)

      if (air.rain) {
        for (const line of air.run || []) if (level > 0.08) water(line.line, line.wide, Math.min(1, level * 1.15), time)
        if (air.drain && level > 0.3) {
          const [x, y] = air.drain
          pen.strokeStyle = '#ffffff'
          pen.lineWidth = 2
          for (let ring = 0; ring < 3; ring += 1) {
            const grow = 1 - ((time * 0.9 + ring / 3) % 1)
            pen.globalAlpha = 0.6 * level * (1 - grow * 0.6)
            pen.beginPath(); pen.ellipse(x, y, 22 + grow * 40, 11 + grow * 20, -0.12, 0, Math.PI * 2); pen.stroke()
          }
        }
        pen.lineCap = 'round'
        for (const thread of threads) {
          if (thread.keep > dirt * 1.05) continue
          const spill = air.spill![thread.group]
          const [x, y] = along(spill.line, thread.share)
          const reach = spill.fall * (0.9 + 0.1 * Math.sin(time * 3 + thread.wave))
          const out = (spill.out || 0) * (0.8 + 0.2 * Math.sin(time * 2 + thread.wave))
          const sway = Math.sin(time * 5 + thread.wave) * 3
          pen.strokeStyle = thread.wave > 3 ? 'rgba(255,255,255,0.95)' : 'rgba(205,228,241,0.95)'
          pen.globalAlpha = 0.34 + 0.3 * Math.min(1, dirt)
          pen.lineWidth = thread.wide * (spill.thick || 1)
          pen.setLineDash([42 + thread.phase * 0.2, 12, 20, 16])
          pen.lineDashOffset = -(time * 900 + thread.phase)
          pen.beginPath()
          pen.moveTo(x, y)
          pen.quadraticCurveTo(x + out, y + 6, x + out + sway, y + reach)
          pen.stroke()
          if (spill.splash && Math.random() < step * 2.4) rings.push({ x: x + out + between(-16, 16), y: y + reach, born: stamp })
        }
        pen.setLineDash([])
        for (const spot of air.pour || []) if (level > 0.35 && Math.random() < step * 9) rings.push({ x: spot[0] + between(-22, 22), y: spot[1] + between(-5, 5), born: stamp })
        pen.strokeStyle = '#ffffff'
        for (let index = rings.length - 1; index >= 0; index -= 1) {
          const age = (stamp - rings[index].born) / 520
          if (age >= 1) { rings.splice(index, 1); continue }
          pen.globalAlpha = (1 - age) * 0.7
          pen.lineWidth = 1.6
          pen.beginPath(); pen.ellipse(rings[index].x, rings[index].y, 3 + age * 20, 1.4 + age * 7, 0, 0, Math.PI * 2); pen.stroke()
        }
        pen.strokeStyle = '#e9f4fb'
        pen.lineWidth = 1.5
        for (const drop of drops) {
          drop.y += drop.speed * step
          drop.x += drop.speed * step * 0.11
          if (drop.y > height) { drop.y = between(-120, -20); drop.x = between(-80, width) }
          pen.globalAlpha = drop.light
          pen.beginPath(); pen.moveTo(drop.x, drop.y); pen.lineTo(drop.x + drop.size * 0.11, drop.y + drop.size); pen.stroke()
        }
      }

      if (air.dust) {
        const { from, tunnel } = air.dust
        const [left, top, wide, tall] = from
        for (const mote of motes) {
          mote.life += mote.speed * step
          if (mote.life > 1) { mote.life = 0; mote.x = Math.random(); mote.y = Math.random(); mote.angle = Math.random() * Math.PI * 2 }
          if (mote.keep > dirt) continue
          const { life } = mote
          // Down a duct everything comes at you, out of a vent it drifts into the room.
          const far = tunnel ? life ** 2.2 * width * 0.72 : life * 300
          const x = left + mote.x * wide + (tunnel ? Math.cos(mote.angle) * far : (mote.x - 0.5) * far * 1.6 + Math.sin(time + mote.angle) * 26)
          const y = top + mote.y * tall + (tunnel ? Math.sin(mote.angle) * far * 0.6 : (mote.y - 0.55) * far * 1.3 - life * 46 + Math.cos(time * 0.8 + mote.angle) * 18)
          pen.globalAlpha = Math.min(1, life * 6) * (1 - life) * 0.95
          pen.fillStyle = mote.tone
          pen.beginPath(); pen.ellipse(x, y, mote.size * (0.6 + life * (tunnel ? 2.6 : 1.3)), mote.size * (0.45 + life * (tunnel ? 1.8 : 1)), mote.angle + time * 0.5, 0, Math.PI * 2); pen.fill()
        }
        if (level > 0.55) {
          pen.strokeStyle = tunnel ? '#e6f4ff' : '#8cc4ea'
          pen.lineCap = 'round'
          for (const line of breeze) {
            line.at = (line.at + line.speed * step) % 1
            pen.globalAlpha = Math.sin(line.at * Math.PI) * (level - 0.55) * (tunnel ? 0.85 : 1.1)
            pen.lineWidth = 3
            const y = top + line.y * tall
            const x = left + wide / 2
            const spread = line.y - 0.5
            const side = line.bend > 0 ? 1 : -1
            const point = (share: number): Point => tunnel
              ? [x + side * share ** 2 * 620, y + spread * share ** 2 * 620 + Math.sin(share * 5 + time) * 10]
              : [x + side * (wide * 0.3 + share * 380), y - share * 90 + Math.sin(share * 6 + line.bend) * 18 + spread * share * 120]
            pen.beginPath()
            for (let bit = 0; bit <= 8; bit += 1) { const [px, py] = point(Math.max(0, line.at - 0.16 + bit * 0.02)); if (bit) pen.lineTo(px, py); else pen.moveTo(px, py) }
            pen.stroke()
          }
        }
      }

      for (const drop of grease) {
        if (drop.keep > dirt) { drop.fall = 0; continue }
        if (drop.wait > 0) { drop.wait -= step; continue }
        drop.fall += step
        const hang = Math.min(1, drop.fall / 0.9)
        const free = Math.max(0, drop.fall - 0.9)
        const y = drop.at[1] + hang * 16 + 620 * free * free
        if (y > drop.drip.floor) { drop.at = along(drop.drip.line, Math.random()); drop.fall = 0; drop.wait = between(0.2, 2.6); rings.push({ x: drop.at[0], y: -50, born: stamp }); continue }
        const long = 1 + Math.min(2.2, free * 5) + hang * 0.6
        pen.globalAlpha = 0.95
        pen.fillStyle = '#8a5514'
        pen.beginPath(); pen.ellipse(drop.at[0], y, drop.size * 0.8, drop.size * long, 0, 0, Math.PI * 2); pen.fill()
        pen.fillStyle = 'rgba(255,222,150,0.75)'
        pen.beginPath(); pen.arc(drop.at[0] - drop.size * 0.25, y - drop.size * 0.3, drop.size * 0.22, 0, Math.PI * 2); pen.fill()
      }
      pen.globalAlpha = 1
      frame = window.requestAnimationFrame(tick)
    }

    // Nothing is drawn while it is off the screen.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === seen) return
      seen = entry.isIntersecting
      window.cancelAnimationFrame(frame)
      if (seen) { last = performance.now(); frame = window.requestAnimationFrame(tick) }
    })
    observer.observe(canvas)
    return () => { observer.disconnect(); window.cancelAnimationFrame(frame); pen.clearRect(0, 0, width, height) }
  }, [air, on, width, height])

  return <canvas ref={ref} width={width} height={height} data-air={on} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
}
