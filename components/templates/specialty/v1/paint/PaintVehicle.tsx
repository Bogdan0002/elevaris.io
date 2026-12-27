'use client'

import { useEffect, useRef } from 'react'
import { PARTS_SCENES, type PartsVehicle } from '@/lib/previews/specialty/parts-map'
import { bodywork, tones, type Finish, type PaintView } from './palette'
import s from './paint.module.css'

interface VehicleProps {
  vehicle: PartsVehicle
  view: PaintView
  paint?: { hex: string; name: string; finish: Finish }
  replay?: number
}

export function PaintVehicle({ vehicle, view, paint, replay }: VehicleProps) {
  const { image } = PARTS_SCENES[vehicle][view]
  const canvas = useRef<HTMLCanvasElement>(null)
  const { hex, finish } = paint || {}
  useEffect(() => {
    const layer = canvas.current
    if (!layer || !hex || !finish) return
    const context = layer.getContext('2d', { willReadFrequently: true })
    if (!context) return
    const source = new Image()
    source.onload = () => {
      const w = layer.width = source.naturalWidth
      const h = layer.height = source.naturalHeight
      context.clip(new Path2D(bodywork[vehicle][view]), 'evenodd')
      context.drawImage(source, 0, 0)
      const frame = context.getImageData(0, 0, w, h)
      const pixels = frame.data
      const lut = tones(hex, finish)
      for (let i = 0; i < pixels.length; i += 4) {
        if (!pixels[i + 3]) continue
        const luma = (54 * pixels[i] + 183 * pixels[i + 1] + 19 * pixels[i + 2]) >> 8
        const color = lut[luma]
        // A fixed grain stays still while the comparison handle moves.
        const noise = Math.imul(i ^ (i >>> 9), 0x45d9f3b)
        const grain = finish === 'Metallic' ? (((noise ^ (noise >>> 16)) & 255) / 255 - 0.5) * 14 : 0
        for (let c = 0; c < 3; c++) pixels[i + c] = color[c] + grain
      }
      context.putImageData(frame, 0, 0)
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        layer.animate([
          { clipPath: 'polygon(0 0, 0 0, -25% 100%, 0 100%)' },
          { clipPath: 'polygon(0 0, 125% 0, 100% 100%, 0 100%)' },
        ], { duration: replay ? 980 : 730, easing: 'cubic-bezier(.45,0,.2,1)' })
      }
    }
    source.src = image
    return () => { source.onload = null }
  }, [vehicle, view, hex, finish, image, replay])

  const body = vehicle === 'car' ? 'car' : 'pickup'
  return <div className={view === 'driver' ? s.side : s.end}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={image} alt={(paint ? paint.name + ' in ' + paint.finish : 'Original') + ' ' + body + ', ' + (view === 'driver' ? 'side' : view) + ' view'} />
    {paint && <canvas key={image} ref={canvas} aria-hidden /> }
  </div>
}
