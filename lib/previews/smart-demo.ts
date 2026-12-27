import { STAGES, SUBSTEPS, type CloseReason, type Entry, type SmartEventInput, type StageId, type Transition } from './smart-events'

/** Without any input for this long, and with nothing playing, the visitor counts as idle. Watching the animation is not idle. */
export const IDLE_AFTER_MS = 30_000
/** After a tap, key press or scroll the visitor counts as actively engaged for this long. */
export const ACTIVE_FOR_MS = 10_000
/** While the demo is on screen its totals are saved this often, so a killed tab loses at most this much. */
export const CHECKPOINT_MS = 15_000

/** Everything the run needs from the outside, so tests can drive it with their own clock. */
export interface DemoEnv {
  /** Monotonic milliseconds since the page opened (performance.now). */
  now(): number
  visible(): boolean
  id(): string
  emit(event: SmartEventInput): void
}

interface Totals {
  elapsed: number
  visible: number
  active: number
  autoplay: number
  paused: number
  idle: number
  interactions: number
}

const empty = (): Totals => ({ elapsed: 0, visible: 0, active: 0, autoplay: 0, paused: 0, idle: 0, interactions: 0 })
const SCENES = STAGES.slice(0, 5)

/**
 * One viewing of the Smart Website demo, from opening it until it is closed or watched again.
 * It only listens: the demo decides what happens and tells the run about it.
 */
export class DemoRun {
  readonly id: string
  private run = empty()
  private here = empty()
  private stage: StageId | null = null
  private visit = 0
  private last: number
  private lastInput: number
  /** When playback last stopped or the stage changed; being idle is counted from there. */
  private quietSince: number
  private lastCheckpoint = 0
  private shown: boolean
  private playing = true
  private userPaused = false
  private seen = new Set<StageId>()
  private substeps = new Set<string>()
  private waiting: string[] = []
  private completed = false
  private priced = false
  private ended = false

  constructor(private env: DemoEnv, private context: { entry: Entry; scenario?: string }, replayOf?: DemoRun) {
    this.id = env.id()
    this.last = env.now()
    this.lastInput = this.last
    this.quietSince = this.last
    this.shown = env.visible()
    this.send(replayOf ? 'smart_demo_replay' : 'smart_demo_open', { previousRunId: replayOf?.id })
    this.enter('local_search', replayOf ? 'replay' : 'open')
  }

  get current() { return this.stage }

  private send(event: SmartEventInput['event'], extra: Partial<SmartEventInput> = {}) {
    this.env.emit({
      event,
      runId: this.id,
      entry: this.context.entry,
      scenario: this.context.scenario,
      ...(this.stage && { stage: this.stage, visit: this.visit }),
      pageMs: this.env.now(),
      elapsedMs: this.run.elapsed,
      visibleMs: this.run.visible,
      interactions: this.run.interactions,
      ...extra,
    })
  }

  private totals(): Partial<SmartEventInput> {
    return {
      activeMs: this.run.active,
      autoplayMs: this.run.autoplay,
      pausedMs: this.run.paused,
      idleMs: this.run.idle,
      stageElapsedMs: this.here.elapsed,
      stageVisibleMs: this.here.visible,
      stageInteractions: this.here.interactions,
    }
  }

  /** Books the time since the last call. Called before anything changes, so each slice has one state. */
  private settle() {
    const now = this.env.now()
    const from = this.last
    const time = Math.max(0, now - from)
    this.last = now
    if (!time || this.ended) return
    const overlap = (start: number, end: number) => Math.max(0, Math.min(now, end) - Math.max(from, start))
    for (const totals of [this.run, this.here]) {
      totals.elapsed += time
      if (!this.shown) continue
      totals.visible += time
      totals.active += overlap(this.lastInput, this.lastInput + ACTIVE_FOR_MS)
      if (this.isPlaying()) totals.autoplay += time
      else {
        if (this.userPaused) totals.paused += time
        totals.idle += overlap(Math.max(this.lastInput, this.quietSince) + IDLE_AFTER_MS, Infinity)
      }
    }
  }

  private isPlaying() {
    return this.playing && !this.userPaused && this.stage !== null && SCENES.includes(this.stage)
  }

  private enter(stage: StageId, transition: Transition) {
    const previousStage = this.stage || undefined
    this.stage = stage
    this.quietSince = this.last
    this.visit += 1
    this.here = empty()
    this.substeps.clear()
    this.waiting = []
    this.seen.add(stage)
    this.send('smart_demo_stage_enter', { previousStage, transition })
  }

