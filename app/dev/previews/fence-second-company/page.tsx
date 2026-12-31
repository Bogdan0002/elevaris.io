import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import LandingEntry from '@/components/templates/fence/v1/LandingEntry'
import WebsiteEntry from '@/components/templates/fence/v1/WebsiteEntry'
import { campaignOf, secondCompany } from '@/lib/fence/business'
import { readDesignQuery } from '@/lib/fence/design'
import { labOpen } from '@/lib/fence/server/lab'

export const dynamic = 'force-dynamic'
// The example of a second company: same components, another fixture. Only for local use.
export const metadata: Metadata = {
  title: { absolute: `${secondCompany.name} | Interactive demo` },
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default function Page({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  if (!labOpen()) notFound()
  // ?page=landing shows the page for companies with their own website, &campaign=dark-walnut its campaign.
  const landing = searchParams.page === 'landing' ? { campaign: campaignOf(secondCompany, String(searchParams.campaign ?? '')), mainSite: 'https://www.example.com' } : undefined
  const view = searchParams.view === 'designer' ? 'designer' : searchParams.view === 'plan' ? 'planner' : 'home'
  return (
    <>
      {/* The agency's own menu shows on /dev pages. It doesn't on /p/ pages, where a real preview would live. */}
      <style>{'nav.fixed { display: none !important; }'}</style>
      {landing ? <LandingEntry business={secondCompany} view={view} analytics={false} landing={landing} />
        : <WebsiteEntry business={secondCompany} view={view} linked={view === 'home' ? null : readDesignQuery(searchParams, secondCompany)} analytics={false} />}
    </>
  )
}
