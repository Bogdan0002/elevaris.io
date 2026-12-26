'use client'

import { X } from 'lucide-react'
import { concernText, concernsRequest, groupConcerns, openSymptomExplorer, useConcerns } from './concerns-store'
import { radius } from './shared'

/** The concerns inside the repair request. It is the same list the symptom explorer fills. */
export function ConcernsField({ label }: { label: string }) {
  const groups = groupConcerns(useConcerns())
  return (
    <div data-concerns-field className={`${radius} border border-white/10 bg-black/30 p-3`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-white/70">{label}</p>
        <button type="button" onClick={() => openSymptomExplorer()} className="py-1 text-xs font-bold text-[var(--mark)] underline-offset-4 hover:underline">
          {groups.length ? 'Add or change' : 'Show us on the truck'}
        </button>
      </div>
      {groups.length ? (
        <dl className="mt-1.5 max-h-72 space-y-2 overflow-y-auto">
          {groups.map((group) => (
            <div key={group.area}>
              <dt className="text-[11px] font-semibold text-white/60">{group.area}</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {group.items.map((item) => (
                  <span key={item.id} className={`${radius} flex max-w-full items-center bg-[rgba(var(--brand-rgb),0.3)] text-xs font-semibold text-white`}>
                    <span className="min-w-0 break-words py-1.5 pl-2.5">{concernText(item)}</span>
                    <button type="button" aria-label={`Remove ${item.label}`} onClick={() => concernsRequest.remove(item.id)} className="flex h-8 w-8 shrink-0 items-center justify-center text-white/70 hover:text-white"><X className="h-3.5 w-3.5" /></button>
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-1 text-xs leading-relaxed text-white/65">Can’t find the spot? Tell us what’s happening in your own words below.</p>
      )}
    </div>
  )
}
