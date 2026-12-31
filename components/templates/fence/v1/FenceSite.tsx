'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import type { FenceBusiness } from '@/lib/fence/business'
import { exampleState, type DesignAction, type FenceDesign } from '@/lib/fence/design'
import { sampleInbox } from '@/lib/fence/inbox'
import { projectReducer, startProject } from '@/lib/fence/project'
import type { SampleRequest } from '@/lib/fence/request'
import { ROOT } from './brand'
import { Designer } from './Designer'
import { Home } from './Home'
import type { Property } from './Planner'
import type { Stage } from './scene/stage'
import type { YardStage } from './scene/yardStage'
import s from './fence.module.css'

const Estimate = dynamic(() => import('./Estimate').then((module) => module.Estimate))
// Its code, the yard picture and the yard scene are only fetched by someone who opens it.
const Planner = dynamic(() => import('./Planner').then((module) => module.Planner), { ssr: false })
const InstallerView = dynamic(() => import('./InstallerView').then((module) => module.InstallerView))

/** Where the visitor is. Opening the designer or a sheet adds one step to the browser history; changing the fence never does. */
type View = 'home' | 'designer' | 'planner'
interface Place {
  view: View
  sheet: null | 'estimate' | 'quick' | 'request'
  /** How many of our own steps are behind this one. */
  depth: number
}

const ADDRESS: Record<View, string | null> = { home: null, designer: 'designer', planner: 'plan' }
const viewInAddress = (planner: boolean): View => {
  const asked = new URLSearchParams(location.search).get('view')
  return asked === 'designer' ? 'designer' : asked === 'plan' && planner ? 'planner' : 'home'
}

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

