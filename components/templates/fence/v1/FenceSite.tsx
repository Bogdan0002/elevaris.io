'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { browserAds, keepConsent, readConsent, type AdsConfig } from '@/lib/fence/ads'
import type { Campaign, FenceBusiness } from '@/lib/fence/business'
import { designQuery, type Look } from '@/lib/fence/design'
import { dropEarlier, openingDraft, readDraft, saveDraft } from '@/lib/fence/draft'
import type { Track } from '@/lib/fence/events'
import { sampleInbox } from '@/lib/fence/inbox'
import { lookOf, projectReducer, startProject, type Project } from '@/lib/fence/project'
import type { FenceRequest } from '@/lib/fence/request'
import { createTracker } from '@/lib/fence/track'
import { rootOf } from './brand'
import type { Part } from './FencePanel'
import type { Home as HomeView } from './Home'
import type { Landing as LandingView } from './Landing'
import type { Tab } from './Studio'
import type { Stage } from './scene/stage'
import type { YardStage } from './scene/yardStage'
import { useProperty } from './useProperty'
import s from './fence.module.css'

// Fetched by someone who opens them. The homepage carries none of it.
const Studio = dynamic(() => import('./Studio').then((module) => module.Studio), { ssr: false })
const RequestForm = dynamic(() => import('./RequestForm').then((module) => module.RequestForm))
const InstallerView = dynamic(() => import('./InstallerView').then((module) => module.InstallerView))

/** Where the visitor is. Each opened layer is one step in the browser's history. Changing the fence never is. */
type Page = 'home' | Tab
interface Spot {
  page: Page
  sheet: null | 'request' | 'quick' | 'receipt'
  /** How many of our own steps are behind this one, and which page the last one showed. */
  depth: number
  from?: Page
}
const VIEW = { home: 'home', designer: 'fence', planner: 'yard' } as const
const ADDRESS: Record<Page, string | null> = { home: null, fence: 'designer', yard: 'plan', '3d': 'plan' }
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

