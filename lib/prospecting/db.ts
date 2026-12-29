import { NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/db/supabaseServer'
import { assertOpsAccess, OpsAuthError } from '@/lib/ops/guard'

export const MIGRATION_HINT = 'The prospecting tables are not there yet. Run supabase/migrations/008_prospecting.sql in Supabase.'

export function dbError(error: { message: string } | null): never | void {
  if (!error) return
  if (/does not exist|schema cache|Could not find the table/i.test(error.message)) throw new Error(MIGRATION_HINT)
  throw new Error(error.message)
}

export async function opsRoute(run: () => Promise<Response>): Promise<Response> {
  try {
    await assertOpsAccess()
    return await run()
  } catch (error) {
    if (error instanceof OpsAuthError) return NextResponse.json({ error: 'Please log in again' }, { status: 401 })
    const message = error instanceof Error ? error.message : 'Something went wrong'
    const status = /log in/i.test(message) ? 401 : /not there yet|missing/i.test(message) ? 503 : 400
    return NextResponse.json({ error: message }, { status })
  }
}

export async function settingsRow() {
  const { data, error } = await supabaseServer.from('prospecting_settings').select('*').eq('id', 'workspace').maybeSingle()
  dbError(error)
  return data
}

export async function operatorName(): Promise<string> {
  const settings = await settingsRow()
  return settings?.operator_name || 'Dan'
}

export { supabaseServer }
