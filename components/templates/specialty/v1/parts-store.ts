'use client'

import { useSyncExternalStore } from 'react'
import type { PartsExploreTarget } from '@/lib/previews/specialty/types'

export interface PartPick {
  key: string
  label: string
}

// One list shared by the explorer and the inquiry form, so removing a part in either place updates both.
const EMPTY: PartPick[] = []
let picks: PartPick[] = EMPTY
const listeners = new Set<() => void>()

function commit(next: PartPick[]) {
  picks = next
  listeners.forEach((listener) => listener())
}

export const partsRequest = {
  add(pick: PartPick) {
    if (!picks.some((item) => item.key === pick.key)) commit([...picks, pick])
  },
  /** A part the customer typed because it is not on the picture. */
  addText(text: string) {
    const label = text.trim().slice(0, 80)
    if (label) partsRequest.add({ key: `typed:${label.toLowerCase()}`, label })
  },
  remove(key: string) {
    commit(picks.filter((item) => item.key !== key))
  },
  clear() {
    if (picks.length) commit(EMPTY)
  },
  list: () => picks,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
}

export function usePartsRequest(): PartPick[] {
  return useSyncExternalStore(
    partsRequest.subscribe,
    () => picks,
    () => EMPTY,
  )
}

const OPEN_EVENT = 'elevaris:parts-explorer'

/** Scrolls to the explorer and, when given, turns the vehicle to a view first. */
export function openPartsExplorer(target: PartsExploreTarget = {}) {
  window.dispatchEvent(new CustomEvent<PartsExploreTarget>(OPEN_EVENT, { detail: target }))
  const stage = document.getElementById('shop-studio') || document.getElementById('parts-finder')
  stage?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function onPartsExplorer(handler: (target: PartsExploreTarget) => void) {
  const listener = (event: Event) => handler((event as CustomEvent<PartsExploreTarget>).detail)
  window.addEventListener(OPEN_EVENT, listener)
  return () => window.removeEventListener(OPEN_EVENT, listener)
}