  private leave(transition: Transition, nextStage?: StageId, closeReason?: CloseReason) {
    this.send('smart_demo_stage_exit', { ...this.totals(), transition, nextStage, closeReason })
  }

  /** False when the device asks for reduced motion: nothing plays by itself then. */
  setAutoplay(on: boolean) {
    this.settle()
    this.playing = on
  }

  setPaused(paused: boolean) {
    if (this.ended || paused === this.userPaused) return
    this.input()
    this.userPaused = paused
    this.quietSince = this.last
    this.send(paused ? 'smart_demo_pause' : 'smart_demo_resume')
  }

  /** The visitor did something. Counts towards active time. */
  input() {
    this.settle()
    this.lastInput = this.env.now()
    this.run.interactions += 1
    this.here.interactions += 1
  }

  /** Scrolling and pointer movement keep a visitor active without counting as an interaction. */
  presence() {
    this.settle()
    this.lastInput = this.env.now()
  }

  interaction(name: string) {
    if (this.ended) return
    this.input()
    this.send('smart_demo_interaction', { interaction: name })
  }

  next() {
    if (this.ended) return
    this.input()
    this.send('smart_demo_next')
  }

  progressClick(target: StageId) {
    if (this.ended || !this.stage) return
    this.input()
    this.send('smart_demo_progress_click', { nextStage: target })
    if (STAGES.indexOf(target) < STAGES.indexOf(this.stage)) this.send('smart_demo_previous', { nextStage: target })
  }

  /** The demo shows another stage now. Reporting the stage that is already open changes nothing. */
  moveTo(stage: StageId, transition: Transition) {
    if (this.ended || stage === this.stage) return
    this.settle()
    const back = this.stage !== null && STAGES.indexOf(stage) < STAGES.indexOf(this.stage)
    const how = transition === 'progress_bar' && back ? 'previous' : transition
    this.leave(how, stage)
    this.enter(stage, how)
    if (stage === 'benefits_summary') {
      this.substep('benefits_checklist')
      if (!this.completed && SCENES.every((item) => this.seen.has(item))) {
        this.completed = true
        this.send('smart_demo_complete')
      }
    }
  }

  /** Something inside the stage appeared. Held back while the tab is hidden, because nobody saw it yet. */
  substep(name: string) {
    if (this.ended || !this.stage || !SUBSTEPS[this.stage].includes(name) || this.substeps.has(name)) return
    this.settle()
    this.substeps.add(name)
    if (this.shown) this.send('smart_demo_substep_view', { substep: name })
    else this.waiting.push(name)
  }

  priceClick() {
    if (this.ended) return
    this.input()
    this.send('smart_pricing_click')
  }

  /** The price is rendered and on screen. */
  priceVisible() {
    if (this.ended || this.stage !== 'benefits_summary') return
    this.moveTo('pricing_revealed', 'price_button')
    this.substep('pricing_visible')
    if (!this.priced) this.send('smart_pricing_view')
    this.priced = true
  }

  action(event: 'smart_inclusions_expand' | 'smart_contact_click' | 'smart_checkout_click') {
    if (this.ended) return
    this.input()
    this.send(event, this.totals())
  }

  setVisible(visible: boolean) {
    if (visible === this.shown) return
    this.settle()
    this.shown = visible
    if (this.ended) return
    if (!visible) {
      this.checkpoint()
      return
    }
    // Coming back is a sign of attention, and what appeared meanwhile is on screen now.
    this.lastInput = this.env.now()
    this.waiting.splice(0).forEach((name) => this.send('smart_demo_substep_view', { substep: name }))
  }

  /** Called every second or so while the demo is open. */
  tick() {
    if (this.ended) return
    this.settle()
    if (this.run.visible - this.lastCheckpoint >= CHECKPOINT_MS) this.checkpoint()
  }

  private checkpoint() {
    this.lastCheckpoint = this.run.visible
    this.send('smart_demo_checkpoint', this.totals())
  }

  close(reason: CloseReason) {
    if (this.ended) return
    this.settle()
    this.leave(reason === 'replay' ? 'replay' : 'close', undefined, reason)
    this.send('smart_demo_close', { ...this.totals(), closeReason: reason })
    // A page put aside by the browser can come back, so leaving the page does not end the run for good.
    if (reason !== 'page_exit') this.ended = true
  }
}
