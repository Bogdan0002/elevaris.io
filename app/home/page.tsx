import { permanentRedirect } from 'next/navigation'
import { growthSiteEnabled } from '@/lib/growth/flag'
import LegacyHomePage from './legacy-page'

export default function HomePage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  if (!growthSiteEnabled()) return <LegacyHomePage />
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(searchParams || {})) {
    if (typeof value === 'string') params.set(key, value)
    else if (Array.isArray(value) && value[0]) params.set(key, value[0])
  }
  const query = params.toString()
  permanentRedirect(query ? `/?${query}` : '/')
}
