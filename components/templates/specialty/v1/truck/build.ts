export const lifts = ['Stock', 'Levelled', '2-inch lift', '4-inch lift', '6-inch lift']
export const wheels = ['Factory silver', 'Matte black', 'Bronze', 'Machined black']
export const tires = ['Standard', 'All-terrain', 'Mud-terrain']
export const paints = [
  { name: 'Obsidian Black', hex: '#161819' },
  { name: 'Arctic White', hex: '#f4f6f5' },
  { name: 'Carbon Gray', hex: '#696f73' },
  { name: 'Deep Red', hex: '#ad2129' },
  { name: 'Metallic Blue', hex: '#1b5794' },
]

export interface Build { lift: number; wheel: number; tire: number; paint: number }
export const factory: Build = { lift: 0, wheel: 0, tire: 0, paint: 1 }
export const featured: Build = { lift: 3, wheel: 1, tire: 1, paint: 2 }

export function describe(build: Build) {
  return {
    Vehicle: 'Ford F-250',
    Suspension: lifts[build.lift] + (build.lift ? ' concept' : ''),
    Wheels: wheels[build.wheel], Tires: tires[build.tire], Color: paints[build.paint].name,
  }
}

export function quoteValues(build: Build) {
  const { Vehicle, ...choices } = describe(build)
  const [make, model] = Vehicle.split(' ')
  return { make, model, concept: Object.entries(choices).map(([field, value]) => field + ': ' + value).join('\n') }
}

// Drawing units in the side elevation. Level removes the stock rake at the front axle.
// A larger tire raises both axles and the chassis by the change in radius.
export const ground = 754
export const axles = [291, 1326]
export function geometry({ lift, tire }: Build) {
  const radius = [119, 131, 140][tire]
  const rise = [-14, -14, 6, 27, 49][lift]
  const rake = lift === 0 ? 17 : 0
  return {
    radius, hub: ground - radius, shift: 119 - radius - rise,
    angle: -Math.atan(rake / (axles[1] - axles[0])) * 180 / Math.PI,
    travel: [rise - rake, rise],
  }
}
