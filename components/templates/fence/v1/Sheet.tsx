'use client'

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import t from './studio.module.css'

export type Snap = 'low' | 'half' | 'full'

/** The same question as in studio.module.css. */
const SIDE = '(min-width: 900px), (orientation: landscape) and (min-width: 640px)'
export function useSidePanel() {
  const [side, setSide] = useState(false)
  useEffect(() => {
    const query = matchMedia(SIDE)
    const read = () => setSide(query.matches)
    read()
    query.addEventListener('change', read)
    return () => query.removeEventListener('change', read)
  }, [])
  return side
}

/**
 * On a phone the panel is a sheet with three heights: only the title and the buttons, about half, or everything. On a
 * wide screen the same panel stands beside the scene and none of this shows. The scene above gets the room that is left
 * once the sheet has settled, never while a finger is moving it.
 */
export function Sheet({ snap, onSnap, head, foot, label, children }: { snap: Snap; onSnap: (snap: Snap) => void; head: ReactNode; foot?: ReactNode; label: string; children?: ReactNode }) {
  const sheet = useRef<HTMLElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const [sizes, setSizes] = useState({ low: 150, half: 380, full: 700 })
  const [height, setHeight] = useState<number | null>(null)
  const side = useSidePanel()
  /** The click that follows a drag is not a click. */
  const dragged = useRef(false)
  const drag = useRef<{ y: number; from: number; last: number; speed: number; at: number; moved: boolean } | null>(null)

  useEffect(() => {
    const room = sheet.current!.parentElement!
    const measure = () => {
      // A last measurement can arrive after the panel has closed.
      if (!top.current) return
      const all = room.clientHeight
      const low = top.current.offsetHeight + (end.current?.offsetHeight ?? 0)
      setSizes({ low, half: Math.min(all - 170, Math.max(low + 118, Math.round(all * 0.47))), full: all - 6 })
    }
    measure()
    const watcher = new ResizeObserver(measure)
    for (const element of [room, top.current!, end.current]) if (element) watcher.observe(element)
    return () => watcher.disconnect()
  }, [])
  // Full covers the scene, so the scene keeps the size it has at half and nothing is drawn anew.
  const under = snap === 'low' ? sizes.low : sizes.half
  useEffect(() => { sheet.current!.parentElement!.style.setProperty('--sheet', `${under}px`) }, [under])

  function down(event: ReactPointerEvent) {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { y: event.clientY, from: sheet.current!.offsetHeight, last: event.clientY, speed: 0, at: event.timeStamp, moved: false }
  }
  function move(event: ReactPointerEvent) {
    const now = drag.current
    if (!now) return
    if (Math.abs(event.clientY - now.y) > 5) now.moved = true
    now.speed = (now.last - event.clientY) / Math.max(1, event.timeStamp - now.at)
    now.last = event.clientY
    now.at = event.timeStamp
    if (now.moved) setHeight(Math.min(sizes.full, Math.max(sizes.low, now.from + now.y - event.clientY)))
  }
  function up() {
    const now = drag.current
    drag.current = null
    dragged.current = Boolean(now?.moved)
    if (!now?.moved || height === null) return
    const reach = height + now.speed * 160
    const [next] = (Object.entries(sizes) as [Snap, number][]).sort((a, b) => Math.abs(a[1] - reach) - Math.abs(b[1] - reach))
    setHeight(null)
    onSnap(next[0])
  }

  return (
    <section ref={sheet} className={t.sheet} aria-label={label} data-snap={snap} data-moving={height !== null || undefined} style={{ '--height': `${height ?? sizes[snap]}px` } as React.CSSProperties}>
      <div ref={top}>
        <button
          type="button" className={t.handle} aria-expanded={snap !== 'low'} aria-label={snap === 'full' ? 'Make the panel smaller' : 'Make the panel larger'}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onClick={() => { if (dragged.current) dragged.current = false; else onSnap(snap === 'low' ? 'half' : snap === 'half' ? 'full' : 'half') }}
        ><i /></button>
        <div className={t.head}>{head}</div>
      </div>
      <div className={t.body} inert={snap === 'low' && !side ? ('' as unknown as boolean) : undefined}>{children}</div>
      {foot && <div ref={end} className={t.foot}>{foot}</div>}
    </section>
  )
}
