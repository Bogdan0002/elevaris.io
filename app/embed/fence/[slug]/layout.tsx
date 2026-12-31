import type { ReactNode } from 'react'
import { Bare } from '@/app/fence/Bare'

export default function Layout({ children }: { children: ReactNode }) {
  return <Bare frame>{children}</Bare>
}
