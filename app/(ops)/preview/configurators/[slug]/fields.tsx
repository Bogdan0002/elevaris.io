'use client'

import type { ReactNode } from 'react'
import { field, quiet } from '../../ai-chat/ui'

const label = 'grid content-start gap-1.5 text-sm'
const help = 'text-xs text-[#B4B1BB]'

export function Text({ name, value, onChange, hint, long, max = 200, type = 'text', placeholder }: { name: string; value: string | null | undefined; onChange: (value: string) => void; hint?: string; long?: boolean; max?: number; type?: string; placeholder?: string }) {
  const shared = { value: value ?? '', maxLength: max, placeholder, className: field, onChange: (event: { target: { value: string } }) => onChange(event.target.value) }
  return <label className={label}>{name}{long ? <textarea rows={3} {...shared} /> : <input type={type} {...shared} />}{hint ? <span className={help}>{hint}</span> : null}</label>
}

export function Num({ name, value, onChange, hint, min = 0, max }: { name: string; value: number; onChange: (value: number) => void; hint?: string; min?: number; max?: number }) {
  return <label className={label}>{name}<input type="number" inputMode="numeric" className={field} value={Number.isFinite(value) ? value : ''} min={min} max={max} onChange={(event) => onChange(event.target.value === '' ? NaN : Number(event.target.value))} />{hint ? <span className={help}>{hint}</span> : null}</label>
}

/** Dollars on the screen, whole cents in the settings. Empty stays empty and never becomes zero. */
export function Money({ name, value, onChange, hint, tight }: { name: string; value: number | null; onChange: (value: number | null) => void; hint?: string; tight?: boolean }) {
  const input = <input type="number" inputMode="decimal" min={0} step="0.01" aria-label={tight ? name : undefined} placeholder="No rate" className={field} value={value === null ? '' : value / 100} onChange={(event) => onChange(event.target.value === '' ? null : Math.max(0, Math.round(Number(event.target.value) * 100)))} />
  return tight ? input : <label className={label}>{name}{input}{hint ? <span className={help}>{hint}</span> : null}</label>
}

export function Pick<T extends string>({ name, value, options, onChange, hint, disabled }: { name: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void; hint?: string; disabled?: boolean }) {
  return <label className={label}>{name}<select disabled={disabled} className={`${field} min-h-[40px] disabled:opacity-50`} value={value} onChange={(event) => onChange(event.target.value as T)}>{options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>{hint ? <span className={help}>{hint}</span> : null}</label>
}

export function Switch({ name, on, onChange, hint, disabled }: { name: string; on: boolean; onChange: (on: boolean) => void; hint?: string; disabled?: boolean }) {
  return <label className="flex min-h-[40px] items-start gap-3 py-1.5 text-sm"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#FF6A55]" checked={on} disabled={disabled} onChange={(event) => onChange(event.target.checked)} /><span>{name}{hint ? <span className={`block ${help}`}>{hint}</span> : null}</span></label>
}

/** Small on and off buttons for a set of choices. */
export function Chips<T extends string | number>({ name, options, chosen, onChange }: { name: string; options: readonly (readonly [T, string])[]; chosen: readonly T[]; onChange: (chosen: T[]) => void }) {
  return (
    <div role="group" aria-label={name} className="flex flex-wrap gap-1.5">
      {options.map(([id, text]) => {
        const on = chosen.includes(id)
        return <button key={id} type="button" aria-pressed={on} className={`min-h-[36px] rounded-lg border px-2.5 text-xs ${on ? 'border-[#FF6A55] bg-[#FF6A55]/15 text-white' : 'border-white/15 text-[#B4B1BB]'}`} onClick={() => onChange(options.map(([option]) => option).filter((option) => (option === id ? !on : chosen.includes(option))))}>{text}</button>
      })}
    </div>
  )
}

/** A list of small entries that can be added, moved and taken out. */
export function List<T>({ title, items, onChange, blank, most, children, hint }: { title: string; items: T[]; onChange: (items: T[]) => void; blank: () => T; most: number; hint?: string; children: (item: T, change: (patch: Partial<T>) => void) => ReactNode }) {
  const swap = (i: number) => onChange(items.map((item, k) => (k === i - 1 ? items[i] : k === i ? items[i - 1] : item)))
  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="mb-2 text-sm font-semibold">{title}{hint ? <span className={`block font-normal ${help}`}>{hint}</span> : null}</legend>
      {items.map((item, i) => (
        <div key={i} className="grid gap-3 rounded-lg border border-white/10 p-3">
          {children(item, (patch) => onChange(items.map((old, k) => (k === i ? { ...old, ...patch } : old))))}
          <div className="flex gap-2">{i ? <button type="button" className={quiet} onClick={() => swap(i)}>Move up</button> : null}<button type="button" className={quiet} onClick={() => onChange(items.filter((_, k) => k !== i))}>Remove</button></div>
        </div>
      ))}
      {items.length < most ? <button type="button" className={`${quiet} justify-self-start`} onClick={() => onChange([...items, blank()])}>Add</button> : null}
    </fieldset>
  )
}
