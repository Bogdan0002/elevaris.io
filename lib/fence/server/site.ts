import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { FenceBusiness } from '../business'
import { readDesignQuery } from '../design'
import { MAP_KEY } from './readiness'
import { published, usesExamples } from './store'
import { hasRoom } from './usage'

export type Query = Record<string, string | string[] | undefined>

/** What the page component gets. Only public settings: rates, recipients and limits stay here. */
export async function sitePage(slug: string, query: Query, start: 'home' | 'designer' | 'planner' = 'home') {
  const site = await published(slug)
  if (site.state !== 'open') notFound()
  const { office } = site.settings
  // Emergency switch for every company at once. A single company is switched in Ops.
  const planner = site.settings.site.features.planner && process.env.FENCE_PLANNER !== 'off'
  const business = { ...site.settings.site, features: { ...site.settings.site.features, planner } }
  const asked = query.view === 'designer' ? 'designer' as const : query.view === 'plan' ? 'planner' as const : start
  const view = asked === 'planner' && !business.features.planner ? 'designer' as const : asked
  const key = business.features.addressSearch ? process.env[MAP_KEY] : undefined
  return {
    embedHosts: office.embedHosts,
    props: {
      business, view,
      // A style in the address is honored on every view, so a link into the planner can carry one too.
      linked: view === 'home' ? null : readDesignQuery(query, business),
      analytics: office.privacy.analytics,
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
