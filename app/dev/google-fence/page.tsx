import { notFound } from 'next/navigation'
import { googleLab } from '@/lib/fence/server/google-lab'
import Bench from './Bench'

export const dynamic = 'force-dynamic'

export default function Page() {
  const { open, key } = googleLab()
  if (!open || !key) notFound()
  return <Bench mapKey={key} />
}