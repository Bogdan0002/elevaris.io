import type { GeoPoint } from './geo'

/**
 * Finding a home by address. The planner only knows `PlaceProvider`; everything Mapbox is in `mapboxPlaces`.
 * What someone types and what comes back stays in memory: nothing here writes, logs or passes it on.
 */
export interface Suggestion {
  id: string
  title: string
  detail: string
}

export interface PlaceProvider {
  suggest: (query: string, signal: AbortSignal) => Promise<Suggestion[]>
  locate: (id: string, signal: AbortSignal) => Promise<GeoPoint>
}

/** Suggestions lean towards Tampa Bay. Always sent, because without it Mapbox would go by the visitor's IP address. */
const TAMPA_BAY = '-82.4572,27.9506'
const SEARCH = 'https://api.mapbox.com/search/searchbox/v1'

/** Mapbox Search Box: any number of suggestions and one retrieve share a session. */
export function mapboxPlaces(token: string, { fetch: get = (...args: Parameters<typeof fetch>) => fetch(...args), session: makeSession = () => crypto.randomUUID() }: { fetch?: typeof fetch; session?: () => string } = {}): PlaceProvider {
  let session: string | null = null
  async function ask(path: string, query: Record<string, string>, signal: AbortSignal) {
    session ??= makeSession()
    const response = await get(`${SEARCH}/${path}?${new URLSearchParams({ ...query, session_token: session, access_token: token })}`, { signal, referrerPolicy: 'strict-origin-when-cross-origin' })
    // The status is enough. The address of the request contains what was typed.
    if (!response.ok) throw new Error(`Address search answered ${response.status}`)
    return response.json()
  }
  return {
    async suggest(query, signal) {
      const found = await ask('suggest', { q: query.slice(0, 256), country: 'US', types: 'address', language: 'en', limit: '5', proximity: TAMPA_BAY }, signal)
      return ((found.suggestions ?? []) as { mapbox_id: string; name: string; place_formatted?: string }[]).map((item) => ({ id: item.mapbox_id, title: item.name, detail: item.place_formatted ?? '' }))
    },
    async locate(id, signal) {
      const found = await ask(`retrieve/${encodeURIComponent(id)}`, {}, signal)
      session = null
      const [longitude, latitude] = (found.features?.[0]?.geometry?.coordinates ?? []) as number[]
      if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) throw new Error('That address has no position')
      return { longitude, latitude }
    },
  }
}

export type SearchState =
  | { is: 'idle' }
  | { is: 'searching'; found: Suggestion[] }
  | { is: 'found'; found: Suggestion[] }
  | { is: 'nothing' }
  | { is: 'failed'; during: 'search' | 'locate' }
  | { is: 'locating' }

/** Waits for a pause in typing, drops answers to older questions and gives up on slow ones. */
export function createSearch({ provider, onState, onPlace, pause = 280, patience = 8000, least = 4 }: {
  provider: PlaceProvider
  onState: (state: SearchState) => void
  onPlace: (origin: GeoPoint, picked: Suggestion) => void
  pause?: number
  patience?: number
  least?: number
}) {
  let current: AbortController | null = null
  let waiting: ReturnType<typeof setTimeout> | undefined
  let found: Suggestion[] = []
  let again: (() => void) | null = null

  function cancel() {
    clearTimeout(waiting)
    current?.abort()
    current = null
  }
  async function run<T>(work: (signal: AbortSignal) => Promise<T>, done: (value: T) => void, during: 'search' | 'locate') {
    const mine = new AbortController()
    current = mine
    let late: ReturnType<typeof setTimeout> | undefined
    try {
      const value = await Promise.race([work(mine.signal), new Promise<never>((_, no) => { late = setTimeout(() => no(new Error('Too slow')), patience) })])
      if (current === mine) done(value)
    } catch {
      if (current === mine) onState({ is: 'failed', during })
    } finally {
      clearTimeout(late)
      if (current === mine) current = null
      mine.abort()
    }
  }
  return {
    type(text: string) {
      cancel()
      const query = text.trim()
      if (query.length < least) {
        found = []
        return onState({ is: 'idle' })
      }
      again = () => {
        onState({ is: 'searching', found })
        void run((signal) => provider.suggest(query, signal), (list) => {
          found = list
          onState(list.length ? { is: 'found', found: list } : { is: 'nothing' })
        }, 'search')
      }
      waiting = setTimeout(again, pause)
    },
    pick(choice: Suggestion) {
      cancel()
      again = () => {
        onState({ is: 'locating' })
        void run((signal) => provider.locate(choice.id, signal), (origin) => onPlace(origin, choice), 'locate')
      }
      again()
    },
    retry() {
      cancel()
      again?.()
    },
    stop: cancel,
  }
}
