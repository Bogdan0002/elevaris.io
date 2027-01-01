import type { GeoPoint } from '../geo'
import type { Pose } from '../placement'
import type { XY } from '../route'

/**
 * What we need from whoever supplies the map, split so each piece can come from someone else. Everything is in feet from
 * a fixed spot on the property. Nothing of a provider's own ever reaches the project, the price or a request.
 */

/** 1. Finds a place from what someone types. Only a position comes back, never a boundary. */
export interface AddressSearch { mount(box: HTMLElement, on: { pick: (at: GeoPoint) => void; fail: (why: MapTrouble) => void }): () => void }

/** 2. The view straight down. */
export interface GroundView { show(line: GroundLine): void; look(at: XY, spanFt: number): void; dispose(): void }
export interface GroundLine { walls: { from: XY; to: XY }[]; gates: { from: XY; to: XY }[]; color: string }

/** 3. The view of the real surroundings in 3D. */
export interface WorldView {
  /** 4. Our pieces in it. */
  place(models: PlacedModels): void
  /** 5. A plain line for when pieces can't be shown. */
  outline(line: GroundLine & { heightFt: number }): void
  /** 6. Presses down what the provider's picture shows along the line, like an old fence. */
  clear(areas: XY[][]): void
  /** Darkens the ground at the foot of the fence. The provider's light throws no shadows. */
  shade(areas: XY[][]): void
  /** 7. The camera. */
  fly(to: Camera, ms: number): void
  heading(): number
  dispose(): void
}

/** 8. Counts what costs money, so a day can't run away. */
export type MapUse = 'map-2d' | 'map-3d' | 'address-session'
export interface UsageMeter { left(use: MapUse): number; spend(use: MapUse): boolean; today(): Record<MapUse, number> }

/** 9. Why it doesn't work, in our own words. */
export type MapTrouble = 'no-key' | 'refused' | 'quota' | 'offline' | 'no-3d'

export interface MapProvider {
  name: string
  search: AddressSearch
  ground(box: HTMLElement, origin: GeoPoint, on: ViewEvents): Promise<GroundView>
  world(box: HTMLElement, origin: GeoPoint, first: Camera, on: ViewEvents): Promise<WorldView>
}
export interface ViewEvents { ready: () => void; tap?: (at: XY) => void; fail: (why: MapTrouble) => void }

/** One piece of fence: which file, where, and its turn, counterclockwise from east. It stands on whatever ground is there. */
export interface ModelPlace { key: string; at: XY; turn: number }
export interface PlacedModels { files: Map<string, Uint8Array>; places: ModelPlace[] }

/** Looks at a spot `up` feet above the ground from `range` feet away. `tilt` 0 is straight down. */
export interface Camera { at: XY; up: number; range: number; tilt: number; heading: number }
export type CameraId = 'satellite' | 'aerial' | 'angled' | 'detail' | 'yard'
export type { Pose }