export default function FenceSite({ business, view, linked = null, analytics = true, addressSearch = false, examples = false, mapKey, mapDraw = false, map3d = false, embed = false, landing, ads, front: { Home, Landing } }: {
  /** The page in front of the workspace, from WebsiteEntry or LandingEntry. Never both, so neither pays for the other. */
  front: { Home?: typeof HomeView; Landing?: typeof LandingView }
  business: FenceBusiness
  view: 'home' | 'designer' | 'planner'
  /** A design from a shared link, already checked against this company's list. */
  linked?: { look: Look; adjusted: boolean } | null
  analytics?: boolean
  /** Google Maps, for the satellite picture of a real address. */
  mapKey?: string | null
  mapDraw?: boolean
  map3d?: boolean
  /** The server can look up addresses. Without it nobody is offered a search. */
  addressSearch?: boolean
  /** The search only knows made-up addresses. */
  examples?: boolean
  /** Inside another company's page: no homepage behind the designer. */
  embed?: boolean
  /** Only there when the server, the company and the mode allow it. The visitor still has to say yes. */
  ads?: AdsConfig
  /** The page with the designer in front, for a company that keeps its own website. Takes the place of the homepage. */
  landing?: { campaign: Campaign | null; mainSite?: string }
}) {
  const campaign = landing?.campaign ?? null
  const reducer = useMemo(() => projectReducer(business, campaign?.look), [business, campaign])
  const [project, act] = useReducer(reducer, null, () => startProject(business, linked?.look, campaign?.look))
  const [earlier, setEarlier] = useState<Project | null>(null)
  /** Where this design was started. Coming back to the same page goes on with it. */
  const page = useRef(linked ? `link:${designQuery(linked.look)}` : campaign?.slug ?? '')
  const [spot, setSpot] = useState<Spot>({ page: VIEW[view], sheet: null, depth: 0 })
  const [start, setStart] = useState<{ part?: Part; find?: boolean }>({})
  const [requests, setRequests] = useState<FenceRequest[]>([])
  const [note, setNote] = useState(linked?.adjusted ? 'Part of that link isn’t available here, so we picked the closest match.' : undefined)
  const [round, setRound] = useState(0)
  const track = useMemo<Track>(() => createTracker(business.slug, { entry: embed ? 'embed' : linked ? 'shared' : landing && view === 'home' ? 'landing' : view, page: campaign?.slug, mainSite: landing?.mainSite, enabled: analytics }), [business.slug, embed, linked, view, analytics])
  const control = useProperty(business.slug, track)
  const inbox = useMemo(() => sampleInbox(business.slug), [business.slug])
  const stage = useRef<Stage | null>(null)
  const yardStage = useRef<YardStage | null>(null)
  const scroll = useRef(0)
  const opener = useRef<HTMLElement | null>(null)
  const search = addressSearch && business.features.addressSearch && business.features.planner

  // ---- One draft, also over a reload ----
  const ready = useRef(false)
  useEffect(() => {
    const kept = readDraft(business)
    const opening = openingDraft(kept, page.current)
    if (opening.restore) { page.current = kept!.page; act({ type: 'restore', project: opening.restore }) }
    if (opening.earlier) { saveDraft(business.slug, opening.earlier, { page: kept!.page, earlier: true }); saveDraft(business.slug, project, { page: page.current }) }
    setEarlier(readDraft(business, { earlier: true })?.project ?? null)
    ready.current = true
    // Only once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!ready.current) return
    const timer = window.setTimeout(() => saveDraft(business.slug, project, { page: page.current }), 250)
    return () => clearTimeout(timer)
  }, [business.slug, project])

  const settleEarlier = (resume: boolean) => {
    if (resume && earlier) act({ type: 'restore', project: { ...earlier, revision: Math.max(earlier.revision, project.revision), yard: project.yard } })
    dropEarlier(business.slug)
    setEarlier(null)
  }

  const meter = useMemo(() => (ads ? browserAds(business.slug, ads) : null), [ads, business.slug])
  const [askAds, setAskAds] = useState(false)
  useEffect(() => { if (!meter) return; setAskAds(readConsent(business.slug) === null); meter.start() }, [meter, business.slug])
  const answerAds = (yes: boolean) => { keepConsent(business.slug, yes ? 'yes' : 'no'); setAskAds(false); meter?.start() }

  // ---- Going back and forth ----
  const go = useCallback((next: Spot, how: 'push' | 'replace') => {
    const base = location.pathname.replace(/\/plan\/?$/, '')
    const asked = ADDRESS[next.page]
    const query = new URLSearchParams(location.search)
    // A shared link keeps its own address until the visitor leaves the designer.
    const keep = asked !== null && query.get('view') === asked && !(asked === 'plan' && base !== location.pathname)
    window.history[how === 'push' ? 'pushState' : 'replaceState']({ fence: next }, '', keep ? undefined : embed ? location.pathname : asked ? `${base}?view=${asked}` : base)
    setSpot(next)
  }, [embed])
  useEffect(() => {
    setRequests(inbox.list())
    // A reload starts at the page itself, never inside a sheet that was open before.
    window.history.replaceState({ ...window.history.state, fence: { page: VIEW[view], sheet: null, depth: 0 } satisfies Spot }, '')
    const back = (event: PopStateEvent) => {
      const saved = event.state?.fence as Spot | undefined
      const asked = new URLSearchParams(location.search).get('view')
      setSpot(saved ?? { page: asked === 'designer' ? 'fence' : asked === 'plan' && business.features.planner ? 'yard' : VIEW[view], sheet: null, depth: 0 })
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [inbox, view, business.features.planner])

  // The homepage stays where it was while the designer is open.
  const home = spot.page === 'home'
  const wasHome = useRef(home)
  useBrowserLayoutEffect(() => {
    if (!wasHome.current && home) {
      window.scrollTo({ top: scroll.current, behavior: 'instant' })
      opener.current?.focus({ preventScroll: true })
    }
    wasHome.current = home
  }, [home])
  useEffect(() => { track(!home ? 'designer_started' : landing ? 'landing_viewed' : 'homepage_viewed') }, [home, landing, track])
  useEffect(() => { if (spot.page === 'yard') track('planner_started') }, [spot.page, track])

  // The 3D code is on its way while someone reads the page, unless they are saving data.
  useEffect(() => {
    const connection = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection
    if (!home || landing || connection?.saveData || /2g/.test(connection?.effectiveType ?? '')) return
    const timer = window.setTimeout(() => { void import('./Studio').then(() => import('./scene/stage')).catch(() => undefined) }, 3500)
    return () => clearTimeout(timer)
  }, [home, landing])

  function leave() {
    if (spot.depth > 0) window.history.back()
    else go({ page: spot.sheet ? spot.page : 'home', sheet: null, depth: 0 }, 'replace')
  }
  /** From the homepage into the workspace. */
  function open(page: Tab, more: { look?: Look; part?: Part; find?: boolean; keep?: boolean } = {}) {
    scroll.current = window.scrollY
    opener.current = document.activeElement as HTMLElement | null
    setStart({ part: more.part, find: more.find })
    if (more.look) act({ type: 'look', look: more.look })
    if (more.part === 'gates' && !more.keep && !project.sketch.gates.length && business.gates[0]) act({ type: 'gate-add', kind: business.gates[0] })
    go({ page, sheet: null, depth: spot.depth + 1, from: spot.page }, 'push')
  }
  function toTab(page: Tab) {
    setNote(undefined)
    // Tapping the tab someone came from is the same as going back.
    if (spot.depth > 0 && spot.from === page) window.history.back()
    else go({ page, sheet: null, depth: spot.depth + 1, from: spot.page }, 'push')
  }
  /** Closing a form puts the focus back on what opened it, also after going on to the receipt. */
  const asker = useRef<HTMLElement | null>(null)
  const hadSheet = useRef(false)
  useEffect(() => {
    if (spot.sheet) { hadSheet.current = true; return }
    if (!hadSheet.current) return
    hadSheet.current = false
    const timer = window.setTimeout(() => { if (document.activeElement === document.body) asker.current?.focus({ preventScroll: true }) }, 60)
    return () => clearTimeout(timer)
  }, [spot.sheet])
  const openSheet = (sheet: 'request' | 'quick') => { asker.current = document.activeElement as HTMLElement | null; go({ ...spot, sheet, depth: spot.depth + 1 }, 'push') }

  function takePicture() {
    try {
      // A picture of a real yard stays out of it. The design alone says enough.
      const shown = spot.page === '3d' && project.sketch.source === 'sample' ? yardStage.current : stage.current
      return shown?.picture({ width: 1080, height: 720 }).toDataURL('image/jpeg', 0.86) ?? null
    } catch {
      return null
    }
  }
  function restart() {
    inbox.clear()
    setRequests([])
    act({ type: 'reset' })
    control.sample()
    settleEarlier(false)
    setStart({})
    setNote(undefined)
    setRound(round + 1)
    scroll.current = 0
    go({ page: embed ? 'fence' : 'home', sheet: null, depth: 0 }, 'replace')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const root = rootOf(business, s.page)
  return (
    <div {...root}>
      {home ? (
        <>
          {business.notice && <p className={s.notice}>{business.notice}</p>}
          {landing && Landing ? <Landing
            {...{ business, campaign, project, act, stage, search, examples, track }} key={round} mainSite={landing.mainSite} onAds={askAds ? answerAds : undefined} onRequest={(quick) => openSheet(quick ? 'quick' : 'request')} onStudio={(part) => open('fence', { part, keep: true })}
            earlier={earlier && { look: lookOf(earlier), resume: () => settleEarlier(true), drop: () => settleEarlier(false) }}
            onPlan={business.features.planner && (search || examples) ? () => open('yard') : undefined} onFind={search ? () => open('yard', { find: true }) : undefined}
          /> : Home && <Home
            business={business} onDesign={(look, towards) => open('fence', { look, part: towards })} onQuick={() => openSheet('quick')}
            onPlan={business.features.planner ? () => open('yard') : undefined} onFind={search ? () => open('yard', { find: true }) : undefined}
          />}
        </>
      ) : (
        <Studio
          key={round} business={business} project={project} act={act} control={control} tab={spot.page as Tab} onTab={toTab} onClose={embed && !spot.depth ? undefined : leave}
          onRequest={(quick) => openSheet(quick ? 'quick' : 'request')} note={note} earlier={earlier && (() => settleEarlier(true))} find={start.find} start={start.part} addressSearch={search} examples={examples} mapKey={mapKey} mapDraw={mapDraw} map3d={map3d} stage={stage} yardStage={yardStage} track={track} embed={embed}
        />
      )}
      {(spot.sheet === 'request' || spot.sheet === 'quick') && (
        <RequestForm
          business={business} project={project} act={act} quick={spot.sheet === 'quick'} address={control.place.is === 'mine' ? control.place.address : undefined} house={control.property.house?.ring ?? null} takePicture={takePicture} track={track}
          onEdit={(what) => { const page: Tab = what; if (spot.page === page) leave(); else go({ page, sheet: null, depth: spot.depth, from: spot.page }, 'replace') }}
          onSent={(request) => setRequests(inbox.send(request))} onSeeRequest={() => go({ ...spot, sheet: 'receipt' }, 'replace')} onClose={leave} onSaved={meter?.saved} mainSite={landing?.mainSite}
        />
      )}
      {spot.sheet === 'receipt' && <InstallerView business={business} requests={requests} onRestart={restart} onClose={leave} track={track} />}
    </div>
  )
}
