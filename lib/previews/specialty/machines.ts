// Every machine the system checks can show: the picture, its see-through twin and the outline of each system.
// To add a machine: put the pictures in public/machine-studio, trace the parts over the 1024 x 576 view and
// return it from sceneFor(). MachineStage and SystemCheck need no changes.

import { outline } from './parts-map'

type Point = [number, number]
export type Camera = readonly [x: number, y: number, zoom: number]

export interface MachinePart {
  /** Outline in picture units. Overlapping rings leave a hole, so a tire can light up without its rim. */
  d: string
  /** Where the dot and the name sit. */
  spot: Point
  focus: Camera
}

export interface MachineScene {
  id: string
  /** What the picture is, for screen readers. */
  name: string
  image: string
  /** Same picture with the body see-through. */
  xray?: string
  /** Visible crop, [x, y, width, height]. */
  frame: readonly [number, number, number, number]
  /** Hides everything left of this point, for a trailer without its truck. */
  from?: number
  /** A photograph, drawn as it is. Left out, the picture sits on black and the stage screens it. */
  photo?: boolean
  parts: Record<string, MachinePart>
}

export type CheckTool = 'mobile' | 'truck' | 'atv' | 'field' | 'engine' | 'small-engine' | 'charging' | 'diesel' | 'exhaust' | 'drivetrain'

export const MACHINE_SIZE = [1280, 720] as const
const UNIT = MACHINE_SIZE[0] / 1024

type Shape = { d: string; box: [number, number, number, number] }

