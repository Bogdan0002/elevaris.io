'use client'

import { useEffect, useState } from 'react'
import { SHOP_REGIONS } from '@/lib/previews/specialty/shop-regions'
import { onPartsExplorer } from './parts-store'
import { onSymptomExplorer } from './concerns-store'
import { PartsExplorer } from './PartsExplorer'
import { SymptomExplorer } from './SymptomExplorer'
import { useLocale } from './locale'
import { setShopVehicle, useShopVehicle } from './shop-vehicle-store'
import { radius, useHeading, useSpecialty } from './shared'

type Mode = 'repair' | 'parts'

const OPEN_EVENT = 'elevaris:shop-studio'

export function openShopStudio(mode: Mode = 'repair') {
  window.dispatchEvent(new CustomEvent<Mode>(OPEN_EVENT, { detail: mode }))
  document.getElementById('shop-studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function ShopStudio() {
  const { profile } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const vehicle = useShopVehicle()
  const [mode, setMode] = useState<Mode>('repair')

  useEffect(() => {
    const onMode = (event: Event) => setMode((event as CustomEvent<Mode>).detail || 'repair')
    window.addEventListener(OPEN_EVENT, onMode)
    const stopSymptoms = onSymptomExplorer(() => setMode('repair'))
    const stopParts = onPartsExplorer(() => setMode('parts'))
    return () => {
      window.removeEventListener(OPEN_EVENT, onMode)
      stopSymptoms()
      stopParts()
    }
  }, [])

  if (!profile.symptomExplorer || !profile.partsExplorer) return null

  return (
    <section id="shop-studio" className="relative scroll-mt-[calc(var(--preview-bar,0px)+2.25rem)] bg-[var(--bg)] pt-10 md:pt-14">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className={`${radius} grid grid-cols-2 overflow-hidden border border-white/15 bg-[var(--surface)]`} role="tablist" aria-label={tx('Fix my car')}>
          {([
            ['repair', 'FIX MY CAR'],
            ['parts', 'FIND A PART'],
          ] as Array<[Mode, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => setMode(id)}
              className={`${heading} relative h-14 text-lg tracking-wide transition md:h-16 md:text-2xl ${mode === id ? 'bg-[var(--brand)] text-[var(--on-brand)]' : 'text-white/70 hover:text-white'}`}
            >
              {tx(label)}
              {mode === id && <span className="absolute inset-x-8 bottom-0 h-[3px] bg-[var(--on-brand)]/40" />}
            </button>
          ))}
        </div>
        <div className="mt-3 flex justify-end">
          <div className={`${radius} flex overflow-hidden border border-white/15`} role="group" aria-label={tx('Vehicle')}>
            {([['car', 'Car'], ['truck', 'Pickup']] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={vehicle === id}
                onClick={() => setShopVehicle(id)}
                className={`h-10 px-4 text-xs font-bold transition ${vehicle === id ? 'bg-[var(--accent)] text-[var(--bg)]' : 'text-white/75 hover:text-white'}`}
              >
                {tx(label)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className={mode === 'repair' ? '' : 'hidden'} aria-hidden={mode !== 'repair'}>
        <SymptomExplorer regions={SHOP_REGIONS} embedded />
      </div>
      <div className={mode === 'parts' ? '' : 'hidden'} aria-hidden={mode !== 'parts'}>
        <PartsExplorer embedded />
      </div>
    </section>
  )
}
