export const vehicles = ['Car / SUV', 'Pickup', 'Semi', 'Trailer'] as const
export type Vehicle = typeof vehicles[number]
export const needs = ['Flat tire', 'Puncture', 'Blowout', 'Mount / replace', 'New / used tire', 'Jump-start', 'Battery help', 'Not sure']
export const presets: Record<string, [Vehicle | null, string]> = {
  flat: ['Car / SUV', 'Flat tire'], roadside: [null, 'Blowout'], semi: ['Semi', 'Blowout'],
  heavy: ['Trailer', 'Blowout'], mobile: [null, 'New / used tire'], jump: [null, 'Jump-start'],
}
export function axleNames(vehicle: Vehicle, count: number) {
  if (vehicle === 'Trailer') return Array.from({ length: count }, (_, i) => 'Axle ' + (i + 1))
  if (vehicle === 'Semi') return count === 2 ? ['Steer', 'Drive'] : ['Steer', 'Drive 1', 'Drive 2']
  return ['Front', 'Rear']
}

export function positions(vehicle: Vehicle, count: number, dual: boolean) {
  return axleNames(vehicle, count).map((axle, index) => {
    const pair = dual && (index > 0 || vehicle === 'Trailer') && vehicle !== 'Car / SUV'
    return {
      axle,
      sides: ['Driver', 'Passenger'].map((side, i) =>
        (pair ? (i ? ['Inner', 'Outer'] : ['Outer', 'Inner']) : ['']).map(tire =>
          [side, axle, tire].filter(Boolean).join(' · '))),
    }
  })
}
