import type { Viewport } from 'next'
import WebsiteEntry from '@/components/templates/fence/v1/WebsiteEntry'
import { mangroveLine } from '@/lib/fence/business'
import { metadataOf, sitePage, type Query } from '@/lib/fence/server/site'

// Its own address, because links to it are already out. The settings come from Ops, or from the code while the database
// has none. No sales overlay and no preview tracking. See docs/fence-demo.md.
export const dynamic = 'force-dynamic'
export const metadata = {
  ...metadataOf(mangroveLine),
  description: 'A fictional Tampa Bay fence company with an interactive 3D fence designer. Demo only.',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0D352D' }

export default async function Page({ searchParams }: { searchParams: Query }) {
  const { props } = await sitePage(mangroveLine.slug, searchParams)
  return <WebsiteEntry {...props} />
}