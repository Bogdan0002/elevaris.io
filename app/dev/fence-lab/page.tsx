import { notFound } from 'next/navigation'
import { labOpen } from '@/lib/fence/server/lab'
import Lab from './Lab'

/** The scenes without the site around them, for the picture scripts and for checking joints up close. Local only. */
export default function Page({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  if (!labOpen()) notFound()
  return <Lab yard={searchParams.scene === 'yard' || searchParams.scene === 'lot'} real={searchParams.scene === 'lot'} />
}