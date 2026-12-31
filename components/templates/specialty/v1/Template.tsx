'use client'

import { useCallback, useMemo, useState, type ComponentType, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import Script from 'next/script'
import { notFound } from 'next/navigation'
import { Phone, Tag } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import type { ModuleKey, ToolHref } from '@/lib/previews/specialty/types'
import { profileFor } from '@/lib/previews/site/compile'
import { resolveSpecialtyPresentation } from '@/lib/previews/specialty/presentation'
import { formatPhoneLink } from '@/lib/previews/helpers'
import { PreviewSalesCta } from '../../cleaning/v1/PreviewSalesCta'
import { offerContextFromConfig } from '@/lib/previews/offer-context'
import { PreviewAnalytics } from '../../cleaning/v1/PreviewAnalytics'
import { Header, Hero } from './Hero'
import { Coverage, Dispatch, Fleet } from './Emergency'
import { AtvCheck, DieselCheck, Drivetrain, EngineCheck, ExhaustCheck, FieldCheck, MobileCheck, TruckCheck } from './Checks'
import { BodyMap, DamageSelector, PanelSelector } from './Panels'
import { BeforeAfter, Build, Customize, EngineRequest, ExhaustRequest, Gallery, Industries, Insurance, Mobile, Paint, Parts, Paths, QuickMatch, RepairVsReplace, Reputation, Stance, TireFinder, TireSize } from './Modules'
import { Inventory } from './Inventory'
import { FONT_CLASSES } from './fonts'
import { openTool } from './concerns-store'
import { FinalCta, Footer, ProofStrip, Reviews, Services, Visit, WhyUs } from './Sections'
import { SpecialtyContext, radius, scrollToQuote, useSpecialty, type QuoteRequest } from './shared'
import { LocaleProvider, useLocale } from './locale'
import './light.css'
import './day.css'
import './field.css'
import './splash.css'
import './heritage.css'
import { HeritageArchive, HeritageAreas, HeritageClose, HeritageHeader, HeritageHero, HeritageRecognition, HeritageServices, HeritageStory, HeritageWhy } from './Heritage'
import { SplashAbout, SplashBand, SplashHero, SplashProblems, SplashServices, SplashSteps } from './Splash'
import { DayAbout, DayClose, DayGallery, DayHeader, DayHero, DayProblems, DayReviews, DayServices, DaySteps, DayVisit, hasReviews } from './Day'
import { localizeConfig, localizePresentation, localizeProfile, packFor } from '@/lib/previews/site/locale'

// The big tools load on their own, so a shop only downloads the one it uses.
const PartsExplorer = dynamic(() => import('./PartsExplorer').then((module) => module.PartsExplorer))
const DetailStudio = dynamic(() => import('./DetailStudio').then((module) => module.DetailStudio))
const DamageStudio = dynamic(() => import('./DamageStudio').then((module) => module.DamageStudio))
const TireStudio = dynamic(() => import('./TireStudio').then((module) => module.TireStudio))
const SymptomExplorer = dynamic(() => import('./SymptomExplorer').then((module) => module.SymptomExplorer))
const RoomStudio = dynamic(() => import('./RoomStudio').then((module) => module.RoomStudio))
const ShopStudio = dynamic(() => import('./ShopStudio').then((module) => module.ShopStudio))
const TruckPage = dynamic(() => import('./truck/TruckPage'))
const EditionPage = dynamic(() => import('./truck/edition/EditionPage'))
const BodyPage = dynamic(() => import('./paint/BodyPage'))

const MODULES: Record<ModuleKey, ComponentType> = {
  'parts-explorer': PartsExplorer,
  'symptom-explorer': SymptomExplorer,
  'shop-studio': ShopStudio,
  'detail-studio': DetailStudio,
  'damage-studio': DamageStudio,
  'tire-studio': TireStudio,
  'room-studio': RoomStudio,
  'damage-selector': DamageSelector,
  drivetrain: Drivetrain,
  'engine-check': EngineCheck,
  'diesel-check': DieselCheck,
  'engine-request': EngineRequest,
  'exhaust-check': ExhaustCheck,
  'exhaust-request': ExhaustRequest,
  dispatch: Dispatch,
  fleet: Fleet,
  coverage: Coverage,
  'tire-finder': TireFinder,
  'tire-size': TireSize,
  stance: Stance,
  customize: Customize,
  'field-check': FieldCheck,
  'atv-check': AtvCheck,
  'mobile-check': MobileCheck,
  'truck-check': TruckCheck,
  'body-map': BodyMap,
  inventory: Inventory,
  build: Build,
  reputation: Reputation,
  'repair-vs-replace': RepairVsReplace,
  'panel-selector': PanelSelector,
  'before-after': BeforeAfter,
  paint: Paint,
  paths: Paths,
  gallery: Gallery,
  parts: Parts,
  industries: Industries,
  mobile: Mobile,
  insurance: Insurance,
}

// Modules that sell the niche go above the service list; supporting ones follow it.
const LEAD_MODULES = new Set<ModuleKey>(['shop-studio', 'parts-explorer', 'symptom-explorer', 'detail-studio', 'damage-studio', 'tire-studio', 'room-studio', 'damage-selector', 'dispatch', 'drivetrain', 'engine-check', 'diesel-check', 'engine-request', 'exhaust-check', 'exhaust-request', 'repair-vs-replace', 'panel-selector', 'body-map', 'paths', 'build', 'stance', 'customize', 'field-check', 'atv-check', 'mobile-check', 'truck-check', 'inventory', 'tire-finder', 'tire-size', 'industries'])

const HERO_TOOLS = new Set<ModuleKey>(['shop-studio', 'parts-explorer', 'symptom-explorer', 'detail-studio', 'damage-studio', 'tire-studio', 'room-studio', 'exhaust-check'])
const TOOL_LABELS: Record<ToolHref, string> = { '#parts-finder': 'Find a part', '#symptom-explorer': 'Show us', '#shop-studio': 'Show us', '#detail-studio': 'Start', '#damage-studio': 'Show us', '#tire-studio': 'Tire price', '#room-studio': 'Get a price', '#truck-check': 'Show us', '#atv-check': 'Show us', '#field-check': 'Show us', '#engine-check': 'Show us', '#exhaust-check': 'Show us', '#drivetrain': 'Show us', '#stance': 'Build it', '#build': 'Plan it', '#inventory': 'See them', '#damage': 'Show us' }

// `embedded` renders inside the sales-page demo frame: no offer overlay, chat, or prospect analytics.
export default function SpecialtyTemplate({ config, embedded = false, area }: { config: PreviewConfig; embedded?: boolean; area?: string }) {
  return (
    <LocaleProvider slug={config.slug} site={config.site}>
      <SpecialtySite config={config} embedded={embedded} area={area} />
    </LocaleProvider>
  )
}

function SpecialtySite({ config, embedded = false, area }: { config: PreviewConfig; embedded?: boolean; area?: string }) {
  const { lang } = useLocale()
  const pack = packFor(config.site, lang)
  const baseProfile = useMemo(() => profileFor(config), [config])
  const profile = useMemo(() => (baseProfile ? localizeProfile(baseProfile, pack) : undefined), [baseProfile, pack])
  const liveConfig = useMemo(() => localizeConfig(config, pack), [config, pack])
  const presentation = useMemo(() => (profile ? localizePresentation(resolveSpecialtyPresentation(liveConfig, profile, area), pack) : undefined), [liveConfig, profile, area, pack])
  if (!profile || !presentation) notFound()
  const [request, setRequest] = useState<QuoteRequest>({ nonce: 0 })
  const requestQuote = useCallback((option?: string, note?: string, panels?: string[], values?: Record<string, string>) => {
    setRequest((current) => ({ option, note, panels, values, nonce: current.nonce + 1 }))
    scrollToQuote()
  }, [])
  const isPreview = config.mode !== 'production'
  const value = useMemo(() => ({ config: liveConfig, profile, presentation, isPreview, request, requestQuote }), [liveConfig, profile, presentation, isPreview, request, requestQuote])
  const showChat = !embedded && (isPreview || Boolean(config.features?.enableChat))
  const { theme } = profile
  // Example imagery is a sales aid; a live site never shows stock photos as the shop's own work.
  const modules = presentation.modules.filter(
    (module) => isPreview || !((module === 'gallery' && presentation.gallery.isExample) || (module === 'before-after' && presentation.beforeAfter.isExample && !presentation.beforeAfter.waiting)),
  )
  const leadSet = profile.leadModules ? new Set(profile.leadModules) : LEAD_MODULES
  // An explorer is the reason to be on the page, so it comes straight after the hero.
  const first: ModuleKey[] = modules.filter((module) => HERO_TOOLS.has(module) || (config.site && profile.hero.primaryHref === `#${module === 'damage-selector' ? 'damage' : module}`))
  const lead = modules.filter((module) => leadSet.has(module) && !first.includes(module))
  // The rating band sits where reviews do and stands in for them until real reviews are imported.
  const rest = modules.filter((module) => !leadSet.has(module) && !first.includes(module) && module !== 'reputation')
  const reputation = modules.includes('reputation') && Boolean(presentation.rating)
  const render = (module: ModuleKey) => {
    const Module = MODULES[module]
    return <Module key={module} />
  }

  return (
    <SpecialtyContext.Provider value={value}>
      <div
        className={`min-h-screen overflow-x-hidden bg-[var(--bg)] font-sans text-white antialiased selection:bg-[var(--brand)] selection:text-[var(--on-brand)] ${theme.font ? FONT_CLASSES[theme.font] : ''}`}
        style={{
          ['--bg' as string]: theme.bg,
          ['--bg-rgb' as string]: hexToRgb(theme.bg),
          ['--surface' as string]: theme.surface,
          ['--surface-rgb' as string]: hexToRgb(theme.surface),
          ['--surface2' as string]: theme.surface2,
          ['--brand' as string]: theme.brand,
          ['--brand-rgb' as string]: hexToRgb(theme.brand),
          ['--on-brand' as string]: theme.onBrand,
          ['--accent' as string]: theme.accent,
          ['--mark' as string]: theme.mark || theme.brand,
          ['--mark-dark' as string]: theme.light?.mark || theme.mark || theme.brand,
          ['--metal-mid' as string]: 'var(--accent)',
          ['--metal-end' as string]: 'rgb(255 255 255 / 0.55)',
          ['--radius' as string]: theme.radius,
        }}
      >
        {theme.finish === 'brushed' && !config.site?.truckStudio && !config.site?.edition && !config.site?.paintStudio && (
          <div
            aria-hidden
            className="pointer-events-none fixed inset-0 z-[1] opacity-[0.045]"
            style={{ backgroundImage: 'repeating-linear-gradient(105deg, #fff 0 1px, transparent 1px 3px)' }}
          />
        )}
        <Daylight>
        {config.site?.paintStudio ? <BodyPage /> : config.site?.edition ? <EditionPage /> : config.site?.truckStudio ? <TruckPage /> : <>
        {theme.day?.layout === 'heritage' ? <>
          <HeritageHeader />
          <HeritageHero />
          <HeritageStory />
          <HeritageRecognition />
          <HeritageArchive />
          <HeritageServices />
          <HeritageWhy />
          <HeritageAreas />
          <HeritageClose />
          <Footer />
        </> : theme.day?.layout === 'splash' ? <>
          <DayHeader />
          <SplashHero />
          <SplashBand />
          {first.map(render)}
          <SplashProblems />
          <SplashServices />
          <SplashSteps />
          <SplashAbout />
          {!presentation.gallery.isExample && <DayGallery />}
          {hasReviews(presentation) && <DayReviews />}
          <DayVisit />
          <DayClose />
          <Footer />
        </> : theme.day ? <>
          <DayHeader />
          <DayHero />
          {first.map(render)}
          <DayProblems />
          <DayServices />
          {modules.includes('gallery') && <DayGallery />}
          <DaySteps />
          <DayAbout />
          <DayReviews />
          <DayVisit />
          <DayClose />
          <Footer />
        </> : <>
        <Header />
        <Hero />
        <ProofStrip />
        {first.map(render)}
        <QuickMatch />
        {lead.map(render)}
        <Services />
        {rest.map(render)}
        <WhyUs />
        {reputation && <Reputation />}
        {config.features?.showReviews !== false && !(reputation && !presentation.reviews.length) && <Reviews />}
        <Visit />
        <FinalCta />
        <Footer />
        </>}
        </>}

        {!isPreview && (
          <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-white/10 bg-[rgba(var(--bg-rgb),0.95)] p-3 backdrop-blur md:hidden">
            {config.business.phone && (
              <a
                href={`tel:${formatPhoneLink(config.business.phone)}`}
                className={`${radius} flex h-12 items-center justify-center gap-2 font-bold uppercase ${profile.emergency ? 'bg-[var(--brand)] text-[var(--on-brand)]' : 'border border-white/25'}`}
              >
                <Phone className="h-4 w-4" />
                {profile.emergency ? 'Call now' : 'Call'}
              </a>
            )}
            <button
              type="button"
              onClick={() => (profile.hero.primaryHref ? openTool(profile.hero.primaryHref) : requestQuote(profile.emergency?.requestOption))}
              className={`${radius} flex h-12 items-center justify-center gap-2 font-bold uppercase ${profile.emergency ? 'border border-white/25' : 'bg-[var(--brand)] text-[var(--on-brand)]'}`}
            >
              <Tag className="h-4 w-4" />
              {profile.emergency ? 'Get help' : profile.hero.primaryHref ? TOOL_LABELS[profile.hero.primaryHref] : 'Estimate'}
            </button>
          </div>
        )}
        </Daylight>

        {isPreview && !embedded && config.attributionId && <PreviewAnalytics attributionId={config.attributionId} />}
        {isPreview && !embedded && <PreviewSalesCta attributionId={config.attributionId} salesPath={config.niche === 'cleaning' ? '/cleaning' : '/auto-repair'} hideSticky={config.slug === 'i-m-maid-for-you-royal-palm-beach-fl-v3' || config.slug.startsWith('i-m-maid-for-you-royal-palm-beach-fl-v3-')} offer={{ ...offerContextFromConfig(liveConfig), lang, demo: pack?.demo || liveConfig.site?.demo }} />}

        {showChat && (
          <Script
            src="https://widgets.leadconnectorhq.com/loader.js"
            data-resources-url="https://widgets.leadconnectorhq.com/chat-widget/loader.js"
            data-widget-id="6968f420d66fc3d0a314aa9e"
            strategy="lazyOnload"
          />
        )}
      </div>
    </SpecialtyContext.Provider>
  )
}

/** Turns the page inside it into a light one. Our own card and demo stay outside and keep their look. */
function Daylight({ children }: { children: ReactNode }) {
  const { bg, light, day, field, brand, onBrand, mark } = useSpecialty().profile.theme
  if (field) return (
    <div className="sp-field text-white" style={{ ['--field' as string]: field.color, ['--on-field-rgb' as string]: hexToRgb(field.text).replace(/,/g, ''), ['--on-field-rgb-commas' as string]: hexToRgb(field.text), ['--field-button' as string]: field.button, ['--on-field-button' as string]: field.onButton }}>
      {children}
    </div>
  )
  if (day) {
    const rgb = (hex: string) => hexToRgb(hex).replace(/,/g, '')
    /** What reads on a button in the text color of a field. */
    const chip = (text: string) => (text === '#FFFFFF' ? day.ink : bg)
    return (
      <div className={`sp-day text-white ${light ? 'sp-light' : ''} ${day.layout === 'splash' ? 'sp-splash' : ''} ${day.layout === 'heritage' ? 'sp-heritage' : ''}`} style={Object.fromEntries(Object.entries({
        'ink-rgb': rgb(day.ink), 'page-ink-rgb': rgb(day.ink), deep: light?.deep || '#060607', block: day.block, 'on-block-rgb': rgb(day.onBlock), 'block-button': day.blockButton, 'on-block-button': day.onBlockButton,
        pop: day.pop, 'on-pop-rgb': rgb(day.onPop), 'pop-button': day.popButton, 'on-pop-button': day.onPopButton, 'page-brand': brand, 'page-on-brand': onBrand, 'page-mark': mark || brand,
        ...(day.layout === 'splash' ? { paper: bg, 'on-brand-rgb': rgb(onBrand || '#FFFFFF'), 'block-chip': chip(day.onBlock), 'pop-chip': chip(day.onPop), 'brand-chip': chip(onBrand || '#FFFFFF') } : {}),
      }).map(([key, value]) => [`--${key}`, value]))}>
        {children}
      </div>
    )
  }
  if (!light) return <>{children}</>
  return (
    <div className="sp-light text-white" style={{ ['--ink-rgb' as string]: hexToRgb(light.ink).replace(/,/g, ''), ['--deep' as string]: light.deep }}>
      {children}
    </div>
  )
}

function hexToRgb(hex: string): string {
  const value = hex.replace('#', '')
  const full = value.length === 3 ? value.split('').map((char) => char + char).join('') : value
  const match = /^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(full)
  if (!match) return '255, 255, 255'
  return `${parseInt(match[1], 16)}, ${parseInt(match[2], 16)}, ${parseInt(match[3], 16)}`
}
