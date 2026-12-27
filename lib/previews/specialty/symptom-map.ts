// Data for the vehicle symptom explorer. Any general mechanic profile can use it by adding the
// 'symptom-explorer' module, a `concerns` form field and quote options with the keys used here.
// It collects what the driver noticed. It never names a cause, a price or says a vehicle is safe to drive.

import { PARTS_SCENES } from './parts-map'

export type SymptomView = 'outside' | 'xray' | 'hood' | 'dash'
export type LightMode = 'steady' | 'flashing'

export type RegionId =
  | 'turbo' | 'fuel'
  | 'engine' | 'front-brakes' | 'rear-brakes' | 'suspension' | 'electrical'
  | 'cooling' | 'transmission' | 'exhaust' | 'dashboard' | 'cabin'

export interface Symptom {
  id: string
  /** How the driver would say it. */
  label: string
  /** How it reads on the request, under its area. */
  short: string
  /** Shown when this is picked: how to stop safely and who to call. */
  stop?: string
}

export interface SymptomRegion {
  id: RegionId
  label: string
  /** Quote option used when everything picked belongs to this area. */
  option: string
  tip: string
  symptoms: Symptom[]
  /** Camera target in picture units, and how close it gets. */
  focus: [x: number, y: number, zoom: number]
  /** Size of the see-through window that opens in the body on the outside view. */
  window: [rx: number, ry: number]
  outside: string
  xray: string
  hood?: { d: string; focus: [x: number, y: number, zoom: number] }
  /** Extra round tap area for small parts. */
  hit?: number
}

export interface WarningLight {
  id: string
  label: string
  short: string
  color: 'red' | 'amber'
  means: string
  share: string
  stop?: string
  /** Lights where steady and flashing mean different things. */
  modes?: Partial<Record<LightMode, string>>
}

export interface SymptomTarget {
  when?: string
  view?: SymptomView
  region?: RegionId
  light?: string
  /** Adds this symptom straight away, for visitors who already said it. */
  symptom?: string
  /** Asked above the vehicle when the visitor still has to find the place. */
  prompt?: string
  /** Regions that pulse for that question. */
  among?: RegionId[]
}

type Point = [number, number]

/** Closed smooth outline through hand-traced points. */
function outline(points: Point[], tension = 0.16): string {
  const at = (index: number) => points[(index + points.length) % points.length]
  const f = (value: number) => Math.round(value * 10) / 10
  let d = `M${points[0][0]} ${points[0][1]}`
  points.forEach((point, index) => {
    const [before, next, after] = [at(index - 1), at(index + 1), at(index + 2)]
    d += `C${f(point[0] + (next[0] - before[0]) * tension)} ${f(point[1] + (next[1] - before[1]) * tension)} ${f(next[0] - (after[0] - point[0]) * tension)} ${f(next[1] - (after[1] - point[1]) * tension)} ${next[0]} ${next[1]}`
  })
  return `${d}Z`
}

const hoodParts = (...keys: string[]) => PARTS_SCENES.truck.hood.parts.filter((item) => keys.includes(item.key)).map((item) => item.d).join(' ')

const FRONT_WHEEL = outline([[512, 458], [525, 428], [551, 403], [583, 391], [616, 390], [648, 403], [674, 432], [688, 473], [690, 518], [680, 557], [661, 586], [628, 603], [596, 603], [564, 586], [538, 557], [519, 518], [510, 486]])
const REAR_WHEEL = outline([[1043, 365], [1060, 342], [1084, 333], [1104, 345], [1116, 374], [1118, 412], [1111, 452], [1096, 480], [1074, 494], [1040, 490], [1013, 471], [1002, 442], [1012, 430], [1024, 424], [1031, 396]])
const WINDSHIELD = outline([[386, 226], [420, 196], [452, 166], [482, 142], [510, 137], [600, 134], [690, 131], [742, 131], [734, 152], [716, 190], [698, 212], [672, 228], [630, 231], [540, 226], [450, 223]], 0.1)

const BRAKE_STOP = 'If the brakes feel weak, the pedal sinks or it won’t slow down like normal, don’t drive it. Park somewhere safe and call for help.'
const HOT_STOP = 'If it’s running hot, pull over somewhere safe and turn the engine off. Stay clear of the steam and leave the radiator cap closed. Call for help before you drive it again.'
const SMOKE_STOP = 'If you see heavy smoke or smell something burning, stop somewhere safe, turn it off and move away from the vehicle. If there’s a fire, call 911.'

