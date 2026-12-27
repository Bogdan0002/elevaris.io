import type { PartShape, PartsScene } from './parts-map'
import type { RoomKey } from './types'

type Point = [number, number]
// Drawn on a 1024 wide copy of the pictures, which are 1280 wide.
const SCALE = 1.25
const part = (key: string, label: string, points: Point[], center?: Point): PartShape => {
  const scaled = points.map(([x, y]) => [x * SCALE, y * SCALE] as Point)
  const middle = center || (points.reduce(([a, b], [x, y]) => [a + x / points.length, b + y / points.length], [0, 0]) as Point)
  return { key, label, tip: '', d: `M${scaled.map((point) => point.join(' ')).join('L')}Z`, center: [middle[0] * SCALE, middle[1] * SCALE], explode: [0, 0] }
}
/** Things that happen in the picture on their own. All in pixels of the 1280 wide picture. */
export interface SceneAir {
  rain?: boolean
  /** Water going over the edge while it is dirty. */
  spill?: Array<{ line: Point[]; fall: number; count: number; out?: number; thick?: number; splash?: boolean }>
  /** Water going where it should once it is clean, with its width at every point. */
  run?: Array<{ line: Point[]; wide: number[] }>
  drain?: Point
  pour?: Point[]
  /** Dust coming out of this box. `tunnel` sends it straight at the visitor. */
  dust?: { from: [number, number, number, number]; tunnel?: boolean }
  drip?: Array<{ line: Point[]; count: number; floor: number }>
}
const box = (left: number, top: number, right: number, bottom: number): Point[] => [[left, top], [right, top], [right, bottom], [left, bottom]]
const room = (key: RoomKey, parts: PartShape[]): PartsScene => ({ image: `/room-studio/${key}-clean.webp`, lit: '', size: [1280, 720], frame: [0, 0, 1280, 720], parts })

