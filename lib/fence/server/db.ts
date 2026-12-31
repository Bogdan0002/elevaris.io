import { createHash } from 'crypto'
import { supabaseServer } from '@/lib/db/supabaseServer'

export { supabaseServer as db }

export const MIGRATION_HINT = 'Some configurator tables are not there yet. Run what is missing in Supabase: supabase/migrations/009_fence_configurators.sql, then 010_fence_standalone.sql.'

interface DbError { message: string; code?: string }
export const isMissingTable = (error: DbError) => ['42P01', '42883', 'PGRST202', 'PGRST205'].includes(error.code ?? '') || /does not exist|schema cache/i.test(error.message)

/** For Ops: says what to do instead of passing a database message on. */
export function check(error: DbError | null): void {
  if (!error) return
  if (isMissingTable(error)) throw new Error(MIGRATION_HINT)
  console.error('[fence] database', error.code ?? 'no code')
  throw new Error(/cannot be changed|does not exist/.test(error.message) ? error.message : 'The database did not accept that. Please try again.')
}

export const isUuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)

/** A stand-in for an internet address in rate limits, so the address itself is never stored. */
export function callerOf(request: { headers: { get(name: string): string | null } }): string {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  return createHash('sha256').update(`${ip}:${process.env.OPS_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || ''}`).digest('base64url').slice(0, 22)
}

/** Only pages of this site may post here. A request without the header comes from a program and is judged by the other checks. */
export function sameSite(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try { return new URL(origin).host === request.headers.get('host') } catch { return false }
}

/** Reads a JSON body without ever holding more than `most` bytes. Null when it is too big or not JSON. */
export async function readJson(request: Request, most: number): Promise<unknown> {
  if (Number(request.headers.get('content-length') ?? 0) > most || !request.body) return null
  const reader = request.body.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > most) { await reader.cancel(); return null }
    parts.push(value)
  }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8')) } catch { return null }
}

/** Keeps work going after the answer is out. Vercel stops a function that has answered unless it is told to wait. */
export function afterwards(work: Promise<unknown>): void {
  const quiet = work.catch(() => console.error('[fence] background work failed'))
  const vercel = (globalThis as Record<symbol, { get?: () => { waitUntil?: (work: Promise<unknown>) => void } } | undefined>)[Symbol.for('@vercel/request-context')]
  vercel?.get?.()?.waitUntil?.(quiet)
}
