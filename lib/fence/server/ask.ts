/** Asking an outside map service. Messages name the kind of trouble only, never the place that was asked about. */

/** Worth one more try: no connection, too many requests, a fault on their side. */
export class Busy extends Error {}
/** The service answered with something we can't use. Asking again would not help. */
export class BadAnswer extends Error {}

export type Fetch = typeof fetch
const MAX_BYTES = 3_000_000

/** Reads JSON with a limit on its size. ArcGIS reports most errors with status 200, so the reader has to look for those. */
export async function askJson(send: Fetch, url: string, init: RequestInit): Promise<unknown> {
  let response: Response
  try { response = await send(url, { ...init, cache: 'no-store', redirect: 'error' }) } catch (error) {
    if (init.signal?.aborted) throw error
    throw new Busy('connection')
  }
  const refuse = async (error: Error) => { await response.body?.cancel(); throw error }
  if (response.status === 429 || response.status >= 500) await refuse(new Busy(`status ${response.status}`))
  if (!response.ok) await refuse(new BadAnswer(`status ${response.status}`))
  if (Number(response.headers.get('content-length') ?? 0) > MAX_BYTES) await refuse(new BadAnswer('too much'))
  const text = await response.text()
  if (text.length > MAX_BYTES) throw new BadAnswer('too much')
  try { return JSON.parse(text) } catch { throw new BadAnswer('not JSON') }
}

/** What goes into a log line. Foreign errors only give their name, because their message may repeat the question. */
export const kindOf = (error: unknown) => (error instanceof Busy || error instanceof BadAnswer ? error.message : error instanceof Error ? error.name : 'unknown')
