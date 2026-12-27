'use client'

import { predefinedId, type ToolId } from '@/lib/previews/smart-events'
import { trackSmart } from '@/lib/previews/smart-tracker'
import { concernsRequest } from '../../specialty/v1/concerns-store'
import { partsRequest } from '../../specialty/v1/parts-store'

/** Where each interactive tool lives on the page. The closest match wins, so a tool inside another one keeps its own name. */
const TOOLS: Array<[selector: string, tool: ToolId]> = [
  ['#parts-finder', 'parts_finder'],
  ['#symptom-explorer', 'symptom_explorer'],
  ['#detail-studio', 'detail_studio'],
  ['#damage-studio', 'damage_studio'],
  ['#tire-studio', 'tire_studio'],
  ['#room-studio', 'room_studio'],
  ['[aria-label="Paint studio"]', 'paint_studio'],
  ['#studio', 'truck_studio'],
  ['#builder', 'truck_edition'],
  ['section[data-check]', 'system_check'],
  ['#need-picker', 'problem_picker'],
  ['section:has([data-check-send])', 'part_check'],
  ['#dispatch', 'emergency'],
  ['#engine-request', 'engine_request'],
  ['#exhaust-request', 'exhaust_request'],
  ['#tire-size', 'tire_size'],
  ['#tire-finder', 'tire_finder'],
  ['#stance', 'stance'],
  ['#customize', 'customizer'],
  ['#build', 'build_planner'],
  ['#inventory', 'inventory'],
  ['#problems', 'problem_picker'],
  ['#diagnose', 'problem_picker'],
  ['#help', 'problem_picker'],
]
const SELECTOR = TOOLS.map(([selector]) => selector).join(',')
const SENDS = '[data-studio-send], [data-check-send], [data-paint-send], [data-tool-send]'
/** Looking at something differently, as opposed to choosing something. */
const VIEW_KEYS = ['view', 'vehicle', 'mode', 'machine', 'next', 'open', 'whole', 'compareToggle', 'tool']
const PICK_KEYS = ['part', 'tap', 'symptom', 'choice', 'paint', 'color', 'kind', 'panel', 'region', 'light', 'pick', 'problem', 'level', 'set', 'look', 'audio', 'stance', 'wheel', 'tire', 'equipment', 'body', 'system', 'lights']
/** Added by the page itself when a request is sent. */
const NOT_CHOSEN = new Set(['vehicle-kind', 'paint-spec'])
const SEEN_MS = 1000

let started = false