export const ROOM_SCENES: Record<RoomKey, PartsScene> = {
  kitchen: room('kitchen', [
    part('oven', 'Oven', box(572, 350, 740, 492)),
    part('fridge', 'Fridge', [[864, 104], [1024, 62], [1024, 576], [864, 522]], [905, 300]),
    part('cabinets', 'Cabinets', box(294, 36, 560, 212), [428, 150]),
    part('window', 'Window', box(66, 82, 280, 272), [172, 180]),
    part('floor', 'Floor', [[0, 496], [862, 496], [862, 576], [0, 576]]),
  ]),
  bathroom: room('bathroom', [
    part('glass', 'Shower glass', [[32, 0], [262, 0], [450, 72], [450, 392], [262, 438], [32, 486]], [340, 200]),
    part('grout', 'Tile and grout', [[26, 494], [450, 392], [450, 462], [160, 576], [26, 576]], [250, 490]),
    part('mirror', 'Mirror', [[684, 78], [946, 14], [946, 256], [684, 254]], [815, 150]),
    part('cabinets', 'Vanity', [[600, 332], [838, 392], [1010, 402], [1010, 576], [600, 552]], [760, 480]),
  ]),
  living: room('living', [
    part('window', 'Windows', box(172, 22, 350, 298), [262, 170]),
    part('sofa', 'Couch', [[258, 282], [310, 238], [712, 238], [760, 282], [760, 392], [258, 392]], [512, 285]),
    part('carpet', 'Rug', [[232, 394], [790, 394], [966, 516], [44, 516]], [770, 470]),
    part('shelves', 'Shelves', [[876, 58], [1012, 42], [1012, 404], [876, 376]], [905, 250]),
    part('baseboards', 'Baseboards', [[150, 346], [258, 346], [258, 372], [150, 372]], [205, 358]),
  ]),
  office: room('office', [
    part('glass', 'Glass walls', [[0, 0], [268, 84], [268, 308], [0, 402]], [190, 215]),
    part('desks', 'Desks', [[214, 284], [300, 262], [600, 262], [674, 284], [674, 388], [214, 388]], [444, 300]),
    part('carpet', 'Carpet', [[0, 420], [270, 316], [690, 306], [822, 380], [1024, 470], [1024, 576], [0, 576]], [500, 490]),
    part('trash', 'Trash', box(808, 408, 908, 540), [858, 450]),
    part('break', 'Break counter', [[822, 256], [1024, 284], [1024, 470], [822, 376]], [900, 320]),
  ]),
  gutter: room('gutter', [
    part('trough', 'Gutter', [[190, 430], [950, 0], [1000, 0], [345, 520]], [420, 380]),
    part('outlet', 'Downspout opening', box(515, 285, 600, 340)),
    part('lip', 'Outside of the gutter', [[345, 530], [1010, 6], [1024, 30], [380, 576], [345, 576]], [800, 200]),
    part('roof', 'Roof edge', [[0, 200], [560, 0], [830, 0], [0, 410]], [330, 170]),
  ]),
  house: room('house', [
    part('upper', 'Upstairs gutter', box(106, 74, 920, 96), [660, 88]),
    part('lower', 'Porch gutter', box(62, 232, 966, 256), [400, 244]),
    part('left', 'Downspout', [[92, 246], [112, 246], [112, 460], [84, 462]], [104, 300]),
    part('right', 'Downspout', [[912, 246], [932, 246], [936, 462], [918, 462]], [922, 330]),
  ]),
  downspout: room('downspout', [
    part('pipe', 'Downspout', [[346, 0], [422, 0], [424, 262], [500, 332], [446, 392], [352, 312]], [384, 130]),
    part('block', 'Splash block', [[400, 410], [560, 372], [684, 432], [684, 480], [530, 540], [400, 460]], [590, 470]),
    part('wall', 'Foundation', [[500, 246], [1024, 200], [1024, 370], [700, 432], [560, 372], [500, 330]], [800, 310]),
  ]),
  picture: room('picture', [
    part('glass', 'Glass', box(136, 22, 890, 502), [500, 200]),
    part('sill', 'Sill', box(60, 506, 966, 556), [640, 520]),
    part('frame', 'Frame', [[362, 20], [384, 20], [384, 504], [362, 504]], [374, 330]),
  ]),
  storefront: room('storefront', [
    part('left', 'Front window', box(54, 48, 398, 402), [226, 180]),
    part('right', 'Side window', box(752, 48, 956, 402), [850, 190]),
    part('door', 'Glass door', box(516, 100, 658, 480), [588, 300]),
  ]),
  track: room('track', [
    part('track', 'Tracks', box(0, 400, 1024, 576), [520, 430]),
    part('screen', 'Screen', box(494, 0, 1024, 322), [760, 150]),
    part('glass', 'Glass', box(76, 0, 486, 318), [270, 170]),
  ]),
  driveway: room('driveway', [
    part('concrete', 'Driveway', [[336, 260], [718, 260], [1024, 470], [1024, 576], [0, 576], [0, 490]], [500, 430]),
    part('garage', 'Garage door', box(340, 96, 712, 256), [440, 170]),
    part('walk', 'Walkway', [[720, 262], [840, 300], [1024, 330], [1024, 372], [890, 370]], [860, 330]),
  ]),
  siding: room('siding', [
    part('siding', 'Siding', box(0, 126, 1024, 470), [340, 280]),
    part('roof', 'Roof', box(0, 0, 1024, 92), [420, 74]),
    part('window', 'Around windows', box(668, 172, 850, 436), [760, 300]),
  ]),
  deck: room('deck', [
    part('boards', 'Deck', [[250, 352], [880, 352], [1024, 420], [1024, 576], [0, 576], [0, 430]], [520, 460]),
    part('fence', 'Fence', box(222, 212, 880, 350), [600, 280]),
    part('steps', 'Steps and railing', [[0, 170], [106, 170], [222, 260], [222, 380], [110, 422], [0, 400]], [110, 300]),
  ]),
  carpet: room('carpet', [
    part('carpet', 'Carpet', [[200, 100], [720, 170], [1024, 120], [1024, 576], [0, 576], [0, 270], [90, 260]], [600, 420]),
    part('pets', 'Where the dog sleeps', [[0, 130], [100, 42], [226, 90], [226, 210], [90, 266], [0, 210]], [110, 190]),
    part('couch', 'Couch', [[176, 0], [752, 0], [720, 160], [200, 80]], [500, 90]),
  ]),
  couch: room('couch', [
    part('seat', 'Seat cushions', [[104, 300], [920, 300], [920, 390], [104, 390]], [510, 345]),
    part('arms', 'Arms', [[60, 236], [150, 236], [150, 440], [60, 440]], [104, 300]),
    part('pillows', 'Pillows', [[734, 176], [904, 176], [904, 300], [734, 300]], [818, 236]),
  ]),
  stairs: room('stairs', [
    part('steps', 'Steps', [[216, 46], [536, 60], [738, 480], [738, 576], [204, 576]], [440, 330]),
    part('edges', 'Edges', [[200, 46], [226, 46], [220, 576], [196, 576]], [214, 420]),
    part('landing', 'Landing', box(190, 20, 560, 62), [400, 50]),
  ]),
  duct: room('duct', [
    part('main', 'Main duct', [[0, 0], [460, 240], [560, 240], [790, 200], [790, 400], [560, 330], [460, 330], [0, 576]], [300, 300]),
    part('branch', 'Side duct', [[820, 210], [1024, 150], [1024, 470], [820, 390]], [900, 310]),
    part('floor', 'Bottom of the duct', [[470, 330], [560, 330], [900, 576], [100, 576]], [520, 480]),
  ]),
  vent: room('vent', [
    part('louvers', 'Vent cover', box(272, 112, 806, 416), [540, 240]),
    part('wall', 'Dust on the wall', box(200, 60, 268, 460), [236, 260]),
    part('baseboard', 'Baseboard', box(150, 468, 1024, 520), [840, 494]),
  ]),
  dryer: room('dryer', [
    part('hose', 'Dryer hose', [[350, 212], [890, 196], [890, 300], [350, 292]], [600, 250]),
    part('outlet', 'Wall opening', box(800, 188, 908, 306), [856, 246]),
    part('floor', 'Behind the dryer', [[280, 440], [420, 372], [1024, 408], [1024, 576], [100, 576]], [660, 490]),
  ]),
  hood: room('hood', [
    part('filters', 'Filters', [[0, 130], [1024, 130], [1024, 216], [0, 216]], [350, 170]),
    part('canopy', 'Hood', box(0, 0, 1024, 126), [680, 66]),
    part('wall', 'Back wall', box(0, 240, 1024, 390), [820, 310]),
    part('range', 'Cooking line', box(40, 390, 1010, 570), [300, 440]),
  ]),
  plenum: room('plenum', [
    part('duct', 'Up into the duct', [[374, 30], [580, 96], [540, 214], [352, 170]], [466, 130]),
    part('plenum', 'Behind the filters', [[270, 200], [700, 200], [620, 470], [236, 440]], [450, 330]),
    part('filters', 'Filters', [[800, 136], [1024, 190], [1024, 500], [670, 482]], [850, 330]),
  ]),
  fan: room('fan', [
    part('fan', 'Roof fan', [[400, 128], [590, 128], [636, 236], [354, 236]], [490, 180]),
    part('box', 'Grease box', box(560, 284, 650, 338), [606, 310]),
    part('roof', 'Roof around it', [[180, 440], [820, 440], [820, 540], [180, 540]], [420, 500]),
  ]),
}

