import { CAPS, STYLES } from './catalog'
import { gateLabel } from './gates'
import { layoutRoute } from './layout'
import { planRoute } from './plan-drawing'
import type { FenceRequest } from './request'
import { feet } from './route'
import type { Rates } from './settings'

/**
 * A first range from one company's own rates. Server only: rates never go to a browser. Money is whole cents all the
 * way, and a rate that is missing means that a person has to look at it, never that something is free.
 *
 * The order of the sum is the one written on `ratesSchema`: panels per net foot, gates, extras, removal; then the
 * minimum; then the percentages one after the other; then the band; then rounding outwards.
 */
export type Estimate =
  | { status: 'ready'; ratesVersion: number; currency: 'USD'; lowCents: number; highCents: number; lines: { label: string; quantity: string; cents: number }[]; assumptions: string[] }
  | { status: 'manual'; reasons: string[] }

/** Rounds half up. BigInt because cents times percent can pass what a number holds exactly. */
function share(cents: number, part: number, whole: number) {
  const [n, d] = [BigInt(cents) * BigInt(part), BigInt(whole)]
  const half = d / BigInt(2)
  return Number(n >= BigInt(0) ? (n + half) / d : -((-n + half) / d))
}
/** Feet count to the hundredth, percent to the ten-thousandth. */
const perFoot = (rate: number, lengthFt: number) => share(rate, Math.round(lengthFt * 100), 100)
const percent = (cents: number, by: number) => share(cents, Math.round((100 + by) * 10_000), 1_000_000)
const signed = (value: number) => `${value > 0 ? '+' : ''}${value}%`

