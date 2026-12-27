import type { SmartEvent } from './smart-events'

const FLUSH_MS = 2_000
const BATCH = 40
const LIMIT = 400
const MAX_TRIES = 6

export interface QueueEnv {
  /** Resolves to true when stored (or refused for good), false when it should be tried again. */
  post(batch: SmartEvent[]): Promise<boolean>
  /** Hands the batch to the browser for delivery after the page is gone. */
  beacon(batch: SmartEvent[]): boolean
  later(run: () => void, ms: number): unknown
}

/**
 * Collects events and sends them in small groups. An event keeps its id however often it is sent, and the server stores an id once,
 * so repeating a delivery is always safe.
 */
export class SmartQueue {
  private events: SmartEvent[] = []
  private timer = false
  private busy = false
  private tries = 0

  constructor(private env: QueueEnv) {}

  get size() { return this.events.length }

  push(event: SmartEvent) {
    this.events.push(event)
    if (this.events.length > LIMIT) this.events.splice(0, this.events.length - LIMIT)
    this.schedule(FLUSH_MS)
  }

  private schedule(ms: number) {
    if (this.timer) return
    this.timer = true
    this.env.later(() => { this.timer = false; void this.flush() }, ms)
  }

  async flush() {
    if (this.busy || !this.events.length) return
    this.busy = true
    const batch = this.events.slice(0, BATCH)
    const stored = await this.env.post(batch).catch(() => false)
    this.busy = false
    if (stored) {
      this.drop(batch)
      this.tries = 0
      if (this.events.length) this.schedule(0)
      return
    }
    this.tries += 1
    // Offline for a long time: keep what is there and try again with the next event.
    if (this.tries < MAX_TRIES) this.schedule(Math.min(FLUSH_MS * 2 ** this.tries, 60_000))
    else this.tries = 0
  }

  /** The page is being hidden or closed. Also repeats what is on its way, because that request may be cut off. */
  leave() {
    while (this.events.length) {
      const batch = this.events.slice(0, BATCH)
      if (!this.env.beacon(batch)) return
      this.drop(batch)
    }
  }

  private drop(batch: SmartEvent[]) {
    const sent = new Set(batch.map((event) => event.id))
    this.events = this.events.filter((event) => !sent.has(event.id))
  }
}
