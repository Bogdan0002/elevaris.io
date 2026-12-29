import type { Metadata } from 'next'
import { ProspectingShell } from './Shell'

export const metadata: Metadata = { title: { absolute: 'Prospecting' }, robots: { index: false, follow: false } }

export default function ProspectingLayout({ children }: { children: React.ReactNode }) {
  return <ProspectingShell>{children}</ProspectingShell>
}
