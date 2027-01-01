import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { googleLab } from '@/lib/fence/server/google-lab'
import Bench from './Bench'
import PropertyStudio from '@/components/templates/fence/v1/PropertyStudio'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Your fence at your home (local prototype)', robots: { index: false, follow: false } }

export default function Page({ searchParams }: { searchParams: { bench?: string } }) {
  const { open, key } = googleLab()
  if (!open) notFound()
  return key && searchParams.bench !== undefined ? <Bench mapKey={key} /> : <PropertyStudio mapKey={key} />
}