'use client'

/* eslint-disable @next/next/no-img-element */
import { useState } from 'react'
import { MoveHorizontal } from 'lucide-react'
import h from './home.module.css'

/** The same yard from the same spot, without and with a fence. Drag it, use the arrow keys, or press one of the two words. */
export function BeforeAfter({ alt }: { alt: string }) {
  const [at, setAt] = useState(54)
  const [free, setFree] = useState(false)
  const go = (to: number) => { setFree(false); setAt(to) }
  return (
    <figure className={h.pair}>
      <div className={h.pairFrame} style={{ '--at': `${at}%` } as React.CSSProperties} data-free={free || undefined}>
        <img src="/fence/pair/after.webp" srcSet="/fence/pair/after-s.webp 900w, /fence/pair/after.webp 1800w" sizes="(max-width: 900px) 100vw, 1000px" alt={alt} loading="lazy" draggable={false} />
        <img className={h.pairBefore} src="/fence/pair/before.webp" srcSet="/fence/pair/before-s.webp 900w, /fence/pair/before.webp 1800w" sizes="(max-width: 900px) 100vw, 1000px" alt="The same yard before, open to the neighbors" loading="lazy" draggable={false} />
        <span className={h.pairEdge} aria-hidden><i><MoveHorizontal size={20} /></i></span>
        <input
          type="range" min={0} max={100} step={1} value={at} aria-label="Compare before and after" aria-valuetext={at > 90 ? 'Before' : at < 10 ? 'With the fence' : `${at} percent before`}
          onPointerDown={() => setFree(true)} onKeyDown={() => setFree(true)} onChange={(event) => setAt(Number(event.target.value))}
        />
      </div>
      <figcaption>
        <span className={h.toggle} role="group" aria-label="Show">
          <button type="button" aria-pressed={at > 90} onClick={() => go(100)}>Before</button>
          <button type="button" aria-pressed={at < 10} onClick={() => go(0)}>With the fence</button>
        </span>
        <span>A concept in our sample yard, not a finished job.</span>
      </figcaption>
    </figure>
  )
}
