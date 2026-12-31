import type { FenceRequest } from './request'

/**
 * Where a demo request goes: into this browser tab, without any network call. A live company posts to our server
 * instead. The company's own settings decide which one is used, never the address bar.
 */
export interface SampleInbox {
  send(request: FenceRequest): FenceRequest[]
  list(): FenceRequest[]
  clear(): void
}

export function sampleInbox(slug: string, storage: () => Storage = () => window.sessionStorage): SampleInbox {
  const key = `fence-sample-inbox:v2:${slug}`
  // Kept when the browser refuses storage, or when it is full.
  let memory: FenceRequest[] | null = null
  // Lines drawn over a real map are never written down, not even in this tab.
  let unsaved: FenceRequest[] = []

  function stored(): FenceRequest[] {
    if (memory) return memory
    try {
      const saved: unknown = JSON.parse(storage().getItem(key) ?? '[]')
      return Array.isArray(saved) ? saved.filter((item): item is FenceRequest => item?.version === 2 && item?.mode === 'sample') : []
    } catch {
      return []
    }
  }

  const list = () => (unsaved.length ? [...unsaved, ...stored()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : stored())

  return {
    list,
    send(request) {
      if (request.mode !== 'sample') throw new Error('The sample inbox only takes sample requests.')
      // The same request sent twice is still one request.
      if (list().some((item) => item.reference === request.reference)) return list()
      if (request.plan?.source === 'live-map') {
        unsaved = [request, ...unsaved].slice(0, 10)
        return list()
      }
      const next = [request, ...stored()].slice(0, 10)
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
