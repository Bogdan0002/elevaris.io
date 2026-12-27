import type { Build } from '../build'

export const paints = [
  { name: 'Onyx Black', hex: '#0e1014' },
  { name: 'Glacier White', hex: '#f7f7f7' },
  { name: 'Granite Gray', hex: '#696c73' },
  { name: 'Midnight Blue', hex: '#123669' },
  { name: 'Deep Red', hex: '#a30b16' },
  { name: 'Desert Sand', hex: '#c4aa82' },
]
export const stances = ['Factory', 'Levelled', 'Elevated', 'Off-road']
export const rims = ['Machined Silver', 'Satin Black', 'Bronze Off-Road', 'Black and Polished']
export const tires = ['Highway', 'All-Terrain', 'Mud-Terrain']
export const accessories = ['Side steps', 'Fender flares', 'Black exterior trim', 'Off-road lighting', 'Front protection bar', 'Bed-mounted sports bar']
export const steps = ['Paint', 'Stance', 'Wheels', 'Tires', 'Accessories']
export type Concept = Build & { extras: number[] }
export const original: Concept = { paint: 1, lift: 0, wheel: 0, tire: 0, extras: [] }
export const signature: Concept = { paint: 0, lift: 2, wheel: 2, tire: 1, extras: [0,1,2,3,4,5] }

// Keep the truck geometry and wheel sheet indices shared with the suspension studio.
export const renderBuild = (value: Concept): Build => ({ ...value, lift: [0,1,3,4][value.lift] })
export const describe = ({ paint, lift, wheel, tire, extras }: Concept) => ({
  Exterior: paints[paint].name,
  Stance: stances[lift],
  Wheels: rims[wheel],
  Tires: tires[tire],
  Accessories: extras.map(i => accessories[i]).join(', ') || 'None',
})
export const summary = (value: Concept) => Object.entries(describe(value)).map(([key, text]) => key + ': ' + text).join('\n')

export function restore(raw: string | null): Concept {
  if (!raw) return signature
  try {
    const { paint, lift, wheel, tire, extras } = JSON.parse(raw)
    const valid = (n: number, list: unknown[]) => Number.isInteger(n) && n >= 0 && n < list.length
    if (valid(paint, paints) && valid(lift, stances) && valid(wheel, rims) && valid(tire, tires)
      && Array.isArray(extras) && extras.every(i => valid(i, accessories)) && new Set(extras).size === extras.length) {
      return { paint, lift, wheel, tire, extras }
    }
  } catch { /* Discard stale or invalid local data. */ }
  return signature
}

export const sequence = [
  { at: 0, build: original },
  { at: 360, build: { ...original, paint: signature.paint } },
  { at: 760, build: { ...original, paint: signature.paint, lift: signature.lift } },
  { at: 1340, build: { ...signature, tire: 0, extras: [] } },
  { at: 1700, build: { ...signature, extras: [] } },
  { at: 2060, build: signature },
]
export const duration = 2500
