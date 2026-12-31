'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Loader2, Search, X } from 'lucide-react'
import type { Track } from '@/lib/fence/events'
import type { GeoPoint } from '@/lib/fence/geo'
import { GoogleSearch } from './GoogleGround'
import { addressLine, type AddressMatch, type Credit } from './useProperty'
import s from './fence.module.css'
import t from './studio.module.css'

type Found = { ok: true; matches: AddressMatch[]; source: Credit; also?: Credit[] } | { ok: false; code: 'short' | 'off' | 'limited' | 'unavailable' }
type State = { is: 'idle' } | { is: 'busy' } | { is: 'list'; matches: AddressMatch[]; sources: Credit[] } | { is: 'trouble'; code: 'limited' | 'unavailable' }

const LEAST = 4
const EXAMPLE = '100 Sample Fern Way'
const place = (match: AddressMatch) => [match.city, `FL ${match.zip}`.trim()].filter(Boolean).join(', ')

/**
 * Finds a house by its address. What is typed goes to our server and from there to the county, only after a few letters,
 * and isn't kept anywhere. An answer that belongs to older text is thrown away. The list opens right under the field,
 * which sits at the top of the screen, so a phone's keyboard never covers it.
 */
export function AddressField({ slug, autoFocus, examples, mapKey, onPick, onPlain, track }: { slug: string; autoFocus?: boolean; examples: boolean; mapKey?: string | null; onPick: (match: AddressMatch) => void; onPlain: (at: GeoPoint) => void; track: Track }) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [state, setState] = useState<State>({ is: 'idle' })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [google, setGoogle] = useState(false)
  /** Set by the button, so a single match opens without another tap. */
  const eager = useRef(false)
  const asked = text.trim().replace(/\s+/g, ' ')

  useEffect(() => { if (autoFocus) input.current?.focus({ preventScroll: true }) }, [autoFocus])
  useEffect(() => {
    setActive(-1)
    if (asked.length < LEAST) return setState({ is: 'idle' })
    const control = new AbortController()
    const timer = window.setTimeout(async () => {
      setState((now) => (now.is === 'list' ? now : { is: 'busy' }))
      const late = window.setTimeout(() => control.abort('late'), 12_000)
      try {
        const response = await fetch('/api/fence/address', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, query: asked }), signal: control.signal, cache: 'no-store' })
        const found = await response.json() as Found
        if (control.signal.aborted) return
        if (!found.ok) return setState(found.code === 'short' ? { is: 'idle' } : { is: 'trouble', code: found.code === 'limited' ? 'limited' : 'unavailable' })
        setState({ is: 'list', matches: found.matches, sources: [found.source, ...(found.also ?? [])] })
        if (eager.current && found.matches.length === 1) choose(found.matches[0])
        eager.current = false
      } catch {
        if (control.signal.reason === 'late' || !control.signal.aborted) setState({ is: 'trouble', code: 'unavailable' })
      } finally {
        clearTimeout(late)
      }
    }, 280)
    return () => { clearTimeout(timer); control.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, slug])

  const matches = state.is === 'list' ? state.matches : []
  const showing = open && asked.length >= LEAST && state.is !== 'idle'

  function choose(match: AddressMatch) {
    setOpen(false)
    input.current?.blur()
    onPick(match)
  }
  function go() {
    setOpen(true)
    if (matches[active]) return choose(matches[active])
    if (matches.length === 1) return choose(matches[0])
    eager.current = true
    input.current?.focus()
  }
  function key(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!matches.length) return
      event.preventDefault()
      setOpen(true)
      setActive((active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length)
    } else if (event.key === 'Escape' && open) {
      event.stopPropagation()
      setOpen(false)
    }
  }

  const example = <button type="button" onPointerDown={(event) => event.preventDefault()} className={s.link} onClick={() => { eager.current = true; setOpen(true); setText(EXAMPLE); if (asked === EXAMPLE && matches[0]) choose(matches[0]) }}>Try {EXAMPLE}</button>

  if (google && mapKey) return <GoogleSearch mapKey={mapKey} onPick={onPlain} track={track} />
  return (
    <form
      className={t.address} role="search" onSubmit={(event) => { event.preventDefault(); go() }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false) }}
    >
      <div className={t.addressRow}>
        <label className={s.hiddenText} htmlFor={`${id}-input`}>Your street address</label>
        <input
          ref={input} id={`${id}-input`} className={s.input} value={text} placeholder="Street address" autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="search" inputMode="text" maxLength={120}
          role="combobox" aria-expanded={showing && matches.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined} aria-describedby={`${id}-note`}
          onFocus={() => { setOpen(true); track('address_search_started') }} onChange={(event) => { setText(event.target.value); setOpen(true) }} onKeyDown={key}
        />
        {text && <button type="button" className={t.addressClear} aria-label="Clear the address" onClick={() => { setText(''); input.current?.focus() }}><X size={18} aria-hidden /></button>}
        <button type="submit" className={`${s.button} ${t.addressGo}`} data-small>{state.is === 'busy' ? <Loader2 size={18} className={s.spin} aria-hidden /> : <Search size={18} aria-hidden />}<span>Find my yard</span></button>
      </div>
      {showing && (
        <div className={t.results}>
          {matches.length > 0 && (
            <ul id={`${id}-list`} role="listbox" aria-label="Addresses">
              {matches.map((match, i) => (
                // Pressing must not take the focus from the field, or the list would close before the tap arrives.
                <li key={match.id} id={`${id}-${i}`} role="option" aria-selected={i === active} onPointerDown={(event) => event.preventDefault()} onClick={() => choose(match)}>
                  <strong>{addressLine(match)}</strong><span>{place(match)}</span>
                </li>
              ))}
            </ul>
          )}
          {state.is === 'busy' && <p>Looking for that address</p>}
          {state.is === 'list' && !matches.length && <p>{examples ? <>Nothing found. This demo only knows made-up addresses. {example}</> : 'Nothing found. We only have addresses in Hillsborough County so far. Try the house number and street name, or keep going in the sample yard.'}</p>}
          {mapKey && ((state.is === 'list' && !matches.length) || state.is === 'trouble') && <button type="button" className={`${s.link} ${t.elsewhere}`} onPointerDown={(event) => event.preventDefault()} onClick={() => setGoogle(true)}>Search all US addresses with Google</button>}
          {state.is === 'trouble' && <p>{state.code === 'limited' ? 'That was a lot of searches. Please wait a minute and try again.' : 'The address search isn’t answering right now. You can keep going in the sample yard.'}</p>}
          {state.is === 'list' && matches.length > 0 && <p className={t.credit}>{state.sources.map((source, i) => <span key={source.name}>{i > 0 && ', '}{source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.name}</a> : source.name}{source.license ? ` (${source.license})` : ''}</span>)}</p>}
        </div>
      )}
      {examples ? (
        <p id={`${id}-note`} className={t.addressNote} data-stay>This demo only knows made-up addresses. {example}</p>
      ) : <p id={`${id}-note`} className={t.addressNote}>We look it up in county records and don’t keep it.{mapKey ? ' Google Maps shows the satellite picture and gets that location.' : ''}</p>}
    </form>
  )
}
