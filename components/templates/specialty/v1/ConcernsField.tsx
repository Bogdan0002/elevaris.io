'use client'

import { X } from 'lucide-react'
import { concernText, concernsRequest, groupConcerns, openTool, useConcerns } from './concerns-store'
import { radius, useSpecialty } from './shared'
import { useLocale } from './locale'

/** The concerns inside the repair request. It is the same list the symptom explorer fills. */
export function ConcernsField({ label }: { label: string }) {
  const { tx } = useLocale()
  const groups = groupConcerns(useConcerns())
  const { profile } = useSpecialty()
  const tool = profile.hero.primaryHref || '#symptom-explorer'
  const empty = ({
    '#symptom-explorer': ['Show us on the truck', 'Can’t find the spot? Tell us what’s happening in your own words below.'],
    '#shop-studio': ['Show us on the car', 'Can’t find the spot? Tell us what’s happening in your own words below.'],
    '#parts-finder': ['Show us on the truck', 'Tell us what you need in your own words below.'],
    '#detail-studio': ['Pick what it needs', 'Not sure what it needs? Tell us how it looks in your own words below.'],
    '#damage-studio': ['Mark the damage', 'Tell us what happened in your own words below. Photos help a lot.'],
    '#tire-studio': ['Show us the tires', 'Tell us what you need in your own words below.'],
    '#exhaust-check': ['Show us the exhaust', 'Can’t find the spot? Tell us what’s happening in your own words below.'],
    '#drivetrain': ['Show the symptoms', 'Can’t find it? Tell us what the vehicle is doing in your own words below.'],
    '#room-studio': [profile.roomStudio?.tool ? 'Pick on the picture' : 'Pick rooms and extras', 'Or just answer the questions below.'],
  } as Record<string, string[] | undefined>)[tool] || ['Show us on the truck', 'Can’t find the spot? Tell us what’s happening in your own words below.']
  return (
    <div data-concerns-field className={`${radius} border border-white/10 bg-black/30 p-3`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-white/70">{tx(label)}</p>
        <button type="button" onClick={() => openTool(tool)} className="py-1 text-xs font-bold text-[var(--mark)] underline-offset-4 hover:underline">
          {groups.length ? tx('Add or change') : tx(empty[0])}
        </button>
      </div>
      {groups.length ? (
        <dl className="mt-1.5 max-h-72 space-y-2 overflow-y-auto">
          {groups.map((group) => (
            <div key={group.area}>
              <dt className="text-[11px] font-semibold text-white/60">{tx(group.area)}</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {group.items.map((item) => (
                  <span key={item.id} className={`${radius} flex max-w-full items-center bg-[rgba(var(--brand-rgb),0.3)] text-xs font-semibold text-white`}>
                    <span className="min-w-0 break-words py-1.5 pl-2.5">{item.mode ? `${tx(item.label)} (${tx(item.mode)})` : tx(concernText(item))}</span>
                    <button type="button" aria-label={`${tx('Remove')} ${tx(item.label)}`} onClick={() => concernsRequest.remove(item.id)} className="flex h-8 w-8 shrink-0 items-center justify-center text-white/70 hover:text-white"><X className="h-3.5 w-3.5" /></button>
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-1 text-xs leading-relaxed text-white/65">{tx(empty[1])}</p>
      )}
    </div>
  )
}