export function startToolTracking() {
  if (started) return
  started = true

  const touched = new Set<ToolId>()
  let last: ToolId | null = null
  let lastTouch = 0

  const toolOf = (node: Element): ToolId | null => {
    const home = node.closest(SELECTOR)
    return (home && TOOLS.find(([selector]) => home.matches(selector))?.[1]) || null
  }
  const touch = (tool: ToolId) => {
    last = tool
    lastTouch = performance.now()
    if (touched.has(tool)) return
    touched.add(tool)
    trackSmart({ event: 'tool_started', tool })
  }
  const selected = () => [...partsRequest.list().map((item) => item.key), ...concernsRequest.list().map((item) => item.id)].filter((id) => !NOT_CHOSEN.has(id))

  // Seen: at least 40% of the tool, or 40% of the screen, for a second.
  const seen = new Set<ToolId>()
  const timers = new Map<Element, number>()
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const tool = toolOf(entry.target)
      const enough = entry.isIntersecting && (entry.intersectionRatio >= 0.4 || entry.intersectionRect.height >= window.innerHeight * 0.4)
      if (!enough) {
        window.clearTimeout(timers.get(entry.target))
        timers.delete(entry.target)
      } else if (tool && !seen.has(tool) && !timers.has(entry.target)) {
        timers.set(entry.target, window.setTimeout(() => {
          timers.delete(entry.target)
          if (seen.has(tool) || document.visibilityState !== 'visible') return
          seen.add(tool)
          observer.unobserve(entry.target)
          trackSmart({ event: 'tool_impression', tool })
        }, SEEN_MS))
      }
    }
  }, { threshold: [0, 0.1, 0.2, 0.4, 0.6, 0.8, 1] })
  document.querySelectorAll(SELECTOR).forEach((node) => observer.observe(node))

  // What is on the request list, whichever button put it there.
  let before = selected()
  const onList = () => {
    const now = selected()
    const tool = last
    const byVisitor = tool && performance.now() - lastTouch < 1500
    if (byVisitor) {
      now.filter((id) => !before.includes(id)).forEach((id) => trackSmart({ event: 'tool_component_selected', tool, item: predefinedId(id), added: true, count: now.length }))
      before.filter((id) => !now.includes(id)).forEach((id) => trackSmart({ event: 'tool_selection_removed', tool, item: predefinedId(id), count: now.length }))
    }
    before = now
  }
  partsRequest.subscribe(onList)
  concernsRequest.subscribe(onList)

  document.addEventListener('click', (event) => {
    const target = event.target as Element | null
    const hit = target?.closest?.('button, [role="button"], [data-tap]')
    const tool = hit && toolOf(hit)
    if (!hit || !tool || hit.closest('[data-elevaris-offer]')) return
    touch(tool)

    if (hit.matches(SENDS)) {
      const count = before.length || hit.closest('section')?.querySelectorAll('[aria-pressed="true"]').length || 0
      if (count) trackSmart({ event: 'tool_configuration_completed', tool, count })
      trackSmart({ event: 'tool_quote_opened', tool, count })
      return
    }

    const data = (hit as HTMLElement).dataset || {}
    const view = VIEW_KEYS.find((key) => data[key] !== undefined)
    const pick = PICK_KEYS.find((key) => data[key] !== undefined)
    const wasOn = hit.getAttribute('aria-pressed') === 'true'
    const list = before.join()
    // After the page has reacted: did this turn something on, turn it off, or only change what is shown?
    window.setTimeout(() => {
      if (view) {
        const item = predefinedId(view === 'tool' ? data.tool : `${view === 'compareToggle' ? 'compare' : view}:${data[view] || 'on'}`)
        trackSmart({ event: 'tool_view_changed', tool, item })
        return
      }
      if (selected().join() !== list) return
      const item = data.chip ? predefinedId(data.chip) : pick ? predefinedId(`${pick === 'tap' ? 'part' : pick}:${data[pick] || 'on'}`) : position(hit)
      if (!item) return
      const removed = wasOn && hit.getAttribute('aria-pressed') === 'false'
      trackSmart({ event: removed && tool !== 'parts_finder' ? 'tool_selection_removed' : 'tool_component_selected', tool, item })
    }, 0)
  }, true)

  // Rubbing the dirt off is not a click.
  let rubbed = false
  document.addEventListener('pointerdown', (event) => {
    const stage = (event.target as Element | null)?.closest?.('[data-clean]')
    const tool = stage && toolOf(stage)
    if (!tool) return
    touch(tool)
    if (!rubbed) trackSmart({ event: 'tool_view_changed', tool, item: 'wash:rub' })
    rubbed = true
  }, true)

  // The website's own quote form, after a tool was used. Only that it was sent, never what is in it.
  document.addEventListener('submit', (event) => {
    const form = event.target as Element
    if (!last || !touched.size || form.closest('[data-elevaris-offer]') || form.closest(SELECTOR)) return
    trackSmart({ event: 'tool_quote_completed', tool: last, count: before.length })
  }, true)
}

/** Choices without an id of their own are named by their place in the row, and by the row when our markup names it. */
function position(node: Element): string | undefined {
  if (!node.hasAttribute('aria-pressed') || !node.parentElement) return undefined
  const row = node.closest('[role="group"][aria-label]')?.getAttribute('aria-label')
  return predefinedId(`${row ? `${row}:` : ''}option-${Array.from(node.parentElement.children).indexOf(node) + 1}`)
}
