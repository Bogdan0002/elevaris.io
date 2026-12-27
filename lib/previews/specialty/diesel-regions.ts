import { PARTS_SCENES, outline } from './parts-map'
import { regionById, type SymptomRegion, type Symptom } from './symptom-map'

const symptoms = (entries: Record<string, string>): Symptom[] =>
  Object.entries(entries).map(([id, label]) => ({ id, label, short: label }))

const hood = (...keys: string[]) => PARTS_SCENES.truck.hood.parts.filter(part => keys.includes(part.key)).map(part => part.d).join(' ')

// Use the same camera, body cutaways and under-hood coordinates as the repair explorer.
// These areas collect observations, not the location of a particular failed part.
export const dieselRegions: SymptomRegion[] = [
  {
    ...regionById('engine')!, option: 'repair',
    hood: { d: hood('engine'), focus: [500, 250, 1.35] },
    tip: 'Does it start differently cold and warm? If you see smoke, tell us the color and when it appears.',
    symptoms: symptoms({ start: 'Hard to start', rough: 'Running rough', power: 'Losing power', noise: 'Unusual engine noise', smoke: 'Excessive exhaust smoke' }),
  },
  {
    id: 'turbo', label: 'Turbo & air system', option: 'repair',
    focus: [314, 336, 1.75], window: [165, 140],
    outside: outline([[155, 290], [421, 290], [420, 398], [156, 389]]),
    xray: outline([[166, 305], [249, 304], [291, 275], [352, 276], [389, 317], [372, 350], [357, 327], [305, 326], [307, 407], [168, 390]]),
    hood: { d: hood('intake-tube', 'air-box'), focus: [195, 234, 1.5] },
    tip: 'Describe the load, speed or hill where it happens. If you have a boost gauge, tell us what changed.',
    symptoms: symptoms({ whistle: 'Whistling noise', boost: 'Loss of boost', slow: 'Sluggish acceleration', load: 'Power loss under load' }),
  },
  {
    id: 'fuel', label: 'Fuel system', option: 'repair',
    focus: [907, 378, 1.65], window: [176, 120],
    outside: outline([[738, 308], [990, 269], [1046, 303], [984, 425], [738, 465]]),
    xray: outline([[738, 356], [984, 312], [1024, 366], [962, 418], [765, 458]]),
    tip: 'Include any recent filter or pump work. If you’re asking about a new pump, tell us which engine is in the truck.',
    symptoms: symptoms({ start: 'Difficult starting', hesitation: 'Engine hesitation', idle: 'Rough idle', other: 'Fuel system concerns', pump: 'Fuel pump installation inquiry' }),
  },
  {
    ...regionById('electrical')!, label: 'Electrical', option: 'repair',
    symptoms: symptoms({ fault: 'Intermittent electrical faults', battery: 'Battery problems', warning: 'Warning lights', start: 'Starting issues' }),
  },
  {
    ...regionById('suspension')!, label: 'Suspension', option: 'repair',
    outside: regionById('suspension')!.outside + ' ' + regionById('front-brakes')!.outside + ' ' + regionById('rear-brakes')!.outside,
    symptoms: symptoms({ height: 'Uneven ride height', vibration: 'Steering vibration', noise: 'Unusual noises', lift: 'Lift kit concerns' }),
  },
  regionById('dashboard')!,
]