const brakeSymptoms = (): Symptom[] => [
  { id: 'squeak', label: 'I hear squeaking', short: 'Squeaking' },
  { id: 'grind', label: 'I hear grinding', short: 'Grinding', stop: BRAKE_STOP },
  { id: 'pedal', label: 'The pedal feels different', short: 'Pedal feels different', stop: BRAKE_STOP },
  { id: 'shake', label: 'The vehicle shakes when braking', short: 'Shakes when braking' },
  { id: 'pull', label: 'It pulls to one side', short: 'Pulls to one side when braking' },
]
const BRAKE_TIP = 'Tell us whether the noise comes from the front or rear and when you first noticed it.'

/** Drawn in this order, so smaller parts sit on top of the ones behind them. */
export const SYMPTOM_REGIONS: SymptomRegion[] = [
  {
    id: 'cabin', label: 'AC & cabin', option: 'cabin',
    tip: 'Tell us whether it happens on hot days, sitting still or all the time, and whether changing the fan speed makes a difference.',
    symptoms: [
      { id: 'warm', label: 'The AC blows warm air', short: 'AC blows warm' },
      { id: 'weak', label: 'Not much air comes out of the vents', short: 'Weak airflow' },
      { id: 'smell', label: 'There’s a smell from the vents', short: 'Smell from the vents', stop: SMOKE_STOP },
      { id: 'fog', label: 'The windows stay foggy', short: 'Windows stay foggy' },
      { id: 'power', label: 'A window or door lock isn’t working', short: 'Window or lock not working' },
    ],
    focus: [845, 250, 1.6], window: [190, 170],
    outside: outline([[728, 238], [744, 192], [772, 150], [800, 135], [905, 135], [932, 147], [952, 196], [960, 224], [988, 236], [992, 330], [876, 340], [738, 366], [722, 330], [722, 262]], 0.08),
    xray: outline([[730, 238], [746, 192], [774, 150], [800, 133], [900, 133], [932, 146], [950, 198], [948, 222], [936, 240], [934, 328], [908, 346], [846, 350], [800, 374], [740, 384], [731, 345], [727, 290]], 0.08),
  },
  {
    id: 'dashboard', label: 'Dashboard', option: 'light',
    tip: '', symptoms: [], focus: [590, 195, 1.8], window: [200, 80],
    outside: WINDSHIELD, xray: WINDSHIELD,
  },
  {
    id: 'engine', label: 'Engine', option: 'engine',
    tip: 'Let us know when it happens: starting the car, accelerating, idling or driving at a steady speed.',
    symptoms: [
      { id: 'wont-start', label: 'My car won’t start', short: 'Won’t start' },
      { id: 'rough', label: 'It’s shaking or running rough', short: 'Running rough' },
      { id: 'power', label: 'It loses power', short: 'Losing power' },
      { id: 'knock', label: 'I hear a ticking or knocking sound', short: 'Ticking or knocking', stop: 'If the knocking is loud, or the oil pressure light is on, stop somewhere safe and turn the engine off. Talk to a professional before you start it again.' },
      { id: 'light', label: 'The check engine light is on', short: 'Check engine light on' },
    ],
    focus: [440, 340, 1.75], window: [190, 170],
    outside: outline([[157, 285], [167, 266], [200, 251], [270, 238], [340, 229], [380, 225], [440, 223], [520, 225], [600, 230], [660, 233], [671, 238], [656, 246], [600, 252], [534, 262], [512, 274], [502, 289], [400, 289], [280, 288]], 0.1),
    xray: outline([[354, 266], [409, 256], [477, 259], [499, 279], [504, 288], [526, 297], [531, 318], [523, 330], [529, 352], [530, 402], [512, 416], [487, 448], [462, 492], [446, 492], [424, 448], [410, 402], [392, 351], [384, 318], [358, 294], [347, 280]], 0.1),
    hood: { d: hoodParts('engine', 'intake-tube', 'air-box'), focus: [400, 250, 1.35] },
  },
  {
    id: 'cooling', label: 'Cooling system', option: 'cooling',
    tip: 'Tell us the color of any fluid, where it collects, and how long you drive before the gauge climbs.',
    symptoms: [
      { id: 'gauge', label: 'The temperature gauge is rising', short: 'Temperature gauge rising', stop: HOT_STOP },
      { id: 'fluid', label: 'I noticed fluid under the vehicle', short: 'Fluid under the vehicle' },
      { id: 'steam', label: 'I see steam', short: 'Steam', stop: HOT_STOP },
      { id: 'heater', label: 'The heater isn’t working properly', short: 'Heater not working' },
    ],
    focus: [305, 395, 1.75], window: [170, 150],
    outside: outline([[167, 292], [290, 293], [410, 294], [420, 303], [433, 309], [433, 368], [425, 394], [410, 408], [340, 403], [240, 398], [181, 396], [170, 378], [165, 335]], 0.08),
    xray: outline([[214, 328], [232, 313], [293, 311], [364, 318], [384, 322], [402, 363], [411, 391], [398, 398], [381, 394], [377, 482], [355, 487], [290, 481], [222, 473], [219, 390], [211, 370]], 0.07),
    hood: { d: hoodParts('radiator', 'fan', 'hose', 'coolant'), focus: [540, 500, 1.2] },
  },
  {
    id: 'exhaust', label: 'Exhaust', option: 'exhaust',
    tip: 'Tell us the color of any smoke, and whether it’s loudest when starting, accelerating or idling.',
    symptoms: [
      { id: 'loud', label: 'My vehicle is louder than usual', short: 'Louder than usual' },
      { id: 'rattle', label: 'I hear rattling underneath', short: 'Rattling underneath' },
      { id: 'smell', label: 'I noticed an unusual smell', short: 'Unusual smell', stop: 'If you smell exhaust or fuel inside the cab, open the windows, stop somewhere safe and get out. Have it looked at before you drive it again.' },
      { id: 'smoke', label: 'I see unusual exhaust smoke', short: 'Unusual exhaust smoke', stop: SMOKE_STOP },
    ],
    focus: [850, 455, 1.75], window: [190, 90],
    outside: outline([[876, 424], [876, 344], [930, 341], [990, 336], [994, 390], [984, 402], [930, 413]], 0.06),
    xray: outline([[712, 487], [760, 475], [796, 462], [813, 450], [828, 440], [850, 432], [930, 420], [941, 428], [952, 425], [970, 412], [985, 414], [986, 430], [970, 443], [945, 448], [938, 458], [895, 472], [850, 483], [828, 484], [811, 478], [798, 476], [760, 491], [716, 498]], 0.1),
  },
  {
    id: 'transmission', label: 'Transmission', option: 'transmission',
    tip: 'Tell us which gear it happens in, and whether the engine is cold or warmed up.',
    symptoms: [
      { id: 'rough', label: 'It shifts roughly', short: 'Shifts roughly' },
      { id: 'hesitate', label: 'It hesitates when changing gears', short: 'Hesitates between gears' },
      { id: 'no-gear', label: 'It won’t go into gear', short: 'Won’t go into gear' },
      { id: 'noise', label: 'I hear unusual noises', short: 'Unusual noises' },
    ],
    focus: [800, 425, 1.7], window: [190, 90],
    outside: outline([[718, 455], [720, 392], [737, 374], [800, 358], [869, 347], [869, 425], [800, 438], [728, 470]], 0.06),
    xray: outline([[666, 406], [680, 398], [705, 401], [765, 405], [800, 407], [850, 403], [897, 397], [925, 385], [946, 373], [968, 379], [978, 397], [968, 413], [940, 424], [905, 414], [850, 424], [806, 436], [780, 446], [755, 456], [735, 463], [702, 467], [690, 450], [681, 425]], 0.1),
  },
  {
    id: 'suspension', label: 'Steering & suspension', option: 'steering',
    tip: 'Tell us the speed it happens at, and whether it changes when you turn, brake or hit a bump.',
    symptoms: [
      { id: 'shake', label: 'The steering wheel shakes', short: 'Steering wheel shakes' },
      { id: 'clunk', label: 'I hear a clunk over bumps', short: 'Clunk over bumps' },
      { id: 'pull', label: 'The vehicle pulls to one side', short: 'Pulls to one side' },
      { id: 'heavy', label: 'Steering feels unusually heavy', short: 'Steering feels heavy', stop: 'If it gets hard to steer or stops going where you point it, pull over somewhere safe and call for help.' },
      { id: 'tires', label: 'My tires are wearing unevenly', short: 'Uneven tire wear' },
    ],
    focus: [540, 400, 1.9], window: [120, 130], hit: 34,
    outside: outline([[552, 344], [550, 300], [562, 272], [604, 258], [670, 249], [702, 238], [720, 250], [722, 340], [720, 440], [707, 468], [701, 418], [690, 372], [668, 346], [636, 341], [602, 350], [572, 374], [548, 404], [536, 448], [506, 450], [508, 394], [532, 370]], 0.08),
    xray: `${outline([[529, 315], [546, 311], [559, 325], [577, 338], [575, 388], [562, 400], [540, 403], [528, 384], [526, 348]], 0.1)} ${outline([[446, 493], [461, 487], [512, 511], [512, 529], [461, 510], [448, 506]], 0.05)}`,
  },
  {
    id: 'electrical', label: 'Battery & electrical', option: 'electrical',
    tip: 'Tell us how old the battery is if you know, and whether it has needed a jump start.',
    symptoms: [
      { id: 'nothing', label: 'Nothing happens when I turn the key', short: 'Nothing happens at the key' },
      { id: 'click', label: 'I hear clicking', short: 'Clicking' },
      { id: 'dies', label: 'The battery keeps dying', short: 'Battery keeps dying' },
      { id: 'flicker', label: 'My lights are flickering', short: 'Lights flickering', stop: SMOKE_STOP },
      { id: 'accessories', label: 'Electrical accessories aren’t working', short: 'Accessories not working' },
    ],
    focus: [622, 345, 1.95], window: [120, 110], hit: 44,
    outside: outline([[416, 294], [480, 291], [546, 290], [547, 312], [540, 335], [516, 368], [500, 385], [456, 393], [452, 378], [452, 311], [434, 305]], 0.06),
    xray: outline([[573, 310], [590, 301], [628, 300], [661, 301], [670, 312], [668, 383], [604, 391], [575, 383]], 0.05),
    hood: { d: hoodParts('battery', 'alternator'), focus: [830, 320, 1.55] },
  },
  {
    id: 'front-brakes', label: 'Front brakes & wheels', option: 'brakes', tip: BRAKE_TIP, symptoms: brakeSymptoms(),
    focus: [600, 480, 1.75], window: [150, 150], outside: FRONT_WHEEL, xray: FRONT_WHEEL,
  },
  {
    id: 'rear-brakes', label: 'Rear brakes & wheels', option: 'brakes', tip: BRAKE_TIP, symptoms: brakeSymptoms(),
    focus: [1040, 405, 1.9], window: [120, 130], outside: REAR_WHEEL, xray: REAR_WHEEL,
  },
]

