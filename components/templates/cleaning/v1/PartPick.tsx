'use client'

import { VehicleStage } from '@/components/templates/specialty/v1/PartsStage'
import { PARTS_SCENES } from '@/lib/previews/specialty/parts-map'
import type { SmartWebsiteCopy } from '@/lib/previews/value-offer'

/** The example customer tapping a part, using the same truck as the page behind the demo. */
export function PartPick({ pick, tapped }: { pick: NonNullable<SmartWebsiteCopy['pick']>; tapped: boolean }) {
  const scene = PARTS_SCENES.truck[pick.view]
  const part = scene.parts.find((item) => item.key === pick.part) || null
  return (
    <>
      <p className="text-xs font-semibold text-slate-500">Tap the part you need</p>
      <div className="mt-1.5 h-[112px] overflow-hidden rounded-lg bg-[#171719] p-1">
        <VehicleStage scene={scene} active={tapped ? part : null} picked={[]} apart={false} />
      </div>
      <div className="mt-2 flex h-10 items-center">
        {tapped && (
          <p className="text-sm leading-tight text-slate-900">
            <span className="block font-bold">{pick.label}</span>
            <span className="text-xs text-slate-600">{pick.vehicle}</span>
          </p>
        )}
      </div>
    </>
  )
}
