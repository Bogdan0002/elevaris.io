'use client'

import { InstrumentCluster } from '@/components/templates/specialty/v1/InstrumentCluster'
import type { SmartWebsiteCopy } from '@/lib/previews/value-offer'

/** The example customer tapping a warning light, on the same dashboard as the page behind the demo. */
export function LightPick({ light, tapped }: { light: NonNullable<SmartWebsiteCopy['light']>; tapped: boolean }) {
  return (
    <>
      <p className="text-xs font-semibold text-slate-500">Which light is on?</p>
      <div className="mt-1.5 h-[132px] overflow-hidden rounded-lg bg-[#0a0f1e] p-1">
        <InstrumentCluster active={tapped ? light.id : null} disabled />
      </div>
      <div className="mt-2 flex h-9 items-center">
        {tapped && (
          <p className="text-sm leading-tight text-slate-900">
            <span className="block font-bold">{light.label}</span>
            <span className="text-xs text-slate-600">{light.detail}</span>
          </p>
        )}
      </div>
    </>
  )
}
