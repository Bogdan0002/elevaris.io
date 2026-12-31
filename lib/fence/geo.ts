/**
 * Longitude and latitude to feet east and north, on a flat plane touching the earth at one fixed origin (WGS84).
 * Over a yard this is good to well under an inch. The origin is chosen once per property and never moves with point A.
 */
const FT = 0.3048
const A = 6378137
const E2 = 6.69437999014e-3

export interface GeoPoint {
  longitude: number
  latitude: number
}

export function localPlane(origin: GeoPoint) {
  const radians = Math.PI / 180
  const s = Math.sin(origin.latitude * radians)
  const w = Math.sqrt(1 - E2 * s * s)
  const eastPerDegree = ((A / w) * Math.cos(origin.latitude * radians) * radians) / FT
  const northPerDegree = ((A * (1 - E2)) / (w * w * w)) * radians / FT
  return {
    origin,
    toFeet: (at: GeoPoint) => ({ eastFt: (at.longitude - origin.longitude) * eastPerDegree, northFt: (at.latitude - origin.latitude) * northPerDegree }),
    toGeo: (at: { eastFt: number; northFt: number }): GeoPoint => ({ longitude: origin.longitude + at.eastFt / eastPerDegree, latitude: origin.latitude + at.northFt / northPerDegree }),
  }
}

/** Web map zoom (512 px tiles) that shows this many pixels per foot at a latitude, and back. */
const pixelsPerFoot = (latitude: number) => (512 / (2 * Math.PI * A * Math.cos((latitude * Math.PI) / 180))) * FT
export const zoomForScale = (scale: number, latitude: number) => Math.log2(scale / pixelsPerFoot(latitude))
export const scaleForZoom = (zoom: number, latitude: number) => pixelsPerFoot(latitude) * 2 ** zoom
