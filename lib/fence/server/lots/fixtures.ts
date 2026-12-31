import { localPlane, type GeoPoint } from '../../geo'

/**
 * Invented lots, answered in the shape a county service uses. Their spots lie in open water, so none of them can be
 * mistaken for somebody's home. A fixture shows that our code works. It says nothing about any real county.
 */
export interface LotFixture { name: string; at: GeoPoint; answer?: unknown; fails?: boolean }

const START: GeoPoint = { longitude: -82.52, latitude: 27.72 }
type Rings = number[][][]

function fixture(name: string, index: number, records: Rings[][]): LotFixture {
  const at = { longitude: START.longitude + index * 0.01, latitude: START.latitude }
  const plane = localPlane(at)
  const ring = (points: number[][]) => [...points, points[0]].map(([eastFt, northFt]) => { const geo = plane.toGeo({ eastFt, northFt }); return [geo.longitude, geo.latitude] })
  return { name, at, answer: { type: 'FeatureCollection', features: records.map((parts) => ({ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: parts.map((rings) => rings.map(ring)) } })) } }
}

/** Feet around the asked spot, which is the middle of the yard unless the name says otherwise. */
const box = (west: number, south: number, east: number, north: number) => [[west, south], [east, south], [east, north], [west, north]]
const spun = (points: number[][], degrees: number) => { const a = (degrees * Math.PI) / 180; return points.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]) }
const plain = box(-40, -61, 40, 61)

export const LOT_FIXTURES: LotFixture[] = [
  fixture('plain', 0, [[[plain]]]),
  fixture('rotated', 1, [[[spun(plain, 27)]]]),
  fixture('flag', 2, [[[[[-50, -165], [-30, -165], [-30, -55], [50, -55], [50, 45], [-50, 45]]]]]),
  fixture('corner', 3, [[[[[-48, -60], [22, -60], [32, -57], [40, -51], [46, -42], [48, -32], [48, 60], [-48, 60]]]]]),
  fixture('condo stack', 4, Array.from({ length: 6 }, () => [[box(-90, -70, 90, 70)]])),
  fixture('hole', 5, [[[box(-60, -80, 60, 60), box(10, 10, 40, 40)]]]),
  fixture('two parts', 6, [[[box(-40, -60, 40, 60)], [box(80, -60, 140, 60)]]]),
  fixture('on the shared line', 7, [[[box(-80, -60, 0.2, 60)]], [[box(0.2, -60, 80, 60)]]]),
  fixture('on the street line', 8, [[[box(-40, 0.3, 40, 120)]]]),
  fixture('street', 9, []),
  { ...fixture('nothing around', 10, []) },
  { ...fixture('service down', 11, []), fails: true },
]
export const fixtureLot = (name: string) => LOT_FIXTURES.find((item) => item.name === name)!
