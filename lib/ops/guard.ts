import { cookies } from 'next/headers'
import { OPS_COOKIE, opsUnlocked, verifyOpsSession } from './session'

export class OpsAuthError extends Error {
  constructor() {
    super('Unauthorized')
  }
}

/** For pages, server actions and API routes: only someone who logged in at /preview/login gets past this. */
export async function assertOpsAccess(): Promise<void> {
  if (opsUnlocked() || await verifyOpsSession(cookies().get(OPS_COOKIE)?.value)) return
  throw new OpsAuthError()
}