/** Order of the text list under the picture. */
export const REGION_ORDER: RegionId[] = ['engine', 'front-brakes', 'rear-brakes', 'suspension', 'electrical', 'cooling', 'transmission', 'exhaust', 'cabin', 'dashboard']

export const TRUCK_SCENE = {
  size: [1280, 720] as const,
  frame: [96, 66, 1088, 566] as const,
  image: '/symptom-explorer/truck.webp',
  lit: '/symptom-explorer/truck-lit.webp',
  xray: '/symptom-explorer/truck-xray.webp',
  xrayLit: '/symptom-explorer/truck-xray-lit.webp',
}

export const HOOD_SCENE = {
  size: PARTS_SCENES.truck.hood.size,
  frame: PARTS_SCENES.truck.hood.frame,
  image: PARTS_SCENES.truck.hood.image,
  lit: '/symptom-explorer/engine-bay-lit.webp',
}

export const SYMPTOM_VIEWS: Array<{ id: SymptomView; label: string; short: string }> = [
  { id: 'outside', label: 'Exterior', short: 'Exterior' },
  { id: 'xray', label: 'X-ray', short: 'X-ray' },
  { id: 'hood', label: 'Under the hood', short: 'Hood' },
  { id: 'dash', label: 'Dashboard', short: 'Dash' },
]

