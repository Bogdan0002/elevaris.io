import { PARTS_SCENES } from './parts-map'
import { SYMPTOM_REGIONS, type RegionId, type SymptomRegion } from './symptom-map'

const BRAKE_STOP = 'If the brakes feel weak, the pedal sinks or it won’t slow down like normal, don’t drive it. Park somewhere safe and call for help.'
const HOT_STOP = 'If it’s running hot, pull over somewhere safe and turn the engine off. Stay clear of the steam and leave the radiator cap closed. Call for help before you drive it again.'
const SMOKE_STOP = 'If you see heavy smoke or smell something burning, stop somewhere safe, turn it off and move away from the vehicle. If there’s a fire, call 911.'

const byId = (id: SymptomRegion['id']) => SYMPTOM_REGIONS.find((item) => item.id === id)!

/** Repair regions for a shop that also sells parts. Geometry stays on the existing vehicle art. */
export const SHOP_REGIONS: SymptomRegion[] = [
  {
    ...byId('engine'),
    label: 'Engine',
    symptoms: [
      { id: 'wont-start', label: 'My car won’t start', short: 'Won’t start' },
      { id: 'power', label: 'It loses power', short: 'Losing power' },
      { id: 'noise', label: 'I hear a strange noise', short: 'Strange noise' },
      { id: 'shake', label: 'The engine is shaking', short: 'Engine shaking' },
      { id: 'smoke', label: 'Smoke is coming out', short: 'Smoke coming out', stop: SMOKE_STOP },
    ],
  },
  {
    ...byId('front-brakes'),
    label: 'Brakes',
    symptoms: [
      { id: 'noise', label: 'The brakes are making noise', short: 'Making noise' },
      { id: 'shake', label: 'The car vibrates when braking', short: 'Vibrates when braking' },
      { id: 'pedal', label: 'The pedal feels different', short: 'Pedal feels different', stop: BRAKE_STOP },
    ],
  },
  {
    ...byId('suspension'),
    label: 'Steering & suspension',
    symptoms: [
      { id: 'shake', label: 'The steering wheel vibrates', short: 'Steering wheel shakes' },
      { id: 'pull', label: 'The car pulls to one side', short: 'Pulls to one side' },
      { id: 'bump', label: 'It makes a noise over a bump', short: 'Noise over a bump' },
    ],
  },
  {
    ...byId('electrical'),
    label: 'Electrical system',
    symptoms: [
      { id: 'dies', label: 'The battery keeps dying', short: 'Battery keeps dying' },
      { id: 'lights', label: 'The lights are failing', short: 'Lights not working' },
      { id: 'nothing', label: 'The car won’t turn on', short: 'Car won’t turn on' },
    ],
  },
  {
    ...byId('cooling'),
    label: 'Heating & cooling',
    option: 'cooling',
    symptoms: [
      { id: 'heater', label: 'The heater isn’t working', short: 'Heater not working' },
      { id: 'hot', label: 'The engine is overheating', short: 'Engine overheating', stop: HOT_STOP },
      { id: 'leak', label: 'There is a coolant leak', short: 'Coolant leak' },
    ],
  },
  { ...byId('dashboard'), label: 'Dashboard' },
]

const ellipse = (cx: number, cy: number, rx: number, ry = rx) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`

/** Passenger-car tap areas drawn over the Cotton Salvage side view. */
export const CAR_SCENE = PARTS_SCENES.car.driver
export const CAR_REGION_SPOTS: Partial<Record<RegionId, { d: string; x: number; y: number; focus: [number, number, number] }>> = {
  engine: { d: PARTS_SCENES.car.driver.parts.find((item) => item.key === 'hood')!.d, x: 180, y: 262, focus: [180, 250, 1.7] },
  cooling: { d: ellipse(108, 318, 52, 36), x: 108, y: 318, focus: [120, 310, 1.8] },
  electrical: { d: ellipse(148, 286, 42, 28), x: 148, y: 286, focus: [150, 290, 1.85] },
  'front-brakes': { d: ellipse(215, 371, 66), x: 215, y: 371, focus: [215, 360, 1.75] },
  suspension: { d: ellipse(268, 318, 48, 34), x: 268, y: 318, focus: [260, 320, 1.7] },
  dashboard: { d: 'M338 228C352 198 378 176 412 168C448 160 492 162 528 176C548 184 556 198 548 214C538 232 508 242 468 244C424 246 372 242 338 228Z', x: 448, y: 206, focus: [448, 206, 1.8] },
}
