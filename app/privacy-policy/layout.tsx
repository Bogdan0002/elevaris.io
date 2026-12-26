import type { Metadata } from 'next'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { growthMetadata } from '@/lib/growth/metadata'

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata('Privacy Policy', 'Privacy Policy for Elevaris.', '/privacy-policy')
  : { title: 'Privacy Policy' }

export default function PrivacyPolicyLayout({ children }: { children: React.ReactNode }) {
  return children
}
