import type { ReactNode } from 'react'
import { OpsBar } from './OpsBar'

export default function PreviewLayout({ children }: { children: ReactNode }) {
  return <><OpsBar />{children}</>
}
