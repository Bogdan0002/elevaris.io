'use client'

import { useSyncExternalStore } from 'react'
import type { PartsVehicle } from '@/lib/previews/specialty/parts-map'

let vehicle: PartsVehicle = 'car'
const listeners = new Set<() => void>()

export function setShopVehicle(next: PartsVehicle) {
  if (vehicle === next) return
  vehicle = next
  listeners.forEach((listener) => listener())
}

export function useShopVehicle(): PartsVehicle {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => vehicle,
    () => 'car',
  )
}
