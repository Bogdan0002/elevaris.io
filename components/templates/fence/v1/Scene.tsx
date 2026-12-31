'use client'

import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { FenceDetails, Track } from '@/lib/fence/events'
import t from './studio.module.css'

export type SceneStatus = 'loading' | 'live' | 'simple'

/** Asked once, before any 3D code is fetched, so nobody is offered a view their device can't show. */
let able: boolean | null = null
export function canShow3d() {
  if (able !== null) return able
  try {
    const context = document.createElement('canvas').getContext('webgl2')
    able = Boolean(context)
    context?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    able = false
  }
  return able
}

/**
 * One canvas and the life of the scene on it. A phone can take the graphics away in the background, so it starts over
 * once or twice and then says `simple`. It never reloads the page. `again` starts another try by hand.
 */
export function Scene<T extends { dispose: () => void }>({ make, stage, label, place, again = 0, onReady, onStatus, track }: {
  make: (canvas: HTMLCanvasElement, life: { onReady: () => void; onLost: () => void; reducedMotion: boolean }) => Promise<T>
  stage: MutableRefObject<T | null>
  label: string
  place: NonNullable<FenceDetails['place']>
  again?: number
  onReady?: (scene: T) => void
  onStatus: (status: SceneStatus) => void
  track: Track
}) {
  const box = useRef<HTMLDivElement>(null)
  const latest = useRef({ make, onReady, onStatus, track })
  latest.current = { make, onReady, onStatus, track }
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let stopped = false
    let made: T | null = null
    let ready = false
    const started = performance.now()
    const give = (reason: NonNullable<FenceDetails['reason']>) => {
      if (stopped) return
      latest.current.track('scene_fallback', { place, reason })
      latest.current.onStatus('simple')
    }
    if (!canShow3d() && !again) return give('no-webgl')
    const canvas = document.createElement('canvas')
    canvas.className = t.canvas
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', `${label} Arrow keys look around, plus and minus zoom.`)
    box.current!.append(canvas)
    latest.current.onStatus('loading')
    const late = window.setTimeout(() => { if (!ready) give('timeout') }, 25_000)

    latest.current.make(canvas, {
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      onReady: () => {
        ready = true
        // The scene may be ready before the promise around it is.
        queueMicrotask(function settle() {
          if (stopped) return
          if (!made) return void setTimeout(settle, 0)
          stage.current = made
          latest.current.onReady?.(made)
          canvas.dataset.live = ''
          latest.current.track('scene_ready', { place, ms: performance.now() - started })
          latest.current.onStatus('live')
        })
      },
      onLost: () => {
        if (stopped) return
        stage.current = null
        delete canvas.dataset.live
        if (attempt < 2) setAttempt(attempt + 1)
        else give('context-lost')
      },
    }).then((scene) => {
      if (stopped) return scene.dispose()
      made = scene
      if (process.env.NODE_ENV !== 'production') (window as unknown as Record<string, unknown>)[place === 'studio' ? '__fenceStage' : '__yardStage'] = scene
    }).catch((error) => {
      if (process.env.NODE_ENV !== 'production') console.warn('No 3D:', error)
      give('failed')
    })

    return () => {
      stopped = true
      clearTimeout(late)
      stage.current = null
      made?.dispose()
      canvas.remove()
    }
  }, [attempt, again, label, place, stage])

  return <div className={t.canvasBox} ref={box} />
}
