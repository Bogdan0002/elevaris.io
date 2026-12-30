'use client'

import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { colors, pickupImage, shades, type PaintColor } from './palette'
import s from './paint.module.css'

/* eslint-disable @next/next/no-img-element */
/** The truck on the first screen. It starts in primer and gets sprayed in every color that is picked. */
export function ColorTruck({ color }: { color: PaintColor }) {
  const [coat, setCoat] = useState({ under: 'primer', over: '', turn: 0 })
  useEffect(() => {
    let live = true
    const next = new Image()
    next.src = pickupImage(color.name)
    // Only start once the picture is there, so the spray never runs over an empty spot.
    next.decode().catch(() => undefined).then(() => {
      if (live) setCoat(({ under, over, turn }) => (over === color.name ? { under, over, turn } : { under: over || under, over: color.name, turn: turn + 1 }))
    })
    return () => { live = false }
  }, [color.name])
  return <figure className={s.truck}>
    <img src={pickupImage(coat.under)} alt={coat.over ? '' : 'Classic pickup in primer under studio lights'} fetchPriority="high" />
    {coat.over && <img key={coat.turn} className={s.coat} src={pickupImage(coat.over)} alt={'Classic pickup in ' + coat.over + ' under studio lights'} />}
    {coat.over && <span key={'mist' + coat.turn} aria-hidden className={s.mist} />}
    <figcaption>Concept image</figcaption>
  </figure>
}

export function ColorPicker({ color, onColor }: { color: PaintColor; onColor: (color: PaintColor) => void }) {
  const loaded = useRef(false)
  const load = () => {
    if (loaded.current) return
    loaded.current = true
    colors.forEach(item => { new Image().src = pickupImage(item.name) })
  }
  return <div className={s.picker} onPointerEnter={load} onFocus={load}>
    <p><span>Tap a color</span> <strong aria-live="polite">{color.name}</strong></p>
    <div role="group" aria-label="Truck color">
      {colors.map(item => <button key={item.hex} type="button" data-hero-color={item.name} aria-label={item.name} title={item.name} aria-pressed={item === color} onClick={() => onColor(item)}>
        <span style={{ backgroundColor: item.hex, color: shades(item.hex).on }}>{item === color && <Check />}</span>
      </button>)}
    </div>
  </div>
}
