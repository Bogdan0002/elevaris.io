import { localPlane, type GeoPoint } from '../../geo'
import { insideRing, ringDistance } from '../../suggest'

/**
 * Hillsborough County, Florida, in about 30 corners. Simplified from the U.S. Census Bureau's TIGERweb county outline
 * (GEOID 12057, public domain, read on December 31, 2026). It includes the water. The real border can be about 500 ft
 * off this line, so a point near it is asked about and then judged by the answer.
 */
const OUTLINE: [number, number][] = [
  [-82.3849, 27.6464], [-82.0542, 27.6466], [-82.0562, 28.1717], [-82.4324, 28.1711], [-82.6513, 28.1734], [-82.6477, 27.9544], [-82.6195, 27.9487], [-82.601, 27.9401], [-82.587, 27.9284], [-82.5788, 27.9104],
  [-82.5726, 27.8823], [-82.5615, 27.787], [-82.5633, 27.7503], [-82.5726, 27.7156], [-82.5884, 27.6902], [-82.6269, 27.6494], [-82.6968, 27.649], [-82.6967, 27.6388], [-82.7026, 27.6258], [-82.7348, 27.6105],
  [-82.7386, 27.6133], [-82.7458, 27.6488], [-82.924, 27.6477], [-82.9346, 27.6039], [-82.9329, 27.562], [-82.9242, 27.5308], [-82.7496, 27.5657], [-82.5556, 27.6456],
]
const BORDER_FT = 1000

export function inHillsborough(at: GeoPoint): 'yes' | 'border' | 'no' {
  const plane = localPlane(at)
  const ring = OUTLINE.map(([longitude, latitude]) => plane.toFeet({ longitude, latitude }))
  const here = { eastFt: 0, northFt: 0 }
  if (ringDistance(ring, here) <= BORDER_FT) return 'border'
  return insideRing(ring, here) ? 'yes' : 'no'
}