export const ROOM_AIR: Partial<Record<RoomKey, SceneAir>> = {
  gutter: {
    rain: true,
    spill: [{ line: [[462, 676], [1246, 20]], fall: 640, count: 74, out: 20, thick: 1.5 }],
    run: [{ line: [[1194, 10], [960, 190], [702, 384]], wide: [16, 62, 104] }, { line: [[282, 604], [500, 500], [690, 396]], wide: [120, 112, 92] }],
    drain: [694, 390],
  },
  house: {
    rain: true,
    spill: [{ line: [[140, 112], [1142, 112]], fall: 142, count: 74, out: 0, thick: 0.6, splash: true }, { line: [[84, 310], [1200, 310]], fall: 262, count: 110, out: 0, thick: 0.75, splash: true }],
    pour: [[106, 577], [1168, 580]],
  },
  downspout: {
    rain: true,
    spill: [{ line: [[438, 250], [522, 250]], fall: 330, count: 16, out: -8 }, { line: [[590, 470], [716, 430]], fall: 170, count: 26, out: 30, splash: true }, { line: [[720, 330], [1240, 270]], fall: 210, count: 26, thick: 0.5 }],
    run: [{ line: [[650, 474], [742, 560], [850, 640], [1010, 720]], wide: [58, 70, 84, 130] }],
    pour: [[800, 600], [900, 660]],
  },
  duct: { dust: { from: [560, 290, 160, 120], tunnel: true } },
  vent: { dust: { from: [360, 160, 610, 330] } },
  dryer: { dust: { from: [430, 270, 660, 90] } },
  hood: { drip: [{ line: [[60, 272], [1230, 272]], count: 26, floor: 500 }] },
  plenum: { drip: [{ line: [[320, 60], [900, 150]], count: 8, floor: 560 }, { line: [[40, 556], [240, 566]], count: 6, floor: 720 }, { line: [[290, 580], [1240, 640]], count: 16, floor: 720 }] },
  fan: { drip: [{ line: [[708, 418], [800, 418]], count: 7, floor: 580 }, { line: [[450, 292], [780, 292]], count: 9, floor: 460 }] },
}

/** The gutters and downspouts of the house, for trying a color on them. */
export const GUTTER_SHAPE = 'M133 98H1148V108L1140 122H140L133 108ZM78 297H1205V307L1197 316H86L78 307ZM168 112H176L187 130V256H174V136ZM1113 112H1104L1096 130V256H1108V136ZM117 310H127L134 330V342H126ZM1161 310H1151L1144 330V342H1152ZM121 536H131V562L106 576V568L121 556ZM1148 536H1157V560L1166 572V578L1148 566Z'

export const ROOM_NAMES: Record<RoomKey, string> = {
  kitchen: 'Kitchen', bathroom: 'Bathroom', living: 'Living room', office: 'Office',
  gutter: 'Gutter', house: 'Whole house', downspout: 'Downspout', picture: 'At home', storefront: 'Storefront', track: 'Tracks and screens',
  driveway: 'Driveway', siding: 'Siding', deck: 'Deck and fence', carpet: 'Carpet', couch: 'Couch', stairs: 'Stairs',
  duct: 'Inside the duct', vent: 'Vent', dryer: 'Dryer vent', hood: 'Hood', plenum: 'Behind the filters', fan: 'Roof fan',
}