export function estimateRequest(request: FenceRequest, rates: Rates | null): Estimate {
  const reasons: string[] = []
  const missing = (what: string) => { const text = `There is no rate for ${what}.`; if (!reasons.includes(text)) reasons.push(text) }
  const { design, plan, yard, gates } = request
  if (request.mode === 'sample' || plan?.origin === 'sample') reasons.push('The line was drawn on the sample yard, not on a real lot.')
  if (!rates) reasons.push('No rates are set.')
  else if (!rates.approvedBy.trim() || !rates.approvedOn.trim()) reasons.push('The company has not approved its rates yet.')
  if (!design) reasons.push('No fence style is chosen.')
  const grossFt = plan ? plan.totalFt : yard.lengthFt
  if (grossFt === null || !Number.isFinite(grossFt) || grossFt <= 0) reasons.push('The length is not known.')
  if (!rates || !design || !grossFt || reasons.length) return { status: 'manual', reasons }

  const placed = plan ? gates.filter((gate) => gate.position) : []
  const unplaced = gates.filter((gate) => !placed.includes(gate))
  const netFt = grossFt - placed.reduce((sum, gate) => sum + gate.widthFt, 0)
  if (netFt <= 0) return { status: 'manual', reasons: ['The gates take up the whole length.'] }

  const lines: { label: string; quantity: string; cents: number }[] = []
  const assumptions = ['This is a preliminary range. The final price depends on a site visit.']
  const style = STYLES[design.style.id]

  const panel = rates.perFoot.find((item) => item.style === design.style.id && item.height === design.heightFt)?.cents ?? null
  if (!panel) missing(`${design.style.label}, ${design.heightFt} ft`)
  else lines.push({ label: `${design.style.label}, ${design.heightFt} ft`, quantity: placed.length ? `${feet(netFt)} without the gate openings` : feet(netFt), cents: perFoot(panel, netFt) })
  if (rates.includes.trim()) assumptions.push(`The rate per foot includes: ${rates.includes.trim().replace(/\.$/, '')}.`)

  const counted = new Map<string, { gate: (typeof gates)[number]; count: number }>()
  for (const gate of gates) counted.set(gateLabel(gate), { gate, count: (counted.get(gateLabel(gate))?.count ?? 0) + 1 })
  counted.forEach(({ gate, count }, label) => {
    const rate = rates.gates.find((item) => item.kind === gate.kind && item.widthFt === gate.widthFt)?.cents ?? null
    if (rate === null) missing(`a ${label}`)
    else lines.push({ label: label.replace(/^./, (c) => c.toUpperCase()), quantity: String(count), cents: rate * count })
  })
  const openers = gates.filter((gate) => gate.powered).length
  if (openers) {
    if (rates.opener === null) missing('a gate opener')
    else lines.push({ label: 'Gate opener', quantity: String(openers), cents: rates.opener * openers })
  }
  if (unplaced.length) assumptions.push(`${unplaced.length === 1 ? 'One gate has' : `${unplaced.length} gates have`} no position yet. The price includes ${unplaced.length === 1 ? 'it' : 'them'}, but the openings are not taken off the fence length.`)

  const { choice } = design
  if (choice.light === 'solar') {
    const route = planRoute(request)
    const layout = route && layoutRoute(route, 0.1, style.bayFt * 0.3048)
    const posts = layout ? layout.corners.length + layout.runs.reduce((sum, run) => sum + run.posts.length, 0) : Math.ceil(grossFt / style.bayFt) + 1
    if (rates.solarLight === null) missing('solar post lights')
    else lines.push({ label: 'Solar post lights', quantity: String(posts), cents: rates.solarLight * posts })
    assumptions.push(`One light on each of about ${posts} posts, with a post every ${style.bayFt} ft or less.`)
  } else if (choice.cap !== style.caps[0]) assumptions.push(`${CAPS[choice.cap].label} post caps are not priced separately.`)
  // A style with lattice built in carries it in its rate per foot.
  if (choice.topper === 'lattice' && design.style.id !== 'vinyl-lattice') {
    if (rates.latticePerFoot === null) missing('a lattice topper')
    else lines.push({ label: 'Lattice topper', quantity: feet(netFt), cents: perFoot(rates.latticePerFoot, netFt) })
  }
  if (gates.length && (choice.hardware !== 'black' || choice.latch !== 'lever')) assumptions.push('The chosen gate hardware is not priced separately.')

  if (yard.removal === 'yes') {
    if (rates.removalPerFoot === null) missing('taking out the old fence')
    else lines.push({ label: 'Old fence removed', quantity: feet(grossFt), cents: perFoot(rates.removalPerFoot, grossFt) })
    assumptions.push('The old fence is taken to be as long as the new one.')
  } else if (yard.removal !== 'no') assumptions.push(`Taking out an old fence is not included. ${yard.removal === 'unsure' ? 'The homeowner is not sure if there is one to remove.' : 'The homeowner did not say if there is one.'}`)

  if (rates.minimum === null) missing('the smallest job')
  if (reasons.length) return { status: 'manual', reasons }

  let total = lines.reduce((sum, line) => sum + line.cents, 0)
  if (total < rates.minimum!) { lines.push({ label: 'Up to the smallest job price', quantity: '1', cents: rates.minimum! - total }); total = rates.minimum! }
  for (const { label, percent: by } of rates.adjustments) {
    const next = percent(total, by)
    lines.push({ label, quantity: signed(by), cents: next - total })
    total = next
  }
  const step = rates.roundToCents
  const lowCents = Math.floor(percent(total, -rates.bandPercent.below) / step) * step
  const highCents = Math.ceil(percent(total, rates.bandPercent.above) / step) * step
  if (lowCents <= 0 || highCents <= 0) return { status: 'manual', reasons: ['The rates add up to nothing. Somebody has to look at them.'] }

  assumptions.push(plan?.origin === 'suggested' ? 'The length comes from an approximate lot outline and is measured flat, without slopes.' : plan ? 'The length was drawn by the homeowner and is measured flat, without slopes.' : 'The length was typed in by the homeowner.')
  assumptions.push('Permits, hard ground and clearing are not included unless the company adds them.')
  return { status: 'ready', ratesVersion: rates.version, currency: rates.currency, lowCents, highCents, lines, assumptions }
}
