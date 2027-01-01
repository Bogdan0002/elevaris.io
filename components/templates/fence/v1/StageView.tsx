'use client'

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react'
import { DoorClosed, DoorOpen, Footprints, Minus, Moon, Plus, Rotate3d, RotateCcw, Sun } from 'lucide-react'
import { designImage, designPhrase, finishOf, lookLabel, type FenceDesign, type Look } from '@/lib/fence/design'
import type { Track } from '@/lib/fence/events'
import type { FenceGate } from '@/lib/fence/gates'
import { Scene, type SceneStatus } from './Scene'
import type { Stage, ViewId } from './scene/stage'
import t from './studio.module.css'

/** Something in the panel that is worth a look: a new gate, or lights that only show in the evening. */
export interface Aim { at: 'gate' | 'evening'; key: number }

/**
 * The picture under the 3D view. A small one comes first and is replaced by the sharp one. When neither has arrived, the
 * place says what is loading instead of keeping the last fence, because that would be the wrong one.
 */
function Still({ look, alt }: { look: Look; alt: string }) {
  const wide = designImage(look), small = designImage(look, 'small')
  return (
    <>
      <span className={t.stillWait} style={{ '--finish': finishOf(look.design).swatch } as React.CSSProperties}><i aria-hidden />{lookLabel(look.design)}</span>
      <img key={small.src} className={t.still} src={small.src} width={420} height={280} alt="" fetchPriority="high" />
      <img key={wide.src} className={t.still} src={wide.src} width={1200} height={800} alt={alt} fetchPriority="high" />
    </>
  )
}

/**
 * The fence behind the sample house. A picture of the same design stands there first and stays when 3D can't run, and
 * then nothing is offered that a picture can't do.
 */
