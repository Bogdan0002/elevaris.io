import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { campaignOf, type Campaign, type FenceBusiness } from '../business'
import { readDesignQuery } from '../design'
import { MAP_KEY, siteAddress } from './readiness'
import { activeHost } from './domains'
import { labOpen } from './lab'
import { isFictional, publicPath, published, usesExamples } from './store'
import { hasRoom } from './usage'

export type Query = Record<string, string | string[] | undefined>

/** What the page component gets. Only public settings: rates, recipients and limits stay here. */
export async function sitePage(slug: string, query: Query, start: 'home' | 'designer' | 'planner' = 'home', landing?: { campaign?: string }) {
  const site = await published(slug)
  if (site.state !== 'open') notFound()
  const pages = site.settings.site.pages ?? 'website'
  // Without a homepage, its address leads to the landing page. The frame version starts with the designer and stays.
  if (!landing && pages === 'landing' && start !== 'designer') redirect(landingPath(slug) + queryText({ ...query, ...(start === 'planner' ? { view: 'plan' } : {}) }))
  if (landing && pages === 'website') notFound()
  const campaign = landing?.campaign ? campaignOf(site.settings.site, landing.campaign) : null
  if (landing?.campaign && !campaign) notFound()
  const { office } = site.settings
  // Emergency switch for every company at once. A single company is switched in Ops.
  const planner = site.settings.site.features.planner && process.env.FENCE_PLANNER !== 'off'
  const { ads: _ads, ...open } = site.settings.site
  const business: FenceBusiness = { ...open, ...(adsOn(site.settings.site) ? { ads: _ads } : {}), features: { ...site.settings.site.features, planner } }
  const asked = query.view === 'designer' ? 'designer' as const : query.view === 'plan' ? 'planner' as const : start
  const view = asked === 'planner' && !business.features.planner ? 'designer' as const : asked
  const key = business.features.addressSearch ? process.env[MAP_KEY] : undefined
  return {
    embedHosts: office.embedHosts,
    props: {
      business, view,
      // A style in the address is honored on every view, so a link into the planner can carry one too.
      linked: view === 'home' && !landing ? null : readDesignQuery(query, business),
      landing: landing && { campaign, mainSite: mainSiteOf(slug, business) },
      analytics: office.privacy.analytics,
      // Both switches and a real company. The numbers don't even reach the page otherwise.
      ads: adsOn(business) ? { google: business.ads!.google, meta: business.ads!.meta } : undefined,
      // The county's address points. Always there on a developer's machine, switched on by hand in production.
      addressSearch: usesExamples(slug) || process.env.NODE_ENV !== 'production' || process.env.FENCE_COUNTY_ADDRESS === 'on',
      examples: usesExamples(slug),
      mapKey: key && (await hasRoom(site.company?.id ?? null, office.limits, 'google-map')) ? key : null,
      // Google's own 3D picture of the neighborhood. Three switches: the server, the company and its daily limit.
      map3d: Boolean(key) && process.env.FENCE_GOOGLE_3D === 'on' && business.features.streetView3d && (await hasRoom(site.company?.id ?? null, office.limits, 'google-3d')),
      // Only after Google has agreed in writing. See docs/fence-demo.md.
      mapDraw: process.env.FENCE_GOOGLE_DRAW === 'on',
    },
  }
}

/** Off on every server until FENCE_ADS says otherwise, and never for a demo. */
export const adsOn = ({ ads, mode }: FenceBusiness) => process.env.FENCE_ADS === 'on' && mode === 'live' && Boolean(ads?.on && (ads.google || ads.meta))

export const landingPath = (slug: string, campaign?: string) => `/design/${slug}${campaign ? `/${campaign}` : ''}`

function queryText(query: Query) {
  const text = new URLSearchParams(Object.entries(query).flatMap(([name, value]) => typeof value === 'string' ? [[name, value]] : [])).toString()
  return text ? `?${text}` : ''
}

/** The invented company's own website is a mock on this computer, and its full homepage everywhere else. */
const mainSiteOf = (slug: string, business: FenceBusiness) => isFictional(slug) ? labOpen() ? '/dev/contractor-site' : publicPath(slug) : business.mainSite

/** `/design/<company>` and `/design/<company>/<campaign>`. Anything longer or unknown does not exist. */
export async function landingPage(slug: string, rest: string[] | undefined, query: Query) {
  if ((rest?.length ?? 0) > 1) notFound()
  return (await sitePage(slug, query, 'home', { campaign: rest?.[0] })).props
}

/** The clean address is the canonical one, so tracking words never end up in a search engine. Campaigns stay out of it. */
export async function landingMetadata(slug: string, rest?: string[]): Promise<Metadata> {
  const site = await published(slug)
  if (site.state !== 'open' || (site.settings.site.pages ?? 'website') === 'website') return siteMetadata('')
  const business = site.settings.site
  const campaign: Campaign | null = rest?.[0] ? campaignOf(business, rest[0]) : null
  const base = metadataOf(business, `${campaign?.title ?? 'Design your fence'} | ${business.name}`)
  return {
    ...base,
    ...(campaign ? { robots: { index: false, follow: business.mode === 'live' } } : {}),
    // With its own address switched on, that one is the original and the hosted page is the spare.
    alternates: { canonical: await activeHost(site.company?.id).then((host) => (host ? `https://${host}/${campaign?.slug ?? ''}` : siteAddress() + landingPath(slug, campaign?.slug))) },
  }
}

/** A demo is never indexed. A live company is, under its own name. */
export async function siteMetadata(slug: string, title?: string): Promise<Metadata> {
  const site = await published(slug)
  if (site.state !== 'open') return { title: { absolute: 'Not available' }, robots: { index: false, follow: false } }
  return metadataOf(site.settings.site, title)
}

export function metadataOf(business: FenceBusiness, title?: string): Metadata {
  const demo = business.mode === 'demo'
  const description = demo ? 'Interactive fence designer demo.' : `Design a fence in 3D and send it to ${business.name}, ${business.area}.`
  return {
    title: { absolute: title ?? `${business.name} | ${demo ? 'Interactive demo' : 'Fence designer'}` }, description,
    robots: demo ? { index: false, follow: false, noarchive: true, googleBot: { index: false, follow: false } } : { index: true, follow: true },
    icons: { icon: '/fence/brand/icon.svg', shortcut: '/fence/brand/icon.svg', apple: '/fence/brand/icon.svg' },
    openGraph: { title: business.name, description, images: [{ url: '/fence/share.jpg', width: 1200, height: 630 }], type: 'website' },
    twitter: { card: 'summary_large_image', title: business.name, description, images: [{ url: '/fence/share.jpg', width: 1200, height: 630 }] },
  }
}
