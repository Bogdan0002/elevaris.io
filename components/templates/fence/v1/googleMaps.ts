import { localPlane, type GeoPoint } from '@/lib/fence/geo'
import type { Camera, GroundLine, MapProvider, PlacedModels, ViewEvents } from '@/lib/fence/map/types'
import type { XY } from '@/lib/fence/route'
import { loadMaps, refused } from './GoogleGround'

/**
 * The only file that turns our fence into Google's elements. Google draws its own surroundings in its own element. We
 * only add pieces to it and read nothing back but where someone tapped.
 */

const METERS = 0.3048
type LatLng = { lat: number; lng: number }
type Made = new (options: Record<string, unknown>) => HTMLElement
type Element3D = HTMLElement & { heading?: number; flyCameraTo(options: { endCamera: Record<string, unknown>; durationMillis: number }): void }
type Model = HTMLElement & { position: unknown; orientation: unknown; src: unknown }
interface Library3D { Map3DElement: new (options: Record<string, unknown>) => Element3D; Model3DElement: Made; Polyline3DElement: Made; Polygon3DElement: Made; FlattenerElement?: Made }
interface Shape { setMap(map: unknown): void }
interface Map2D { fitBounds(bounds: Record<string, number>, padding?: number): void; addListener(name: string, done: (event: { latLng?: { lat(): number; lng(): number } }) => void): void }
interface Library2D { Map: new (box: HTMLElement, options: Record<string, unknown>) => Map2D; Polyline: new (options: Record<string, unknown>) => Shape }
interface LibraryPlaces { BasicPlaceAutocompleteElement: Made; Place: new (options: { id: string }) => { location?: { lat(): number; lng(): number } | null; fetchFields(options: { fields: string[] }): Promise<unknown> } }

