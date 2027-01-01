import type { Metadata } from 'next'
import { assertOpsAccess } from '@/lib/ops/guard'
import { OPS_MAP_KEY, opsMapKey } from '@/lib/fence/server/google-lab'
import PropertyStudio from '@/components/templates/fence/v1/PropertyStudio'
import { strong } from '../ai-chat/ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Fence at a real address' }, robots: { index: false, follow: false } }

/** Our fence in Google's 3D view of a real address. For us only: the key reaches nobody who isn't logged in. */
export default async function Page() {
  try { await assertOpsAccess() } catch { return <div className="grid min-h-screen place-items-center bg-[#0C0B0E] p-6 text-white"><a href="/preview/login?next=/preview/fence-3d" className={strong}>Log in to open this page</a></div> }
  return <PropertyStudio mapKey={opsMapKey()} keyName={OPS_MAP_KEY} back="/preview" />
}