import type { Metadata } from 'next'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { growthMetadata } from '@/lib/growth/metadata'

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata('Terms and Conditions', 'Terms and Conditions for Elevaris.', '/terms-and-conditions')
  : { title: 'Terms and Conditions' }

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children
}
