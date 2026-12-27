'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { explainTirePart, parseTireSize, type TireSizePart } from '@/lib/previews/specialty/tire-size'
import { checkChip, checkLabel, type CheckResult } from './SystemCheck'
import { TireSidewall } from './TireSidewall'
import { radius } from './shared'

/** Which tire it is exactly and what size, so the right one is on the truck before it leaves. */
export interface TireAnswer { side: string; axle: string; dual: string; size: string }
export const NO_TIRE: TireAnswer = { side: '', axle: '', dual: '', size: '' }

const isTire = (id?: string) => Boolean(id?.startsWith('tire-'))
const sizeFor = (machine: string) =>
  /semi|box|big rig/i.test(machine) ? '295/75R22.5' : /trailer/i.test(machine) ? 'ST225/75R15' : /pickup/i.test(machine) ? 'LT275/65R18' : '225/65R17'

/** Only what makes sense for the tapped tire: a car has no inside dual. */
function questionsFor(result: CheckResult): Array<{ key: keyof TireAnswer; label: string; options: string[] }> {
  const id = result.shown?.id || ''
  if (!isTire(id)) return []
  const paired = id === 'tire-drive' || id === 'tire-trailer'
  const duals = paired || (id === 'tire-rear' && /pickup|box|\brv\b/i.test(result.machine))
  return [
    { key: 'side', label: 'Which side?', options: ['Driver side', 'Passenger side'] },
    ...(paired ? [{ key: 'axle' as const, label: 'Which axle?', options: ['Front axle', 'Rear axle'] }] : []),
    ...(duals ? [{ key: 'dual' as const, label: 'Two tires side by side?', options: ['Outside tire', 'Inside tire', 'Both'] }] : []),
  ]
}

const aboutTires = (result: CheckResult) => isTire(result.shown?.id) || (!result.shown && Boolean(result.latest?.tap))

/** The same answers as words for the form. */
export function tireWords(result: CheckResult, answer: TireAnswer): { wheel: string; size: string } {
  if (!aboutTires(result)) return { wheel: '', size: '' }
  const picked = questionsFor(result).map((item) => answer[item.key]).filter(Boolean)
  const size = answer.size.trim()
  return {
    wheel: [result.shown?.label, ...picked].filter(Boolean).map((item, index) => (index ? item!.toLowerCase() : item)).join(', '),
    size: parseTireSize(size)?.text || size,
  }
}

export function TireDetails({ result, value, onChange }: { result: CheckResult; value: TireAnswer; onChange: (next: TireAnswer) => void }) {
  const [part, setPart] = useState<TireSizePart>('width')
  if (!aboutTires(result)) return null
  const example = sizeFor(result.machine)
  const typed = parseTireSize(value.size)
  const shown = typed || parseTireSize(example)!
  const info = explainTirePart(part, shown)
  return (
    <div data-tire-details className="grid gap-5">
      {questionsFor(result).map((item) => (
        <div key={item.key} role="group" aria-label={item.label}>
          <p className={checkLabel}>{item.label}</p>
          <div className="flex flex-wrap gap-2">
            {item.options.map((option) => (
              <button key={option} type="button" data-tire-pick={option} aria-pressed={value[item.key] === option} onClick={() => onChange({ ...value, [item.key]: value[item.key] === option ? '' : option })} className={checkChip(value[item.key] === option)}>{option}</button>
            ))}
          </div>
        </div>
      ))}
      <div>
        <label className={`${checkLabel} block`} htmlFor="check-tire-size">Tire size, if you can read it</label>
        <input id="check-tire-size" data-tire-size value={value.size} onChange={(event) => onChange({ ...value, size: event.target.value })} placeholder={example} autoCapitalize="characters" autoComplete="off" className={`${radius} h-12 w-full border border-white/20 bg-black/40 px-4 text-base font-semibold text-white outline-none transition placeholder:font-normal placeholder:text-white/45 focus:border-[var(--brand)] sm:text-sm`} />
        <details className="group mt-2">
          <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-[13px] font-semibold text-white/75 hover:text-white [&::-webkit-details-marker]:hidden">
            Where do I find it? <ChevronDown className="h-4 w-4 text-[var(--mark)] transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-2 grid grid-cols-[9.5rem_1fr] items-center gap-4">
            <TireSidewall size={shown} active={part} onSelect={setPart} className="w-full" />
            <div className="text-[13px] leading-relaxed text-white/75" aria-live="polite">
              <p>It’s molded into the side of the tire. Tap a number.</p>
              <p className="mt-2"><span className="font-semibold text-white">{info.label}:</span> {info.value}</p>
            </div>
          </div>
        </details>
      </div>
    </div>
  )
}
