import type { Metadata, Viewport } from 'next'
import FenceSite from '@/components/templates/fence/v1/FenceSite'
import { mangroveLine } from '@/lib/fence/business'
import { readDesignQuery } from '@/lib/fence/design'

// A static route on purpose: no database record, no sales overlay, no preview tracking. See docs/fence-demo.md.
export const metadata: Metadata = {
  title: { absolute: `${mangroveLine.name} | Interactive demo` },
  description: 'A fictional Tampa Bay fence company with an interactive 3D fence designer. Demo only.',
  robots: { index: false, follow: false, noarchive: true, googleBot: { index: false, follow: false } },
  icons: { icon: '/fence/brand/icon.svg', shortcut: '/fence/brand/icon.svg', apple: '/fence/brand/icon.svg' },
  openGraph: { title: mangroveLine.name, description: 'Interactive fence designer demo. Fictional contractor.', images: ['/fence/hero-s.webp'], type: 'website' },
  twitter: { card: 'summary_large_image', title: mangroveLine.name, description: 'Interactive fence designer demo. Fictional contractor.', images: ['/fence/hero-s.webp'] },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0D352D' }

export default function Page({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const designer = searchParams.view === 'designer'
  return <FenceSite business={mangroveLine} view={designer ? 'designer' : 'home'} linked={designer ? readDesignQuery(searchParams, mangroveLine) : null} />
}
