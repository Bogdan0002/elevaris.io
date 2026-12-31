import type { SampleRequest } from './request'

/**
 * Where a finished request goes. The demo only has the sample inbox below, which keeps requests in this browser tab
 * and makes no network calls. A live version would be a second implementation, chosen in code by the page that
 * mounts the site. It must never be chosen by the address bar.
 */
export interface RequestTransport {
  readonly mode: 'sample'
  send(request: SampleRequest): SampleRequest[]
  list(): SampleRequest[]
  clear(): void
}

export function sampleInbox(slug: string, storage: () => Storage = () => window.sessionStorage): RequestTransport {
  const key = `fence-sample-inbox:v1:${slug}`
  // Kept when the browser refuses storage, or when it is full.
  let memory: SampleRequest[] | null = null
  // Lines drawn over a real map are never written down, not even in this tab.
  let unsaved: SampleRequest[] = []

  function stored(): SampleRequest[] {
    if (memory) return memory
    try {
      const saved: unknown = JSON.parse(storage().getItem(key) ?? '[]')
      return Array.isArray(saved) ? saved.filter((item): item is SampleRequest => item?.version === 1 && item?.mode === 'sample') : []
    } catch {
      return []
    }
  }

  const list = () => (unsaved.length ? [...unsaved, ...stored()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : stored())

  return {
    mode: 'sample',
    list,
    send(request) {
      // The same request sent twice is still one request.
      if (list().some((item) => item.reference === request.reference)) return list()
      if (request.plan?.source === 'live-map') {
        unsaved = [request, ...unsaved].slice(0, 10)
        return list()
      }
      const saved = stored()
      const next = [request, ...saved].slice(0, 10)
      try {
        storage().setItem(key, JSON.stringify(next))
        memory = null
      } catch {
        memory = next
      }
      return list()
    },
    clear() {
      memory = null
      unsaved = []
      try {
        storage().removeItem(key)
      } catch {
        /* Nothing was stored. */
      }
    },
  }
}