export function StageView({ design, gates, focus, aim, holder, status, onStatus, track, inline = false, wait = false, onStart }: {
  design: FenceDesign
  gates: readonly FenceGate[]
  /** The gate that is being edited. */
  focus: string | null
  aim: Aim | null
  holder: React.MutableRefObject<Stage | null>
  status: SceneStatus
  onStatus: (status: SceneStatus) => void
  track: Track
  /** Part of a page that scrolls: the wheel and up-and-down swipes belong to the page. */
  inline?: boolean
  /** Not yet. The picture stands alone until the page is ready for the 3D code, or until someone asks for it. */
  wait?: boolean
  onStart?: () => void
}) {
  const [again, setAgain] = useState(0)
  const [view, setView] = useState<ViewId | null>('start')
  const [open, setOpen] = useState(false)
  const [dusk, setDusk] = useState(false)
  const now = useRef({ design, gates, focus, open, dusk })
  now.current = { design, gates, focus, open, dusk }
  const live = status === 'live'
  const gate = gates.find((item) => item.id === focus) ?? gates[0]
  const look = { design, gates: gate ? [gate] : [] }
  const image = designImage(look)
  const privacy = view === 'privacy' || view === 'privacy-in'

  useEffect(() => { holder.current?.setLook({ design, gates }, focus) }, [design, gates, focus, holder])
  useEffect(() => { if (!gates.length) setOpen(false) }, [gates.length])
  useEffect(() => {
    if (!aim) return
    if (aim.at === 'gate') { setView('gate'); holder.current?.setView('gate') }
    else { setDusk(true); holder.current?.setDusk(true) }
  }, [aim, holder])

  function show(next: ViewId) {
    setView(next)
    holder.current?.setView(next)
    track('view_changed', { place: 'studio', view: next === 'privacy-in' ? 'privacy' : next })
  }
  function swing(next: boolean) { setOpen(next); holder.current?.setGateOpen(next) }
  function evening() {
    setDusk(!dusk)
    holder.current?.setDusk(!dusk)
    if (!dusk) track('view_changed', { place: 'studio', view: 'dusk' })
  }

  return (
    <div className={t.view} data-status={status} data-inline={inline || undefined}>
      <Still look={look} alt={live ? '' : `Your fence: ${designPhrase(look)}`} />
      {!wait && <Scene<Stage>
        stage={holder} place="studio" label="Live 3D view of your fence." again={again} onStatus={onStatus} track={track}
        make={async (canvas, life) => {
          const { createStage } = await import('./scene/stage')
          return createStage(canvas, { look: { design: now.current.design, gates: now.current.gates }, focus: now.current.focus, dusk: now.current.dusk, page: inline, onMove: () => setView((was) => (was === 'privacy' || was === 'privacy-in' ? was : null)), ...life })
        }}
        // Whatever was tapped while it was loading.
        onReady={(scene) => { scene.setLook({ design: now.current.design, gates: now.current.gates }, now.current.focus); scene.setDusk(now.current.dusk); if (now.current.open) scene.setGateOpen(true); if (view && view !== 'start') scene.setView(view) }}
      />}
      {wait ? onStart && <div className={t.views}><button type="button" className={t.chip} onClick={onStart}><Rotate3d size={17} aria-hidden /> Look around in 3D</button></div> : status === 'simple' ? (
        <div className={t.noScene}>
          <p>{image.exact ? 'A picture of your fence. 3D can’t run here right now.' : `Pictured at ${image.height} ft with standard details. 3D can’t run here right now.`}</p>
          <button type="button" className={t.chip} onClick={() => setAgain(again + 1)}><RotateCcw size={16} aria-hidden /> Retry 3D</button>
        </div>
      ) : (
        <>
          <div className={t.side}>
            <button type="button" className={t.tool} aria-pressed={dusk} disabled={!live} onClick={evening} aria-label="Evening light">{dusk ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}</button>
            <span className={t.wideOnly} role="group" aria-label="Zoom">
              <button type="button" className={t.tool} disabled={!live || privacy} aria-label="Zoom in" onClick={() => holder.current?.zoom(1)}><Plus size={20} aria-hidden /></button>
              <button type="button" className={t.tool} disabled={!live || privacy} aria-label="Zoom out" onClick={() => holder.current?.zoom(-1)}><Minus size={20} aria-hidden /></button>
            </span>
          </div>
          {privacy && (
            <div className={t.privacy} role="group" aria-label="Look from">
              <button type="button" aria-pressed={view === 'privacy'} onClick={() => show('privacy')}>From the street</button>
              <button type="button" aria-pressed={view === 'privacy-in'} onClick={() => show('privacy-in')}>From the patio</button>
              <span>Standing, eyes at 5 ft 5 in</span>
            </div>
          )}
          <div className={t.views} role="group" aria-label="Viewpoint">
            <button type="button" className={t.chip} aria-pressed={view === 'start' || view === 'front'} disabled={!live} onClick={() => show('start')}>Front</button>
            <button type="button" className={t.chip} aria-pressed={view === 'back'} disabled={!live} onClick={() => show('back')}>Yard side</button>
            <button type="button" className={t.chip} aria-pressed={privacy} disabled={!live} onClick={() => show('privacy')}>Privacy</button>
            {gate && <button type="button" className={t.chip} aria-pressed={view === 'gate'} disabled={!live} onClick={() => show('gate')}>Gate</button>}
            {gate && <button type="button" className={t.chip} disabled={!live} onClick={() => swing(!open)}>{open ? <DoorClosed size={17} aria-hidden /> : <DoorOpen size={17} aria-hidden />} {open ? 'Close' : 'Open'}</button>}
            {gates.some((item) => item.kind === 'walk') && <button type="button" className={t.chip} disabled={!live} onClick={() => { if (holder.current?.walkThrough()) { setOpen(true); setView('back'); track('view_changed', { place: 'studio', view: 'walk' }) } }}><Footprints size={17} aria-hidden /> Walk in</button>}
          </div>
        </>
      )}
      <p className={t.hiddenLive} aria-live="polite">{lookLabel(design)}</p>
    </div>
  )
}
