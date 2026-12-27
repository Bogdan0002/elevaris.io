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
}

export const ROOM_NAMES: Record<RoomKey, string> = { kitchen: 'Kitchen', bathroom: 'Bathroom', living: 'Living room', office: 'Office' }
