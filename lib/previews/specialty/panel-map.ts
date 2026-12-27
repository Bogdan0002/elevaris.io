// Turns the panel and glass names used by the shops into shapes on the vehicle pictures in parts-map.

import { PARTS_SCENES, outline, type PartsVehicle } from './parts-map'

export type PanelView = 'driver' | 'front' | 'passenger' | 'rear'
export type PanelMode = 'body' | 'glass'

export const PANEL_VIEWS: Array<{ id: PanelView; label: string; short: string }> = [
  { id: 'driver', label: 'Driver side', short: 'Driver' },
  { id: 'front', label: 'Front', short: 'Front' },
  { id: 'passenger', label: 'Passenger side', short: 'Passenger' },
  { id: 'rear', label: 'Rear', short: 'Rear' },
]

/** Panel ids are part of the saved requests, so keep them as they are. */
export const BODY_PANELS: Array<{ id: string; label: string }> = [
  { id: 'front-bumper', label: 'Front bumper' },
  { id: 'hood', label: 'Hood' },
  { id: 'fl-fender', label: 'Front left fender' },
  { id: 'fr-fender', label: 'Front right fender' },
  { id: 'fl-door', label: 'Front left door' },
  { id: 'fr-door', label: 'Front right door' },
  { id: 'rl-door', label: 'Rear left door' },
  { id: 'rr-door', label: 'Rear right door' },
  { id: 'roof', label: 'Roof' },
  { id: 'rl-quarter', label: 'Left quarter panel' },
  { id: 'rr-quarter', label: 'Right quarter panel' },
  { id: 'trunk', label: 'Trunk / tailgate' },
  { id: 'rear-bumper', label: 'Rear bumper' },
]
export const PANEL_LABELS: Record<string, string> = Object.fromEntries(BODY_PANELS.map((panel) => [panel.id, panel.label]))

const PARTS: Record<PanelMode, Record<string, string[]>> = {
  body: {
    'front-bumper': ['front-bumper'], hood: ['hood'], 'fl-fender': ['fender-l'], 'fr-fender': ['fender-r'],
    'fl-door': ['door-fl'], 'fr-door': ['door-fr'], 'rl-door': ['door-rl'], 'rr-door': ['door-rr'], roof: ['roof'],
    'rl-quarter': ['quarter-l', 'bed-l'], 'rr-quarter': ['quarter-r', 'bed-r'], trunk: ['trunk', 'tailgate'], 'rear-bumper': ['rear-bumper'],
  },
  glass: {
    windshield: ['windshield'], rear: ['rear-glass'], roof: ['roof'],
    'front-left': ['glass-fl'], 'front-right': ['glass-fr'], 'rear-left': ['glass-rl'], 'rear-right': ['glass-rr'],
  },
}

export interface PanelShape {
  id: string
  d: string
  center: [number, number]
  /** Extra round tap area for thin or small parts. */
  hit?: number
}

const side = (front: string, rear: string, roof: string, centers: [number, number][]) => ({ front, rear, roof, centers })
const SIDE_EXTRAS: Record<PartsVehicle, ReturnType<typeof side>> = {
  car: side(
    outline([[316, 247], [345, 226], [390, 196], [430, 177], [482, 168], [553, 164], [541, 238], [430, 243]]),
    outline([[560, 165], [640, 167], [690, 177], [735, 200], [771, 220], [706, 229], [548, 237]]),
    outline([[430, 172], [470, 160], [560, 154], [660, 155], [715, 164], [768, 181], [730, 189], [690, 172], [640, 164], [557, 161], [480, 166], [438, 178]]),
    [[446, 208], [650, 200], [590, 158]],
  ),
  truck: side(
    outline([[303, 234], [322, 212], [365, 178], [398, 160], [470, 154], [466, 228], [390, 231]]),
    outline([[487, 153], [605, 153], [618, 168], [622, 221], [600, 225], [484, 228]]),
    outline([[380, 163], [402, 152], [480, 143], [600, 140], [641, 143], [653, 164], [636, 160], [612, 147], [485, 148], [402, 158]]),
    [[400, 200], [553, 190], [520, 144]],
  ),
}

/** The shapes that can be tapped in one view, limited to the ids a shop uses. */
export function panelShapes(mode: PanelMode, vehicle: PartsVehicle, view: PanelView, ids: string[]): PanelShape[] {
  const scene = PARTS_SCENES[vehicle][view]
  const extra = SIDE_EXTRAS[vehicle]
  const letter = view === 'passenger' ? 'r' : 'l'
  const extras: Record<string, Omit<PanelShape, 'id'>> = view === 'driver' || view === 'passenger'
    ? {
        [`glass-f${letter}`]: { d: extra.front, center: extra.centers[0] },
        [`glass-r${letter}`]: { d: extra.rear, center: extra.centers[1] },
        roof: { d: extra.roof, center: extra.centers[2], hit: 30 },
      }
    : {}
  // Big parts first, so small ones on top of them can still be tapped.
  return ids.flatMap((id) => (PARTS[mode][id] || []).flatMap((key) => {
    if (extras[key]) return [{ id, ...extras[key] }]
    const part = scene.parts.find((item) => item.key === key)
    return part ? [{ id, d: part.d, center: part.center, hit: part.hit }] : []
  }))
}

/** The current view when the panel is in it, otherwise the first one that shows it. */
export function viewForPanel(mode: PanelMode, vehicle: PartsVehicle, id: string, current: PanelView): PanelView {
  const shows = (view: PanelView) => panelShapes(mode, vehicle, view, [id]).length > 0
  // The front and rear only show a sliver of these, so the side is the better place to look.
  const best = /fender|door|quarter|left|right/.test(id) ? (/^(fl|rl)|left$/.test(id) ? 'driver' : 'passenger') : undefined
  if (shows(current)) return current
  if (best && shows(best)) return best
  return (['front', 'driver', 'rear', 'passenger'] as PanelView[]).find(shows) || current
}
