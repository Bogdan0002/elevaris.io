'use client'

import type { FenceBusiness } from '@/lib/fence/business'
import { GATES, HEIGHTS, styleName, STYLES, type HeightFt } from '@/lib/fence/catalog'
import { offeredStyle } from '@/lib/fence/design'
import type { Rates } from '@/lib/fence/settings'
import { quiet, soft } from '../../ai-chat/ui'
import { List, Money, Num, Text } from './fields'

const blank: Omit<Rates, 'version'> = { currency: 'USD', includes: '', perFoot: [], gates: [], opener: null, solarLight: null, latticePerFoot: null, removalPerFoot: null, minimum: null, adjustments: [], bandPercent: { below: 10, above: 20 }, roundToCents: 10_000, approvedBy: '', approvedOn: '' }

export function Prices({ site, rates, savedVersion, onChange }: { site: FenceBusiness; rates: Rates | null; savedVersion: number; onChange: (rates: Rates | null) => void }) {
  if (!rates) return <div className="mt-4"><button type="button" className={quiet} onClick={() => onChange({ ...blank, version: savedVersion + 1 })}>Enter rates</button></div>
  // A yes from the company counts for the numbers it saw. Any new number needs a new yes, and gets its own version.
  const set = (patch: Partial<Rates>) => onChange({ ...rates, approvedBy: '', approvedOn: '', ...patch, version: savedVersion + 1 })
  const foot = (style: string, height: number) => rates.perFoot.find((rate) => rate.style === style && rate.height === height)?.cents ?? null
  const gate = (kind: string, width: number) => rates.gates.find((rate) => rate.kind === kind && rate.widthFt === width)?.cents ?? null
  return (
    <div className="mt-5 grid gap-6 border-t border-white/10 pt-4">
      <p className={soft}>Leave a field empty if there is no rate. A project that needs it then gets no range and goes to a person.</p>
      <div className="grid min-w-0 gap-2"><h3 className="text-sm font-semibold">Per foot of fence, in dollars</h3>
        <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead><tr className="text-left text-[#B4B1BB]"><th className="py-2 pr-3 font-normal">Style</th>{HEIGHTS.map((height) => <th key={height} className="px-1 font-normal">{height} ft</th>)}</tr></thead>
          <tbody>{site.styles.map((id) => <tr key={id} className="border-t border-white/5"><th className="py-2 pr-3 text-left font-normal">{styleName(STYLES[id])}</th>{HEIGHTS.map((height: HeightFt) => <td key={height} className="p-1">{offeredStyle(site, id).heights.includes(height) ? <Money tight name={`${styleName(STYLES[id])}, ${height} ft`} value={foot(id, height)} onChange={(cents) => set({ perFoot: [...rates.perFoot.filter((rate) => rate.style !== id || rate.height !== height), ...(cents === null ? [] : [{ style: id, height, cents }])] })} /> : null}</td>)}</tr>)}</tbody></table></div>
      </div>
      {site.gates.length ? <div className="grid gap-3"><h3 className="text-sm font-semibold">Per gate, in dollars</h3>{site.gates.map((kind) => <fieldset key={kind} className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-5"><legend className="mb-1 text-sm text-[#B4B1BB]">{GATES[kind].label}</legend>{GATES[kind].widths.map((widthFt) => <Money key={widthFt} name={`${widthFt} ft`} value={gate(kind, widthFt)} onChange={(cents) => set({ gates: [...rates.gates.filter((rate) => rate.kind !== kind || rate.widthFt !== widthFt), ...(cents === null ? [] : [{ kind, widthFt, cents }])] })} />)}</fieldset>)}</div> : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{([['opener', 'Gate opener'], ['solarLight', 'Post light, each'], ['latticePerFoot', 'Lattice, per foot'], ['removalPerFoot', 'Old fence out, per foot'], ['minimum', 'Smallest job']] as const).map(([key, label]) => <Money key={key} name={label} value={rates[key]} onChange={(cents) => set({ [key]: cents })} />)}</div>
      <List title="Adjustments" hint="In percent, one after the other. For example a surcharge near the coast." items={rates.adjustments} most={10} blank={() => ({ label: '', percent: 0 })} onChange={(adjustments) => set({ adjustments })}>{(item, change) => <div className="grid gap-3 sm:grid-cols-2"><Text name="Name" value={item.label} max={80} onChange={(label) => change({ label })} /><Num name="Percent" min={-50} max={100} value={item.percent} onChange={(percent) => change({ percent })} /></div>}</List>
      <div className="grid gap-3 sm:grid-cols-3">
        <Num name="Range goes down by, percent" max={50} value={rates.bandPercent.below} onChange={(below) => set({ bandPercent: { ...rates.bandPercent, below } })} />
        <Num name="Range goes up by, percent" max={100} value={rates.bandPercent.above} onChange={(above) => set({ bandPercent: { ...rates.bandPercent, above } })} />
        <Num name="Round to, dollars" min={1} max={1000} value={rates.roundToCents / 100} onChange={(dollars) => set({ roundToCents: Math.round(dollars * 100) })} />
      </div>
      <Text long name="What the rate per foot includes" value={rates.includes} max={400} onChange={(includes) => set({ includes })} />
      <div className="grid gap-3 rounded-lg border border-white/10 p-3 sm:grid-cols-2"><p className={`${soft} sm:col-span-2`}>Rates, version {rates.version}. The company has to say yes to these numbers. Changing one clears the approval.</p>
        <Text name="Approved by" value={rates.approvedBy} max={120} onChange={(approvedBy) => onChange({ ...rates, approvedBy })} /><Text type="date" name="Approved on" value={rates.approvedOn} max={20} onChange={(approvedOn) => onChange({ ...rates, approvedOn })} /></div>
      <div><button type="button" className={quiet} onClick={() => onChange(null)}>Take out all rates</button></div>
    </div>
  )
}
