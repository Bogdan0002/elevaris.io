'use client'

import { useState } from 'react'
import { ArrowUpRight, LocateFixed, Loader2 } from 'lucide-react'
import { radius } from './shared'

const COORDS = /^(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/

/** Free-text location plus an opt-in GPS button. The browser asks for permission; nothing is read until the user taps. */
export function GeoField({ value, onChange, placeholder, inputClassName, id }: { value: string; onChange: (value: string) => void; placeholder?: string; inputClassName: string; id?: string }) {
  const [status, setStatus] = useState<'idle' | 'locating' | 'shared' | 'denied'>('idle')
  const coords = COORDS.exec(value)

  const share = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return setStatus('denied')
    setStatus('locating')
    navigator.geolocation.getCurrentPosition(
      ({ coords: position }) => {
        onChange(`${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)} (GPS, ±${Math.round(position.accuracy)} m)`)
        setStatus('shared')
      },
      () => setStatus('denied'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    )
  }

  return (
    <div>
      <div className="flex gap-2">
        <input id={id} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label="Your location" className={`${inputClassName} min-w-0 flex-1`} />
        <button
          type="button"
          onClick={share}
          disabled={status === 'locating'}
          className={`${radius} inline-flex shrink-0 items-center gap-1.5 border border-[var(--brand)] bg-[rgba(var(--brand-rgb),0.12)] px-3 text-xs font-bold text-white transition hover:bg-[rgba(var(--brand-rgb),0.25)] disabled:opacity-60`}
        >
          {status === 'locating' ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4 text-[var(--brand)]" />}
          <span className="hidden sm:inline">{status === 'locating' ? 'Locating…' : 'Share location'}</span>
          <span className="sm:hidden">GPS</span>
        </button>
      </div>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[11px] text-white/45">
        {status === 'denied'
          ? 'Location not available. Type the highway, exit, mile marker or nearest cross street.'
          : status === 'shared'
            ? 'Location added. Add a landmark if you can.'
            : 'Only shared if you tap the button and allow it.'}
        {coords && (
          <a href={`https://www.google.com/maps?q=${coords[1]},${coords[2]}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[var(--brand)]">
            Check on map <ArrowUpRight className="h-3 w-3" />
          </a>
        )}
      </p>
    </div>
  )
}
