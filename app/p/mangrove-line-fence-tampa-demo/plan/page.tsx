import { notFound } from 'next/navigation'
import FenceSite from '@/components/templates/fence/v1/FenceSite'
import { mangroveLine } from '@/lib/fence/business'
import { readDesignQuery } from '@/lib/fence/design'
import { metadata as demo } from '../page'

/**
 * The same fictional company with the yard planner switched on. An experiment: it only exists where the server is
 * started with FENCE_PLANNER=on, and nothing links to it. See docs/fence-demo.md.
 *
 * FENCE_LIVE_MAP=licensed adds the address search and the satellite map. The word is meant literally: Mapbox only lets
 * people trace its imagery commercially under a Commercial Satellite license, and drawing a fence line on it is that.
 */
export const metadata = { ...demo, title: { absolute: `${mangroveLine.name} | Yard planner experiment` } }
export { viewport } from '../page'
export const dynamic = 'force-dynamic'

const MAP_TOKEN = 'NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN'

export default function Page({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  if (process.env.FENCE_PLANNER !== 'on') notFound()
  const { view } = searchParams
  // Read by name at run time. A Mapbox browser token is public by design and limited by its allowed websites.
  const token = process.env.FENCE_LIVE_MAP === 'licensed' ? process.env[MAP_TOKEN] : undefined
  return (
    <FenceSite
      planner mapToken={token} business={mangroveLine}
      view={view === 'designer' ? 'designer' : view === 'plan' ? 'planner' : 'home'}
      linked={view === 'designer' ? readDesignQuery(searchParams, mangroveLine) : null}
    />
  )
}