export default function FenceSite({ business, view, linked, planner = false, mapToken }: {
  business: FenceBusiness
  view: View
  /** A design from a shared link, already checked against this company's list. */
  linked?: { design: FenceDesign; adjusted: boolean } | null
  /** The yard planner experiment. Off everywhere except on its own demo page. */
  planner?: boolean
  /** Only set where a real map is allowed. Without it there is no address search and no request to a map provider. */
  mapToken?: string
}) {
  const [project, act] = useReducer(projectReducer, business, (company) =>
    startProject(company, linked ? { design: linked.design, chosen: true, heightPicked: true } : exampleState(company)))
  const state = project.design
  const dispatch = useCallback((action: DesignAction) => act({ type: 'design', action }), [])
  const [place, setPlace] = useState<Place>({ view, sheet: null, depth: 0 })
  const [focus, setFocus] = useState<'gate' | 'plan' | undefined>()
  const [requests, setRequests] = useState<SampleRequest[]>([])
  const [linkNote, setLinkNote] = useState(linked?.adjusted ? 'Part of that link isn’t available here, so we picked the closest match.' : undefined)
  const inbox = useMemo(() => sampleInbox(business.slug), [business.slug])
  const stage = useRef<Stage | null>(null)
  const yardStage = useRef<YardStage | null>(null)
  // A real property lives here and nowhere else: not in the address, the session or a request.
  const [property, setProperty] = useState<Property | null>(null)
  const scroll = useRef(0)
  const opener = useRef<HTMLElement | null>(null)

  const write = useCallback((next: Place, how: 'push' | 'replace') => {
    const address = ADDRESS[next.view]
    const url = address ? `?view=${address}` : location.pathname
    // A shared link keeps its own address until the visitor leaves the designer.
    const keep = address !== null && new URLSearchParams(location.search).get('view') === address
    window.history[how === 'push' ? 'pushState' : 'replaceState']({ fence: next }, '', keep ? undefined : url)
    setPlace(next)
  }, [])

  useEffect(() => {
    setRequests(inbox.list())
    // A reload starts at the page itself, never inside a sheet that was open before.
    window.history.replaceState({ ...window.history.state, fence: { view, sheet: null, depth: 0 } satisfies Place }, '')
    const back = (event: PopStateEvent) => {
      const saved = event.state?.fence as Place | undefined
      setPlace(saved ?? { view: viewInAddress(planner), sheet: null, depth: 0 })
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [inbox, view, planner])

  // The page stays where it was while the designer is open.
  const designing = place.view !== 'home'
  const wasDesigning = useRef(designing)
  useBrowserLayoutEffect(() => {
    if (wasDesigning.current && !designing) {
      window.scrollTo({ top: scroll.current, behavior: 'instant' })
      opener.current?.focus({ preventScroll: true })
    }
    wasDesigning.current = designing
  }, [designing])

  // Closing a sheet puts the keyboard back on the button that opened it.
  const sheetOpener = useRef<HTMLElement | null>(null)
  const sheetOpen = place.sheet !== null
  useEffect(() => {
    if (!sheetOpen) return
    return () => {
      window.setTimeout(() => { if (sheetOpener.current?.isConnected) sheetOpener.current.focus({ preventScroll: true }) }, 0)
    }
  }, [sheetOpen])

  // Gets the 3D code on its way while someone reads the page, unless they are saving data.
  useEffect(() => {
    const connection = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection
    if (designing || connection?.saveData || /2g/.test(connection?.effectiveType ?? '')) return
    const timer = window.setTimeout(() => { void import('./scene/stage').catch(() => undefined) }, 3500)
    return () => clearTimeout(timer)
  }, [designing])

  function leave() {
    if (place.depth > 0) window.history.back()
    else write({ view: place.sheet ? place.view : place.view === 'planner' ? 'designer' : 'home', sheet: null, depth: 0 }, 'replace')
  }
  function openPlanner() {
    // Back in the designer, the keyboard returns to the button that led here.
    setFocus('plan')
    write({ view: 'planner', sheet: null, depth: place.depth + 1 }, 'push')
  }
  function openDesigner(preset?: FenceDesign, towards?: 'gate') {
    scroll.current = window.scrollY
    opener.current = document.activeElement as HTMLElement | null
    setFocus(towards)
    if (preset) dispatch({ type: 'preset', design: preset })
    write({ view: 'designer', sheet: null, depth: place.depth + 1 }, 'push')
  }
  function openSheet(sheet: 'estimate' | 'quick') {
    sheetOpener.current = document.activeElement as HTMLElement | null
    write({ ...place, sheet, depth: place.depth + 1 }, 'push')
  }

  function takePicture() {
    try {
      const shown = place.view === 'planner' ? (project.plan.status === 'accepted' && project.plan.sketch.source === 'sample' ? yardStage.current : null) : stage.current
      return shown?.picture({ width: 720, height: 480 }).toDataURL('image/jpeg', 0.84) ?? null
    } catch {
      return null
    }
  }

  function startOver(view: Place['view']) {
    act({ type: 'reset', design: exampleState(business) })
    setProperty(null)
    setFocus(undefined)
    setLinkNote(undefined)
    if (view === 'home') scroll.current = 0
    write({ view, sheet: null, depth: 0 }, 'replace')
    if (view === 'home') window.scrollTo({ top: 0, behavior: 'instant' })
  }

  return (
    <div className={`${ROOT} ${s.page}`}>
      <p className={s.demo}>{business.notice}</p>
      {place.view === 'planner' ? (
        <Planner project={project} dispatch={act} stage={yardStage} mapToken={mapToken} property={property} onProperty={setProperty} onBack={leave} onEstimate={() => openSheet('estimate')} onReset={() => { inbox.clear(); setRequests([]); startOver('home') }} />
      ) : designing ? (
        <Designer
          business={business} state={state} dispatch={dispatch} stage={stage} focus={focus} note={linkNote}
          onClose={() => { setLinkNote(undefined); leave() }}
          onEstimate={() => openSheet('estimate')}
          onPlan={planner ? openPlanner : undefined} drawn={project.plan.sketch.points.length > 0}
        />
      ) : <Home business={business} onDesign={openDesigner} onQuick={() => openSheet('quick')} />}

      {(place.sheet === 'estimate' || place.sheet === 'quick') && (
        <Estimate
          open business={business} design={state.design} chosen={state.chosen} quick={place.sheet === 'quick'} takePicture={takePicture}
          onUseExample={() => dispatch({ type: 'confirm' })}
          onEdit={() => (place.view === 'designer' ? leave() : write({ view: 'designer', sheet: null, depth: place.depth }, 'replace'))}
          plan={planner ? { project, dispatch: act, onEdit: () => (place.view === 'planner' ? leave() : write({ view: 'planner', sheet: null, depth: place.depth }, 'replace')) } : undefined}
          onSend={(request) => setRequests(inbox.send(request))}
          onSeeRequest={() => write({ ...place, sheet: 'request' }, 'replace')}
          onClose={leave}
        />
      )}
      {place.sheet === 'request' && (
        <InstallerView
          open requests={requests}
          onAnother={() => startOver('designer')}
          onReset={() => { inbox.clear(); setRequests([]); startOver('home') }}
          onClose={leave}
        />
      )}
    </div>
  )
}