function boxOf(points: Point[]): Shape['box'] {
  const xs = points.map((point) => point[0])
  const ys = points.map((point) => point[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}
/** Traced outline. */
function trace(...points: Point[]): Shape {
  const scaled = points.map(([x, y]): Point => [x * UNIT, y * UNIT])
  return { d: outline(scaled), box: boxOf(scaled) }
}
/** Round part. With `inner` it becomes a ring. */
function round(cx: number, cy: number, rx: number, ry: number, inner = 0): Shape {
  const one = (scale: number) => {
    const [x, y, w, h] = [cx * UNIT, cy * UNIT, rx * UNIT * scale, ry * UNIT * scale].map((value) => Math.round(value * 10) / 10)
    return `M${x - w} ${y}a${w} ${h} 0 1 0 ${w * 2} 0a${w} ${h} 0 1 0 ${-w * 2} 0Z`
  }
  return { d: one(1) + (inner ? one(inner) : ''), box: boxOf([[(cx - rx) * UNIT, (cy - ry) * UNIT], [(cx + rx) * UNIT, (cy + ry) * UNIT]]) }
}

/** The first shape is the one the camera goes to and the name points at. */
function part(shapes: Shape[], zoom?: number, spot?: Point): MachinePart {
  const [x0, y0, x1, y1] = shapes[0].box
  const center: Point = [Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2)]
  const fit = Math.min(430 / (x1 - x0), 260 / (y1 - y0))
  return {
    d: shapes.map((shape) => shape.d).join(' '),
    spot: spot ? [spot[0] * UNIT, spot[1] * UNIT] : center,
    focus: [center[0], center[1], zoom || Math.round(Math.min(1.75, Math.max(1.12, fit)) * 100) / 100],
  }
}

const asset = (name: string, ghost = true) => ({ image: `/machine-studio/${name}.webp`, ...(ghost && { xray: `/machine-studio/${name}-xray.webp` }) })

/* ---------- Pickup and car ---------- */

const pickupEngine = trace([283, 213], [327, 205], [382, 207], [399, 223], [404, 231], [421, 238], [425, 254], [418, 264], [424, 282], [422, 304], [410, 333], [390, 358], [370, 394], [357, 394], [339, 358], [328, 322], [314, 281], [307, 254], [286, 235], [278, 224])
const pickupRadiator = trace([172, 262], [186, 250], [234, 249], [291, 254], [307, 258], [322, 290], [329, 313], [318, 318], [305, 315], [302, 386], [284, 390], [232, 385], [178, 378], [175, 312], [169, 296])
const pickupFront = round(499, 399, 44, 61)
const pickupRear = round(866, 331, 25, 46)
const pickupFrontTire = trace([410, 366], [420, 342], [441, 322], [466, 313], [493, 312], [518, 322], [539, 346], [550, 378], [552, 414], [544, 446], [529, 469], [502, 480], [477, 480], [451, 469], [430, 446], [415, 414], [408, 389])
const pickupRearTire = trace([834, 292], [848, 274], [867, 266], [883, 276], [893, 299], [894, 330], [889, 362], [877, 384], [859, 395], [832, 392], [810, 377], [802, 354], [810, 344], [819, 339], [825, 317])
const pickupBattery = trace([458, 248], [472, 241], [502, 240], [529, 241], [536, 250], [534, 306], [483, 313], [460, 306])
const pickupGearbox = trace([533, 325], [544, 318], [564, 321], [606, 324], [618, 330], [618, 365], [588, 370], [562, 374], [552, 360], [545, 340])
const pickupShaft = trace([618, 330], [640, 326], [718, 318], [740, 308], [757, 298], [774, 303], [782, 318], [774, 330], [752, 339], [724, 331], [645, 341], [620, 348])

const pickup: MachineScene = {
  id: 'pickup', name: 'Pickup', ...asset('pickup'), frame: [96, 66, 1088, 566],
  parts: {
    starting: part([pickupBattery], 1.55),
    battery: part([pickupBattery], 1.55),
    engine: part([pickupEngine]),
    diesel: part([pickupEngine]),
    cooling: part([pickupRadiator]),
    brakes: part([pickupFront, pickupRear], 1.35),
    tires: part([{ ...pickupFrontTire, d: pickupFrontTire.d + pickupFront.d }, { ...pickupRearTire, d: pickupRearTire.d + pickupRear.d }], 1.3),
    electrical: part([round(366, 308, 24, 24), trace([121, 238], [130, 226], [146, 232], [148, 262], [140, 300], [124, 296]), trace([917, 192], [926, 189], [927, 244], [919, 247])], 1.5),
    'tire-front': part([{ ...pickupFrontTire, d: pickupFrontTire.d + pickupFront.d }], 1.5),
    'tire-rear': part([{ ...pickupRearTire, d: pickupRearTire.d + pickupRear.d }], 1.6),
    trailer: part([trace([893, 300], [906, 268], [924, 262], [930, 296], [918, 304], [896, 314]), trace([917, 192], [926, 189], [927, 244], [919, 247])], 1.55),
    turbo: part([round(366, 308, 25, 25), trace([285, 214], [326, 205], [380, 207], [398, 223], [340, 232], [296, 230])], 1.6),
    fuel: part([trace([330, 252], [345, 244], [410, 236], [421, 246], [418, 262], [344, 283], [334, 270])], 1.6),
    transmission: part([pickupGearbox], 1.6),
    drivetrain: part([pickupShaft, pickupRear], 1.45),
  },
}

const carBattery = trace([461, 253], [476, 247], [530, 247], [537, 255], [537, 306], [518, 312], [482, 314], [463, 306])
const carFront = round(500, 403, 47, 67)
const carRear = round(849, 325, 24, 47)
const carFrontTire = trace([414, 400], [418, 360], [430, 332], [452, 315], [500, 312], [524, 322], [543, 346], [551, 385], [550, 420], [542, 448], [526, 468], [502, 476], [470, 472], [440, 456], [422, 432])
const carRearTire = trace([808, 330], [812, 290], [826, 266], [848, 259], [864, 268], [876, 292], [879, 325], [875, 355], [864, 376], [848, 384], [826, 376], [812, 356])
const carEngine = trace([290, 215], [340, 208], [396, 211], [409, 226], [403, 236], [424, 250], [427, 275], [411, 287], [408, 312], [395, 332], [376, 354], [356, 354], [340, 322], [331, 288], [306, 262], [288, 234])

const car: MachineScene = {
  id: 'car', name: 'Car', ...asset('car'), frame: [96, 62, 1088, 566],
  parts: {
    starting: part([carBattery], 1.5),
    battery: part([carBattery], 1.5),
    engine: part([carEngine]),
    diesel: part([carEngine]),
    tires: part([{ ...carFrontTire, d: carFrontTire.d + carFront.d }, { ...carRearTire, d: carRearTire.d + carRear.d }], 1.3),
    'tire-front': part([{ ...carFrontTire, d: carFrontTire.d + carFront.d }], 1.5),
    'tire-rear': part([{ ...carRearTire, d: carRearTire.d + carRear.d }], 1.6),
    cooling: part([trace([183, 257], [212, 250], [268, 252], [311, 256], [325, 292], [330, 316], [313, 320], [311, 397], [268, 397], [182, 384], [181, 316])]),
    brakes: part([carFront, carRear], 1.35),
    electrical: part([round(366, 312, 24, 24), trace([127, 240], [150, 234], [172, 246], [152, 262], [128, 260]), trace([896, 191], [907, 189], [909, 212], [898, 212])], 1.5),
  },
}

/* ---------- Heavy trucks ---------- */

const semiTrailer = trace([516, 133], [540, 131], [700, 151], [965, 184], [966, 320], [820, 320], [660, 324], [645, 384], [632, 384], [612, 326], [516, 322])
const semiTrailerTires = [round(872, 359, 28, 35, 0.52), round(911, 357, 21, 33, 0.52), trace([738, 340], [752, 330], [776, 330], [764, 352], [770, 380], [750, 378], [738, 362])]
const semiTrailerAxle = trace([774, 337], [798, 331], [846, 330], [842, 380], [806, 380], [784, 372])

const semi: MachineScene = {
  id: 'semi', name: 'Semi truck and trailer', ...asset('semi'), frame: [84, 142, 1140, 446],
  parts: {
    trailer: part([semiTrailer], 1.12, [742, 246]),
    diesel: part([trace([190, 272], [222, 262], [250, 265], [284, 288], [290, 330], [270, 350], [216, 358], [192, 334], [184, 294]), trace([97, 300], [165, 294], [169, 378], [101, 378]), trace([398, 350], [488, 347], [497, 362], [495, 388], [484, 396], [404, 398], [393, 375])], 1.6),
    battery: part([trace([313, 354], [328, 350], [376, 353], [379, 402], [364, 408], [316, 407])], 1.75),
    tires: part([round(572, 378, 28, 44, 0.52), round(270, 407, 37, 43, 0.56), ...semiTrailerTires], 1.35),
    'tire-steer': part([round(270, 407, 37, 43, 0.56)], 1.7),
    'tire-drive': part([round(572, 378, 28, 44, 0.52), round(522, 374, 28, 42, 0.52)], 1.7),
    'tire-trailer': part(semiTrailerTires, 1.6),
    brakes: part([round(519, 373, 27, 33), round(274, 406, 17, 21), semiTrailerAxle], 1.6),
  },
}

const trailer: MachineScene = {
  id: 'trailer', name: 'Trailer', ...asset('semi'), frame: [626, 132, 610, 380], from: 618,
  parts: {
    trailer: part([semiTrailer], 1.05, [742, 240]),
    tires: part(semiTrailerTires, 1.5),
    'tire-trailer': part(semiTrailerTires, 1.5),
    brakes: part([semiTrailerAxle], 1.6),
  },
}

const boxTruck: MachineScene = {
  id: 'box', name: 'Box truck', ...asset('box'), frame: [150, 54, 1010, 566],
  parts: {
    trailer: part([trace([336, 92], [345, 80], [555, 61], [700, 81], [889, 113], [889, 332], [700, 338], [604, 345], [602, 166], [336, 178])], 1.12, [742, 226]),
    diesel: part([trace([288, 292], [360, 290], [383, 316], [386, 335], [376, 355], [356, 386], [334, 382], [318, 346], [302, 318]), trace([206, 326], [286, 322], [290, 408], [208, 406])], 1.6),
    battery: part([trace([405, 322], [430, 318], [460, 319], [463, 327], [461, 364], [440, 368], [407, 364])], 1.75),
    tires: part([round(430, 430, 38, 52, 0.62), round(780, 390, 24, 43, 0.6), trace([718, 356], [738, 352], [752, 364], [752, 418], [738, 428], [720, 410])], 1.4),
    'tire-front': part([round(430, 430, 38, 52, 0.62)], 1.6),
    'tire-rear': part([round(780, 390, 24, 43, 0.6), trace([718, 356], [738, 352], [752, 364], [752, 418], [738, 428], [720, 410])], 1.6),
    brakes: part([round(433, 430, 23, 33), round(782, 390, 15, 26), trace([655, 356], [690, 350], [716, 358], [714, 396], [680, 404], [658, 392])], 1.55),
  },
}

/* ---------- ATV and UTV ---------- */

const atv: MachineScene = {
  id: 'atv', name: 'ATV', ...asset('atv'), frame: [186, 64, 944, 606],
  parts: {
    engine: part([trace([484, 226], [500, 212], [560, 211], [573, 230], [568, 262], [556, 286], [548, 318], [530, 326], [490, 322], [470, 308], [470, 286], [486, 266])], 1.55),
    electrical: part([trace([274, 224], [335, 224], [340, 286], [277, 284]), trace([410, 111], [461, 106], [463, 144], [412, 143]), trace([385, 224], [440, 213], [446, 244], [390, 251])], 1.6),
    drivetrain: part([round(578, 317, 28, 33), trace([606, 320], [690, 312], [698, 290], [724, 288], [732, 316], [716, 336], [612, 346])], 1.6),
    suspension: part([trace([438, 247], [463, 245], [468, 322], [446, 332], [438, 300]), trace([710, 195], [733, 195], [746, 266], [722, 272]), trace([376, 320], [396, 316], [430, 338], [424, 364], [404, 372], [380, 348])], 1.6),
    wheels: part([trace([404, 404], [416, 356], [446, 330], [500, 321], [545, 338], [567, 380], [573, 428], [560, 480], [530, 510], [488, 518], [440, 502], [412, 462]), trace([765, 290], [785, 262], [815, 253], [845, 268], [863, 304], [868, 350], [856, 402], [830, 434], [798, 434], [768, 414], [752, 378], [752, 330]), trace([190, 330], [204, 300], [234, 286], [258, 330], [262, 390], [300, 418], [322, 398], [330, 420], [296, 452], [236, 455], [200, 420], [188, 372])], 1.25),
  },
}

const utv: MachineScene = {
  id: 'utv', name: 'Side-by-side', ...asset('utv'), frame: [176, 58, 954, 592],
  parts: {
    engine: part([trace([690, 230], [722, 221], [758, 222], [777, 240], [783, 262], [776, 292], [754, 300], [720, 298], [700, 288], [686, 262])], 1.6),
    electrical: part([trace([459, 274], [480, 268], [528, 269], [531, 317], [504, 326], [462, 322]), trace([373, 254], [420, 245], [474, 241], [476, 250], [455, 270], [386, 276])], 1.55),
    drivetrain: part([round(716, 328, 43, 31), trace([566, 350], [676, 328], [688, 352], [574, 376])], 1.45),
    suspension: part([trace([435, 286], [458, 279], [466, 345], [441, 353]), trace([783, 275], [800, 271], [802, 306], [788, 309]), trace([362, 352], [386, 338], [432, 346], [442, 372], [412, 386], [370, 376])], 1.6),
    wheels: part([trace([430, 420], [438, 360], [472, 331], [520, 325], [555, 350], [570, 400], [560, 456], [536, 491], [500, 499], [455, 480], [434, 456]), trace([783, 330], [800, 308], [830, 303], [855, 330], [862, 375], [850, 420], [825, 442], [795, 431], [776, 400], [772, 360]), trace([182, 376], [198, 336], [232, 318], [240, 370], [238, 420], [270, 440], [300, 408], [312, 420], [290, 448], [240, 464], [200, 440], [182, 408])], 1.25),
  },
}

/* ---------- Farm and heavy equipment ---------- */

const tractor: MachineScene = {
  id: 'tractor', name: 'Tractor and implement', ...asset('tractor'), frame: [166, 74, 1026, 534],
  parts: {
    engine: part([trace([328, 224], [360, 220], [402, 222], [430, 250], [432, 286], [415, 313], [386, 326], [352, 302], [338, 264])], 1.6),
    electrical: part([trace([455, 250], [476, 245], [521, 247], [523, 301], [474, 306], [456, 297]), trace([512, 180], [538, 180], [541, 208], [513, 207]), trace([497, 77], [530, 77], [530, 91], [498, 91])], 1.6),
    drivetrain: part([trace([454, 322], [530, 314], [608, 336], [640, 314], [656, 334], [652, 380], [616, 386], [560, 386], [500, 393], [480, 370]), round(688, 341, 24, 36)], 1.4),
    hydraulics: part([trace([754, 278], [768, 276], [828, 298], [858, 308], [860, 328], [812, 324], [772, 332], [755, 326]), round(438, 378, 30, 36)], 1.6),
    implements: part([trace([754, 354], [768, 330], [830, 328], [938, 332], [942, 376], [920, 404], [914, 436], [850, 432], [752, 424])], 1.45),
  },
}

const combine: MachineScene = {
  id: 'combine', name: 'Combine', ...asset('combine'), frame: [96, 92, 1050, 526],
  parts: {
    engine: part([trace([650, 202], [700, 197], [757, 201], [772, 216], [770, 278], [700, 279], [668, 264], [640, 246], [638, 222])], 1.6),
    electrical: part([trace([702, 282], [760, 280], [763, 320], [704, 323]), trace([462, 120], [505, 116], [540, 117], [540, 132], [464, 134]), trace([528, 264], [574, 264], [574, 282], [530, 282])], 1.6),
    drivetrain: part([round(652, 378, 33, 46), trace([692, 326], [760, 325], [769, 350], [752, 386], [702, 392], [690, 360]), round(826, 377, 18, 32)], 1.4),
    hydraulics: part([trace([489, 352], [538, 336], [566, 312], [598, 306], [610, 340], [582, 360], [538, 366], [498, 378])], 1.6),
    implements: part([trace([115, 350], [142, 317], [476, 312], [520, 340], [516, 414], [560, 378], [600, 360], [608, 402], [600, 440], [445, 482], [436, 468], [200, 448], [87, 443], [130, 406])], 1.2),
  },
}

const excavator: MachineScene = {
  id: 'excavator', name: 'Heavy equipment', ...asset('excavator'), frame: [150, 50, 942, 584],
  parts: {
    engine: part([trace([722, 288], [744, 280], [780, 281], [786, 340], [742, 346], [722, 336])], 1.75),
    electrical: part([trace([789, 303], [816, 299], [819, 344], [791, 346]), trace([583, 192], [600, 192], [600, 203], [584, 203]), trace([636, 184], [656, 184], [656, 197], [637, 197])], 1.75),
    drivetrain: part([trace([547, 402], [566, 384], [606, 376], [800, 377], [832, 392], [842, 420], [826, 454], [780, 464], [612, 472], [566, 464], [548, 442]), trace([400, 408], [416, 386], [470, 378], [548, 374], [560, 384], [545, 404], [546, 446], [480, 462], [416, 452], [400, 430])], 1.3),
    hydraulics: part([trace([227, 154], [244, 158], [232, 250], [220, 320], [206, 320], [212, 256], [222, 200]), trace([284, 62], [300, 66], [372, 88], [484, 124], [482, 137], [366, 106], [290, 78]), trace([524, 176], [538, 168], [578, 258], [572, 348], [548, 350], [546, 252])], 1.35, [232, 226]),
    implements: part([trace([155, 412], [190, 378], [206, 366], [264, 360], [284, 384], [291, 424], [306, 452], [344, 478], [302, 486], [180, 474], [160, 446])], 1.6),
  },
}

/* ---------- Pictures of one system ---------- */

const engine: MachineScene = {
  id: 'engine', name: 'Engine', ...asset('engine', false), frame: [262, 58, 796, 588],
  parts: {
    air: part([trace([358, 94], [384, 86], [392, 70], [416, 62], [440, 72], [506, 82], [530, 96], [506, 126], [450, 126], [443, 192], [420, 202], [408, 180], [405, 142], [376, 146], [360, 126])], 1.4),
    fuel: part([trace([484, 138], [560, 130], [738, 126], [764, 174], [760, 212], [640, 218], [500, 228], [486, 172])], 1.3),
    cooling: part([trace([236, 262], [248, 182], [290, 156], [370, 156], [406, 184], [411, 240], [388, 300], [376, 350], [352, 420], [330, 428], [268, 406], [240, 372])], 1.25),
    starting: part([trace([414, 268], [424, 242], [446, 230], [500, 232], [574, 232], [588, 258], [580, 306], [520, 311], [492, 322], [440, 318], [416, 298])], 1.45),
    lubrication: part([trace([462, 368], [515, 365], [518, 442], [464, 446]), trace([315, 420], [402, 430], [406, 404], [460, 402], [463, 447], [519, 444], [521, 396], [606, 385], [604, 432], [571, 450], [566, 478], [440, 500], [326, 462])], 1.35),
    exhaust: part([trace([552, 342], [572, 335], [612, 342], [636, 364], [648, 387], [690, 380], [702, 368], [770, 363], [786, 378], [816, 382], [822, 400], [812, 418], [780, 418], [690, 434], [640, 421], [616, 400], [600, 372], [560, 360])], 1.35),
  },
}

/** Small gasoline engine on a generator frame. Coordinates are the 1024-wide view of the 1280 picture. */
const smallEngine: MachineScene = {
  id: 'small-engine', name: 'Small engine', ...asset('small-engine', false), frame: [170, 24, 880, 580],
  parts: {
    air: part([trace([348, 116], [500, 112], [548, 150], [556, 198], [500, 228], [430, 214], [360, 188], [340, 150])], 1.45),
    fuel: part([trace([502, 66], [560, 58], [668, 62], [686, 96], [682, 292], [650, 310], [520, 304], [500, 250], [498, 110])], 1.3),
    cooling: part([trace([330, 150], [400, 142], [492, 148], [500, 200], [492, 268], [430, 280], [340, 270], [324, 210])], 1.4),
    starting: part([trace([338, 268], [400, 258], [500, 262], [516, 300], [508, 360], [450, 372], [360, 364], [332, 320])], 1.45),
    lubrication: part([trace([348, 368], [430, 360], [516, 366], [524, 420], [500, 448], [400, 452], [346, 430], [340, 392])], 1.5),
    exhaust: part([trace([206, 200], [250, 192], [322, 198], [334, 240], [328, 330], [290, 350], [220, 342], [202, 280], [200, 230])], 1.4),
  },
}

const exhaustPipe = [
  trace([256, 334], [276, 344], [302, 350], [324, 367], [400, 367], [446, 360], [472, 362], [472, 376], [448, 374], [404, 382], [320, 382], [290, 371], [262, 352]),
  trace([586, 363], [640, 360], [690, 350], [738, 350], [738, 363], [698, 364], [640, 375], [588, 377]),
]
const exhaust: MachineScene = {
  id: 'exhaust', name: 'Exhaust system', ...asset('exhaust', false), frame: [72, 142, 1160, 408],
  parts: {
    pipe: part(exhaustPipe, 1.3, [392, 375]),
    manifold: part([trace([145, 258], [160, 252], [222, 254], [234, 272], [232, 292], [206, 300], [150, 294])], 1.75),
    converter: part([trace([471, 358], [480, 355], [580, 355], [586, 360], [586, 381], [578, 384], [480, 384], [471, 380])], 1.7),
    muffler: part([trace([737, 335], [742, 332], [830, 332], [835, 338], [835, 374], [828, 378], [742, 378], [737, 374])], 1.7),
    hanger: part([round(842, 353, 11, 14), round(598, 370, 11, 13), round(726, 357, 10, 14), round(456, 367, 11, 13)], 1.6),
    tip: part([trace([910, 345], [932, 340], [972, 338], [974, 352], [968, 371], [930, 370], [910, 366])], 1.75),
  },
}

/** Open engine bay. Battery, cables and alternator are the parts this picture can light. Coordinates are the 1024-wide view of the 1280 picture. Engine bay photo: Colin Venable, CC0. */
const charging: MachineScene = {
  id: 'charging', name: 'Engine bay', ...asset('charging', false), photo: true, frame: [0, 0, 1280, 720],
  parts: {
    battery: part([trace([804, 284], [868, 278], [948, 292], [998, 328], [1004, 400], [968, 428], [880, 432], [820, 412], [796, 376], [792, 328])], 1.55),
    cables: part([trace([800, 320], [768, 344], [704, 364], [624, 376], [560, 388], [512, 400], [560, 414], [640, 400], [720, 384], [792, 356], [864, 320], [928, 312], [960, 344], [896, 364], [816, 376])], 1.4),
    alternator: part([trace([364, 356], [392, 342], [436, 341], [468, 356], [472, 392], [444, 412], [392, 414], [364, 392])], 1.7),
  },
}

/** Starter bolted to the engine, seen from below. Starter photo: Christopher Ziemnowicz, public domain. */
const chargingStarter: MachineScene = {
  id: 'charging-starter', name: 'Starter', ...asset('charging-starter', false), photo: true, frame: [180, 0, 920, 720],
  parts: {
    starter: part([trace([344, 200], [416, 144], [560, 128], [688, 176], [784, 256], [800, 384], [720, 480], [560, 512], [416, 480], [320, 400], [304, 288])], 1.35),
  },
}

const drivetrain: MachineScene = {
  id: 'drivetrain', name: '4x4 drivetrain', ...asset('drivetrain', false), frame: [170, 66, 970, 562],
  parts: {
    coupling: part([trace([438, 322], [448, 290], [470, 276], [500, 280], [518, 298], [524, 330], [516, 352], [494, 346], [462, 340])], 1.6),
    transmission: part([trace([522, 300], [548, 290], [604, 284], [612, 296], [612, 330], [560, 352], [526, 350])], 1.6),
    'transfer-case': part([trace([606, 292], [620, 284], [638, 288], [642, 316], [624, 330], [610, 322]), trace([624, 236], [640, 222], [664, 232], [668, 256], [648, 270], [628, 262])], 1.65),
    driveshaft: part([trace([638, 294], [686, 276], [698, 280], [698, 292], [644, 310])], 1.6),
    differential: part([trace([686, 262], [700, 244], [730, 238], [754, 250], [754, 288], [728, 300], [700, 300], [686, 286])], 1.65),
    axles: part([round(832, 291, 27, 46), round(466, 425, 41, 54)], 1.4),
  },
}

/* ---------- Which machine a check shows ---------- */

const isPickup = (label: string) => /pickup|truck|diesel/i.test(label)

/** Picks the machine for a tool from the wording on the vehicle button, so shops can word it their own way. */
export function sceneFor(tool: CheckTool, label = ''): MachineScene {
  switch (tool) {
    case 'engine': return engine
    case 'small-engine': return smallEngine
    case 'charging': return /starter/i.test(label) ? chargingStarter : charging
    case 'exhaust': return exhaust
    case 'drivetrain': return drivetrain
    case 'diesel': return pickup
    case 'atv': return /utv|side.by.side/i.test(label) ? utv : atv
    case 'field': return /combine|harvester/i.test(label) ? combine : /heavy|excavator|skid|loader|construction/i.test(label) ? excavator : tractor
    case 'truck':
      if (/\bcar\b|\bsuv\b/i.test(label)) return car
      if (/semi|tractor|18.?wheel|big rig/i.test(label)) return semi
      if (/trailer|reefer/i.test(label)) return trailer
      if (/box|straight|\bvan\b|\brv\b|motorhome|\bbus\b/i.test(label)) return boxTruck
      return /pickup|light|commercial/i.test(label) ? pickup : semi
    default: return isPickup(label) ? pickup : car
  }
}

export const MACHINE_SCENES: MachineScene[] = [pickup, car, semi, trailer, boxTruck, atv, utv, tractor, combine, excavator, engine, smallEngine, charging, chargingStarter, exhaust, drivetrain]