export function googleMaps(key: string): MapProvider {
  const library = async <T,>(name: string) => (await loadMaps(key) as unknown as { importLibrary(name: string): Promise<T> }).importLibrary(name)

  /** Tells once, and never after the view is gone. */
  function watch({ fail }: Pick<ViewEvents, 'fail'>, wait: number) {
    let over = false
    const end = () => { over = true; clearTimeout(late); refused.delete(no) }
    const tell = (why: Parameters<typeof fail>[0]) => { if (!over) { end(); fail(why) } }
    const no = () => tell('refused')
    const late = window.setTimeout(() => tell('offline'), wait)
    refused.add(no)
    return { tell, end, seen: () => clearTimeout(late), over: () => over }
  }

  return {
    name: 'Google Maps',

    search: {
      mount(box, { pick, fail }) {
        const guard = watch({ fail }, 12_000)
        library<LibraryPlaces>('places').then(({ BasicPlaceAutocompleteElement, Place }) => {
          if (guard.over()) return
          guard.seen()
          const field = new BasicPlaceAutocompleteElement({ includedRegionCodes: ['us'], includedPrimaryTypes: ['street_address', 'premise', 'subpremise', 'route'] })
          field.setAttribute('aria-label', 'Your address')
          let turn = 0
          field.addEventListener('gmp-select', async (event) => {
            const id = (event as Event & { place?: { id?: string } }).place?.id
            const mine = ++turn
            if (!id) return
            try {
              const place = new Place({ id })
              // Only the position. No name, no photo, no owner.
              await place.fetchFields({ fields: ['location'] })
              if (guard.over() || mine !== turn || !place.location) return
              pick({ latitude: place.location.lat(), longitude: place.location.lng() })
            } catch { guard.tell('quota') }
          })
          field.addEventListener('gmp-error', () => guard.tell('refused'))
          box.replaceChildren(field)
        }).catch(() => guard.tell('offline'))
        return () => { guard.end(); box.replaceChildren() }
      },
    },

    async ground(box, origin, on) {
      const plane = localPlane(origin)
      const geo = (at: XY): LatLng => { const { latitude: lat, longitude: lng } = plane.toGeo(at); return { lat, lng } }
      const guard = watch(on, 15_000)
      const { Map, Polyline } = await library<Library2D>('maps')
      const map = new Map(box, {
        center: geo({ eastFt: 0, northFt: 0 }), zoom: 20, mapTypeId: 'satellite', tilt: 0, gestureHandling: 'greedy', isFractionalZoomEnabled: true,
        disableDefaultUI: true, zoomControl: false, clickableIcons: false, keyboardShortcuts: false, backgroundColor: '#5d6b52',
      })
      let first = true
      map.addListener('tilesloaded', () => { guard.seen(); if (first && !guard.over()) { first = false; on.ready() } })
      map.addListener('click', ({ latLng }) => { if (latLng) on.tap?.(plane.toFeet({ latitude: latLng.lat(), longitude: latLng.lng() })) })
      let shapes: Shape[] = []
      return {
        show({ walls, gates, color }) {
          shapes.forEach((shape) => shape.setMap(null))
          const line = (from: XY, to: XY, strokeColor: string, strokeWeight: number, zIndex: number) => new Polyline({ map, path: [geo(from), geo(to)], strokeColor, strokeWeight, zIndex, clickable: false })
          shapes = [
            ...walls.map(({ from, to }) => line(from, to, '#10231f', 8, 1)), ...walls.map(({ from, to }) => line(from, to, color, 4.5, 2)),
            ...gates.map(({ from, to }) => line(from, to, '#ffb648', 4.5, 2)),
          ]
        },
        look(at, spanFt) {
          const [low, high] = [geo({ eastFt: at.eastFt - spanFt / 2, northFt: at.northFt - spanFt / 2 }), geo({ eastFt: at.eastFt + spanFt / 2, northFt: at.northFt + spanFt / 2 })]
          map.fitBounds({ west: low.lng, south: low.lat, east: high.lng, north: high.lat }, 0)
        },
        dispose() { guard.end(); box.replaceChildren() },
      }
    },

    async world(box, origin, first, on) {
      const plane = localPlane(origin)
      const geo = (at: XY, up = 0) => { const { latitude: lat, longitude: lng } = plane.toGeo(at); return { lat, lng, altitude: up * METERS } }
      const guard = watch(on, 25_000)
      const lib = await library<Library3D>('maps3d')
      const view = ({ at, up, range, tilt, heading }: Camera) => ({ center: geo(at, up), altitudeMode: 'RELATIVE_TO_GROUND', range: range * METERS, tilt, heading, roll: 0 })
      const start = view(first)
      const small = Math.min(window.innerWidth, window.innerHeight) < 700
      const map = new lib.Map3DElement({
        mode: 'SATELLITE', center: start.center, range: start.range, tilt: start.tilt, heading: start.heading, gestureHandling: 'GREEDY', defaultUIHidden: true,
        description: 'The surroundings in 3D with your fence', ...(small ? { qualityMode: 'PERFORMANCE' } : {}),
      })
      map.style.cssText = 'display:block;width:100%;height:100%'
      let seen = false
      let wanted = first
      map.addEventListener('gmp-error', () => guard.tell('no-3d'))
      map.addEventListener('gmp-click', (event) => {
        const { position } = event as Event & { position?: LatLng }
        if (position) on.tap?.(plane.toFeet({ latitude: position.lat, longitude: position.lng }))
      })
      map.addEventListener('gmp-steadychange', (event) => {
        if (seen || guard.over() || !(event as Event & { isSteady?: boolean }).isSteady) return
        seen = true
        guard.seen()
        // Only now the height of the ground is known, which is what the camera is measured from.
        map.flyCameraTo({ endCamera: view(wanted), durationMillis: 0 })
        on.ready()
      })
      box.replaceChildren(map)

      let shown: { element: Model; key: string }[] = []
      let lines: HTMLElement[] = []
      let flat: HTMLElement[] = []
      let dark: HTMLElement[] = []
      // Google's viewer reads data: addresses. blob: ones fail without a word.
      const sources = new WeakMap<Uint8Array, string>()
      const sourceOf = (file: Uint8Array) => {
        let source = sources.get(file)
        if (!source) sources.set(file, (source = `data:model/gltf-binary;base64,${base64(file)}`))
        return source
      }
      return {
        place({ files, places }: PlacedModels) {
          const spare = [...shown]
          const fresh: HTMLElement[] = []
          shown = places.map(({ key: file, at, turn }) => {
            const [position, orientation] = [geo(at), { heading: (360 - turn) % 360, tilt: 270, roll: 0 }]
            const i = spare.findIndex((item) => item.key === file)
            if (i >= 0) {
              const [kept] = spare.splice(i, 1)
              kept.element.position = position
              kept.element.orientation = orientation
              return kept
            }
            const element = new lib.Model3DElement({ src: sourceOf(files.get(file)!), position, orientation, altitudeMode: 'CLAMP_TO_GROUND' }) as Model
            fresh.push(element)
            return { element, key: file }
          })
          map.append(...fresh)
          // The old fence stays until the new one had time to appear.
          if (spare.length) window.setTimeout(() => spare.forEach(({ element }) => element.remove()), fresh.length ? 350 : 0)
        },
        outline({ walls, gates, color, heightFt }: GroundLine & { heightFt: number }) {
          lines.forEach((item) => item.remove())
          // A narrow strip pulled down to the ground is a wall with a color of its own. A line pulled down is black glass.
          const wall = (from: XY, to: XY, fillColor: string, up: number) => {
            const long = Math.hypot(to.eastFt - from.eastFt, to.northFt - from.northFt) || 1
            const [e, n] = [(-(to.northFt - from.northFt) / long) * 0.2, ((to.eastFt - from.eastFt) / long) * 0.2]
            const at = (spot: XY, side: number) => geo({ eastFt: spot.eastFt + e * side, northFt: spot.northFt + n * side }, up)
            return new lib.Polygon3DElement({ path: [at(from, 1), at(to, 1), at(to, -1), at(from, -1)], altitudeMode: 'RELATIVE_TO_GROUND', extruded: true, fillColor, strokeColor: '#10231f', strokeWidth: 1 })
          }
          lines = [...walls.map(({ from, to }) => wall(from, to, color, heightFt)), ...gates.map(({ from, to }) => wall(from, to, '#ffb648', 0.3))]
          map.append(...lines)
        },
        clear(areas) {
          flat.forEach((item) => item.remove())
          const { FlattenerElement } = lib
          flat = FlattenerElement ? areas.map((area) => new FlattenerElement({ path: area.map((at) => geo(at)) })) : []
          map.append(...flat)
        },
        shade(areas) {
          const next = areas.map((area) => new lib.Polygon3DElement({ path: area.map((at) => geo(at)), altitudeMode: 'CLAMP_TO_GROUND', fillColor: 'rgba(8,16,10,.3)', strokeColor: 'rgba(8,16,10,0)', strokeWidth: 0 }))
          map.append(...next)
          dark.forEach((item) => item.remove())
          dark = next
        },
        fly(to, ms) { wanted = to; if (seen) map.flyCameraTo({ endCamera: view(to), durationMillis: ms }) },
        heading: () => map.heading ?? 0,
        // Out of the page it gives its graphics memory back.
        dispose() { guard.end(); box.replaceChildren() },
      }
    },
  }
}

function base64(bytes: Uint8Array) {
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...Array.from(bytes.subarray(i, i + 0x8000)))
  return btoa(text)
}