import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import FenceSite from '@/components/templates/fence/v1/FenceSite'
import { secondCompany } from '@/lib/fence/business'
import { readDesignQuery } from '@/lib/fence/design'

// The example of a second company: same components, another fixture. Only for local use.
export const metadata: Metadata = {
  title: { absolute: `${secondCompany.name} | Interactive demo` },
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default function Page({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const view = searchParams.view === 'designer' ? 'designer' : searchParams.view === 'plan' ? 'planner' : 'home'
  return (
    <>
      {/* The agency's own menu shows on /dev pages. It doesn't on /p/ pages, where a real preview would live. */}
      <style>{'nav.fixed { display: none !important; }'}</style>
      <FenceSite business={secondCompany} view={view} linked={view === 'home' ? null : readDesignQuery(searchParams, secondCompany)} analytics={false} />
    </>
  )
}
