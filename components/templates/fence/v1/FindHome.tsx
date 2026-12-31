'use client'

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { GeoPoint } from '@/lib/fence/geo'
import { createSearch, mapboxPlaces, type SearchState } from '@/lib/fence/places'
import s from './fence.module.css'
import p from './planner.module.css'

/** Address search for the live map. Closing it cancels whatever is still on its way. */
export function FindHome({ token, onPlace, onCancel }: { token: string; onPlace: (origin: GeoPoint, title: string) => void; onCancel: () => void }) {
  const [text, setText] = useState('')
  const [state, setState] = useState<SearchState>({ is: 'idle' })
  const [active, setActive] = useState(-1)
  const field = useRef<HTMLInputElement>(null)
  const place = useRef(onPlace)
  place.current = onPlace
  const search = useMemo(() => createSearch({ provider: mapboxPlaces(token), onState: (next) => { setState(next); setActive(-1) }, onPlace: (origin, picked) => place.current(origin, picked.title) }), [token])
  useEffect(() => {
    field.current?.focus({ preventScroll: true })
    return search.stop
  }, [search])

  const found = state.is === 'found' || state.is === 'searching' ? state.found : []
  function pick(i: number) {
    const choice = found[i]
    if (!choice) return
    setText(choice.title)
    search.pick(choice)
  }
  function key(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!found.length) return
      setActive((active + (event.key === 'ArrowDown' ? 1 : active < 0 ? 0 : -1) + found.length) % found.length)
    } else if (event.key === 'Enter') pick(Math.max(0, active))
    else if (event.key === 'Escape' && (text || found.length)) { setText(''); search.type('') }
    else return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div className={p.find}>
      <h2><label htmlFor="fence-home">Find my home</label></h2>
      <input
        ref={field} id="fence-home" type="text" inputMode="text" autoComplete="off" spellCheck={false} placeholder="Street address" value={text}
        role="combobox" aria-expanded={found.length > 0} aria-controls="fence-homes" aria-autocomplete="list" aria-activedescendant={active >= 0 ? `fence-home-${active}` : undefined} aria-describedby="fence-home-note"
        onChange={(event) => { setText(event.target.value); search.type(event.target.value) }} onKeyDown={key}
      />
      <ul id="fence-homes" role="listbox" aria-label="Matching addresses" hidden={!found.length}>
        {found.map((item, i) => (
          <li key={item.id} id={`fence-home-${i}`} role="option" aria-selected={i === active} onPointerDown={(event) => event.preventDefault()} onClick={() => pick(i)}>
            <strong>{item.title}</strong> {item.detail}
          </li>
        ))}
      </ul>
      <div role="status" className={p.findState}>
        {state.is === 'searching' && !found.length && 'Searching'}
        {state.is === 'locating' && 'Opening the map'}
        {state.is === 'nothing' && 'No matching address. Check the spelling, or add the city.'}
        {state.is === 'failed' && 'The address search didn’t answer.'}
      </div>
      {state.is === 'failed' && <button type="button" className={s.buttonLine} onClick={search.retry}>Try again</button>}
      <p id="fence-home-note" className={s.help}>Mapbox, our map provider, receives what you type here. We don’t keep it.</p>
      <button type="button" className={p.skip} onClick={onCancel}>Try a sample yard instead</button>
    </div>
  )
}
