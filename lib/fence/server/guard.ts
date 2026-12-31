/**
 * Keeps a slow or broken map service from taking our own pages down with it. Everything lives in the memory of one
 * server process and holds only counters, never what was asked.
 */
export interface Guard {
  /** Runs the work with one deadline for everything, and tries once more after a short wait when `again` says so. */
  run<T>(work: (signal: AbortSignal) => Promise<T>, outside?: AbortSignal): Promise<T>
}
export class Refused extends Error {}

interface Limits { timeoutMs: number; atOnce: number; failures: number; restMs: number; waitMs: number; again: (error: unknown) => boolean; now: () => number }
const usual: Limits = { timeoutMs: 8000, atOnce: 6, failures: 4, restMs: 60_000, waitMs: 250, again: () => false, now: Date.now }

export function guard(options: Partial<Limits> = {}): Guard {
  const { timeoutMs, atOnce, failures, restMs, waitMs, again, now } = { ...usual, ...options }
  let running = 0
  let failed: number[] = []
  let closedUntil = 0
  return {
    async run(work, outside) {
      if (now() < closedUntil) throw new Refused('resting')
      if (running >= atOnce) throw new Refused('busy')
      running++
      const clock = AbortSignal.timeout(timeoutMs)
      const signal = outside ? AbortSignal.any([clock, outside]) : clock
      /** Some work forgets to listen to the signal. The caller gets its answer in time either way. */
      const inTime = <T>(task: Promise<T>) => new Promise<T>((resolve, reject) => {
        if (signal.aborted) return reject(signal.reason)
        const stop = () => reject(signal.reason)
        signal.addEventListener('abort', stop, { once: true })
        task.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop))
      })
      try {
        try { return await inTime(work(signal)) } catch (error) {
          if (signal.aborted || !again(error)) throw error
          await inTime(new Promise((resolve) => setTimeout(resolve, waitMs)))
          return await inTime(work(signal))
        }
      } catch (error) {
        // A visitor who leaves is not a fault of the service.
        if (!outside?.aborted) {
          failed = [...failed.filter((time) => now() - time < restMs), now()]
          if (failed.length >= failures) { closedUntil = now() + restMs; failed = [] }
        }
        throw error
      } finally { running-- }
    },
  }
}

/** A limit per caller for as long as this process lives. The shared limit in the database comes on top of it. */
export function callerLimit(most: number, windowMs: number, now: () => number = Date.now) {
  const seen = new Map<string, { until: number; count: number }>()
  return (caller: string): boolean => {
    if (seen.size > 5000) seen.forEach((item, key) => { if (item.until <= now()) seen.delete(key) })
    if (seen.size > 20_000) seen.clear()
    const item = seen.get(caller)
    if (!item || item.until <= now()) { seen.set(caller, { until: now() + windowMs, count: 1 }); return true }
    return ++item.count <= most
  }
}
