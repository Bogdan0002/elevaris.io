'use client'

import { useSyncExternalStore } from 'react'
import type { LightMode, SymptomTarget, SymptomView } from '@/lib/previews/specialty/symptom-map'
import { openPartsExplorer } from './parts-store'
import type { PartsExploreTarget, StudioTarget, ToolHref } from '@/lib/previews/specialty/types'

export interface Concern {
  id: string
  /** Heading it is grouped under, e.g. "Engine". */
  area: string
  /** Short wording for the request, e.g. "Running rough". */
  label: string
  /** Quote option that fits this concern. */
  option: string
  /** Where to go back to when it is edited. */
  target?: SymptomTarget
  mode?: LightMode
}

// One list shared by the explorer and the repair request, so a change in either place updates both.
const EMPTY: Concern[] = []
let concerns: Concern[] = EMPTY
const listeners = new Set<() => void>()

function commit(next: Concern[]) {
  concerns = next
  listeners.forEach((listener) => listener())
}

export const concernsRequest = {
  /** Adds a concern, or updates it when it is already listed (for example steady to flashing). */
  put(concern: Concern) {
    commit(concerns.some((item) => item.id === concern.id) ? concerns.map((item) => (item.id === concern.id ? concern : item)) : [...concerns, concern])
  },
  /** Something the customer described because it is not on the picture. */
  putText(text: string) {
    const label = text.trim().slice(0, 240)
    if (label) concernsRequest.put({ id: `typed:${label.toLowerCase()}`, area: 'In your words', label, option: 'unsure' })
  },
  remove(id: string) {
    commit(concerns.filter((item) => item.id !== id))
  },
  clear() {
    if (concerns.length) commit(EMPTY)
  },
  list: () => concerns,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
}

export function useConcerns(): Concern[] {
  return useSyncExternalStore(
    concernsRequest.subscribe,
    () => concerns,
    () => EMPTY,
  )
}

export interface ConcernGroup {
  area: string
  items: Concern[]
}

export function groupConcerns(list: Concern[]): ConcernGroup[] {
  const groups: ConcernGroup[] = []
  list.forEach((item) => {
    const group = groups.find((entry) => entry.area === item.area)
    if (group) group.items.push(item)
    else groups.push({ area: item.area, items: [item] })
  })
  return groups
}

export const concernText = (item: Concern) => (item.mode ? `${item.label} (${item.mode})` : item.label)

/** The one form option that fits everything picked, or the "several" option. */
export function optionFor(list: Concern[], several: string, fallback: string): string {
  if (!list.length) return fallback
  return list.every((item) => item.option === list[0].option) ? list[0].option : several
}

const OPEN_EVENT = 'elevaris:symptom-explorer'

/** Scrolls to the explorer and turns it to the right place first. */
export function openSymptomExplorer(target: SymptomTarget = {}) {
  window.dispatchEvent(new CustomEvent<SymptomTarget>(OPEN_EVENT, { detail: target }))
  const stage = document.getElementById('shop-studio') || document.getElementById('symptom-stage')
  stage?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function onSymptomExplorer(handler: (target: SymptomTarget) => void) {
  const listener = (event: Event) => handler((event as CustomEvent<SymptomTarget>).detail)
  window.addEventListener(OPEN_EVENT, listener)
  return () => window.removeEventListener(OPEN_EVENT, listener)
}

const STUDIO_EVENT = 'elevaris:studio'

/** Scrolls to the wash, damage or tire studio and turns it to the right place first. */
export function openStudio(target: StudioTarget = {}) {
  window.dispatchEvent(new CustomEvent<StudioTarget>(STUDIO_EVENT, { detail: target }))
  document.querySelector('#detail-studio [data-studio-stage], #damage-studio [data-studio-stage], #tire-studio [data-studio-stage], #room-studio [data-studio-stage]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function onStudio(handler: (target: StudioTarget) => void) {
  const listener = (event: Event) => handler((event as CustomEvent<StudioTarget>).detail)
  window.addEventListener(STUDIO_EVENT, listener)
  return () => window.removeEventListener(STUDIO_EVENT, listener)
}

const CHECK_EVENT = 'elevaris:check'
const CHECKS = ['#truck-check', '#atv-check', '#field-check', '#engine-check', '#exhaust-check', '#drivetrain', '#stance', '#build', '#inventory', '#damage']

/** Scrolls to the see-through vehicle and picks a symptom or a system on it. */
export function openCheck(target: string) {
  window.dispatchEvent(new CustomEvent<string>(CHECK_EVENT, { detail: target }))
  document.querySelector('[data-check] [data-studio-stage]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function onCheck(handler: (target: string) => void) {
  const listener = (event: Event) => handler((event as CustomEvent<string>).detail)
  window.addEventListener(CHECK_EVENT, listener)
  return () => window.removeEventListener(CHECK_EVENT, listener)
}

/** Opens whichever on-page tool a profile leads with. */
export function openTool(href: ToolHref) {
  if (href === '#shop-studio') {
    window.dispatchEvent(new CustomEvent('elevaris:shop-studio', { detail: 'repair' }))
    document.getElementById('shop-studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  } else if (href === '#symptom-explorer') openSymptomExplorer()
  else if (href === '#parts-finder') openPartsExplorer()
  else if (CHECKS.includes(href)) document.querySelector(href)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  else openStudio()
}

/** Opens the exact place a card points to. Returns false when the card belongs to the form instead. */
export function openTarget(item?: { explore?: PartsExploreTarget; symptoms?: SymptomTarget; studio?: StudioTarget; check?: string }): boolean {
  if (item?.symptoms) openSymptomExplorer(item.symptoms)
  else if (item?.studio) openStudio(item.studio)
  else if (item?.explore) openPartsExplorer(item.explore)
  else if (item?.check) openCheck(item.check)
  else return false
  return true
}
