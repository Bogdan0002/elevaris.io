import type { GeoPoint } from '../../geo'
import type { LotAnswer } from '../../property'
import { guard, Refused, type Guard } from '../guard'
import { Busy, kindOf } from '../ask'
import { chosenProvider, type LotProvider } from './providers'
import { readLots } from './shapes'

const shared = guard({ again: (error) => error instanceof Busy })

/** The lot at a point, or why there is none. Nothing about the point is kept, and a failure is logged by its kind only. */
export async function findLot(at: GeoPoint, options: { provider?: LotProvider | null; guard?: Guard; signal?: AbortSignal } = {}): Promise<LotAnswer> {
  const provider = options.provider === undefined ? chosenProvider() : options.provider
  if (!provider) return { status: 'unavailable' }
  const covered = provider.covers(at)
  if (covered === 'no') return { status: 'outside' }
  try {
    return await (options.guard ?? shared).run(async (signal) => {
      const answer = readLots(await provider.at(at, signal), at, provider.source())
      if (answer) return answer
      if (covered === 'border') return { status: 'outside' }
      return { status: (await provider.nearby(at, signal)) ? 'road' : 'none' }
    }, options.signal)
  } catch (error) {
    if (!(error instanceof Refused) && !options.signal?.aborted) console.error('[fence] lot lookup failed', provider.id, kindOf(error))
    return { status: 'unavailable' }
  }
}
