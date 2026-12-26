'use client'

import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { openPartsExplorer, partsRequest, usePartsRequest } from './parts-store'
import { radius } from './shared'

/** The parts list inside the inquiry form. It is the same list the explorer fills. */
export function PartsField({ label, inputClassName }: { label: string; inputClassName: string }) {
  const picks = usePartsRequest()
  const [typed, setTyped] = useState('')
  const add = () => {
    partsRequest.addText(typed)
    setTyped('')
  }

  return (
    <div className={`${radius} border border-white/10 bg-black/30 p-3`}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-white/70">{label}</p>
        <button type="button" onClick={() => openPartsExplorer()} className="text-xs font-bold text-[var(--mark)] underline-offset-4 hover:underline">
          {picks.length ? 'Add more on the truck' : 'Pick on the truck'}
        </button>
      </div>
      {picks.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5" data-parts-list>
          {picks.map((item) => (
            <li key={item.key} className={`${radius} flex items-center bg-[rgba(var(--brand-rgb),0.2)] text-xs font-semibold text-white`}>
              <span className="py-1.5 pl-2.5">{item.label}</span>
              <button type="button" aria-label={`Remove ${item.label}`} onClick={() => partsRequest.remove(item.key)} className="flex h-8 w-8 items-center justify-center text-white/70 hover:text-white"><X className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            add()
          }}
          onBlur={add}
          placeholder={picks.length ? 'Add another part by name' : 'Or type the part you need'}
          aria-label="Type a part"
          className={inputClassName}
        />
        <button type="button" aria-label="Add part" onClick={add} className={`${radius} flex w-11 shrink-0 items-center justify-center border border-white/20 text-white hover:border-white/60`}><Plus className="h-4 w-4" /></button>
      </div>
    </div>
  )
}
