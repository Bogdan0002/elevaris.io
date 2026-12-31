'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { designImage, designPhrase, type FenceDesign } from '@/lib/fence/design'
import type { Stage } from './scene/stage'
import s from './fence.module.css'

export type StageStatus = 'loading' | 'live' | 'simple'

/**
 * The picture and the live garden on top of it. The picture shows the exact design from the same viewpoint,
 * so choices work before the 3D has loaded, and keep working if it never does.
 */
export function StageView({ design, stage, status, onStatus, onMove }: {
  design: FenceDesign
  stage: MutableRefObject<Stage | null>
  status: StageStatus
  onStatus: (status: StageStatus) => void
  onMove: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const latest = useRef({ design, onStatus, onMove })
  latest.current = { design, onStatus, onMove }
  // A phone can take the graphics away in the background. Start over once or twice, then settle for pictures.
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let stopped = false
    let made: Stage | null = null
    const canvas = document.createElement('canvas')
    canvas.className = s.canvas
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', 'Live 3D view of the fence. Use the arrow keys to look around, plus and minus to zoom.')
    box.current!.append(canvas)
    latest.current.onStatus('loading')

    import('./scene/stage')
      .then(({ createStage }) => {
        if (stopped) return
        made = createStage(canvas, {
          design: latest.current.design,
          reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
          onMove: () => latest.current.onMove(),
          onReady: () => {
            if (stopped || !made) return
            // Whatever was tapped while loading.
            made.setDesign(latest.current.design)
            stage.current = made
            canvas.dataset.live = ''
            latest.current.onStatus('live')
          },
          onLost: () => {
            if (stopped) return
            stage.current = null
            delete canvas.dataset.live
            if (attempt < 2) setAttempt(attempt + 1)
            else latest.current.onStatus('simple')
          },
        })
        if (process.env.NODE_ENV !== 'production') (window as unknown as { __fenceStage: Stage }).__fenceStage = made
      })
      .catch(() => {
        if (!stopped) latest.current.onStatus('simple')
      })

    return () => {
      stopped = true
      stage.current = null
      made?.dispose()
      canvas.remove()
    }
  }, [attempt, stage])

  useEffect(() => {
    stage.current?.setDesign(design)
  }, [design, stage])

  return (
    <div className={s.stage} ref={box} data-status={status}>
      <picture>
        {/* Same question as UPRIGHT in scene/stage.ts, so picture and 3D always agree on the framing. */}
        <source media="(orientation: portrait)" srcSet={designImage(design, 'tall')} />
        <img src={designImage(design)} width={1200} height={800} alt={status === 'live' ? '' : `Design picture: ${designPhrase(design)}`} />
      </picture>
    </div>
  )
}