/** Left to right on the instrument cluster. */
export const WARNING_LIGHTS: WarningLight[] = [
  {
    id: 'check-engine', label: 'Check engine', short: 'Check engine light', color: 'amber',
    means: 'The vehicle’s computer has recorded a problem with the engine or emissions system. A shop can read the stored code to see where to start looking.',
    share: 'Is it steady or flashing? When did it come on, and has the vehicle felt different since?',
    modes: {
      steady: 'Get it looked at soon, even if the vehicle feels normal. If it starts to shake, lose power or run hot, stop somewhere safe and call for help.',
      flashing: 'A flashing check engine light is urgent. Pull over somewhere safe, turn the engine off and talk to a professional before you drive it again.',
    },
  },
  {
    id: 'oil', label: 'Oil pressure', short: 'Oil pressure light', color: 'red',
    means: 'The engine may not have enough oil pressure to protect its moving parts.',
    share: 'Was the engine making noise? When was the last oil change, and have you seen oil on the ground?',
    stop: 'Pull over somewhere safe and turn the engine off right away. Leave it off until a professional has checked it.',
  },
  {
    id: 'battery', label: 'Battery', short: 'Battery light', color: 'red',
    means: 'The system that keeps the battery charged isn’t working the way it should.',
    share: 'Did the headlights dim or the vehicle crank slowly? Has it needed a jump start?',
    stop: 'The vehicle could shut off while you’re driving. Head for a safe place to stop and call for help.',
  },
  {
    id: 'coolant', label: 'Coolant temperature', short: 'Coolant temperature light', color: 'red',
    means: 'The engine is getting hotter than it should.',
    share: 'How long had you been driving? Did you see steam, or fluid under the vehicle?',
    stop: HOT_STOP,
  },
  {
    id: 'brake', label: 'Brake warning', short: 'Brake warning light', color: 'red',
    means: 'The parking brake may be on, the brake fluid may be low, or there may be a problem in the brake system.',
    share: 'Is the parking brake fully off? Does the pedal feel soft, low or harder than usual?',
    stop: 'If the light stays on with the parking brake off, or the pedal feels different, don’t drive it. Park somewhere safe and call for help.',
  },
  {
    id: 'abs', label: 'ABS', short: 'ABS light', color: 'amber',
    means: 'The anti-lock brake system has found a fault. It may not help you in a hard stop until it’s fixed.',
    share: 'Did it come on while braking or while driving? Is the red brake light on too?',
    stop: 'If the red brake light is on as well, or the pedal feels different, don’t drive it. Call for help.',
  },
  {
    id: 'tpms', label: 'Tire pressure', short: 'Tire pressure light', color: 'amber',
    means: 'At least one tire may be low on air, or the system that measures it has a fault.',
    share: 'Does it flash first and then stay on? Has it been cold out, or have the tires been changed lately?',
    modes: {
      steady: 'Check the tires as soon as you can. If one looks flat, or the vehicle pulls or wobbles, stop somewhere safe.',
      flashing: 'Mention that it flashes. Check the tires too, and if one looks flat or the vehicle wobbles, stop somewhere safe.',
    },
  },
  {
    id: 'traction', label: 'Traction control', short: 'Traction control light', color: 'amber',
    means: 'It blinks while the system helps the tires grip. If it stays on, the system may be switched off or have a fault.',
    share: 'Does it blink on slick roads, or stay on all the time? Are any other lights on with it?',
    modes: {
      steady: 'Take extra care on wet or loose roads until it’s been looked at.',
      flashing: 'Slow down. The road may be slick. If it blinks on dry pavement, tell us.',
    },
  },
  {
    id: 'airbag', label: 'Airbag', short: 'Airbag light', color: 'red',
    means: 'There may be a fault in the airbag or seat belt system. The airbags may not work in a crash until it’s fixed.',
    share: 'Has anything been under the seats, or has the vehicle been in a crash or had seats removed?',
    stop: 'Have a professional check it as soon as you can. Leave airbag parts and wiring alone.',
  },
]

export const regionById = (id?: string | null) => SYMPTOM_REGIONS.find((item) => item.id === id)
export const lightById = (id?: string | null) => WARNING_LIGHTS.find((item) => item.id === id)

/** Which regions can be tapped in a view. */
export const regionsIn = (view: SymptomView) => (view === 'dash' ? [] : view === 'hood' ? SYMPTOM_REGIONS.filter((item) => item.hood) : SYMPTOM_REGIONS)
