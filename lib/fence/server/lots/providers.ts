import type { GeoPoint } from '../../geo'
import type { Source } from '../../property'
import { askJson, BadAnswer, Busy, type Fetch } from '../ask'
import { inHillsborough } from './county'
import { LOT_FIXTURES } from './fixtures'
import { readShapes, type Shape } from './shapes'

/** Where lot outlines come from. Only geometry ever leaves a provider: no owner, no value, no parcel number. */
export interface LotProvider {
  id: 'hillsborough' | 'regrid' | 'fixture'
  /** 'border' means: ask, but don't trust an empty answer. */
  covers(at: GeoPoint): 'yes' | 'border' | 'no'
  source(): Source
  /** Every record within a foot of the point. */
  at(point: GeoPoint, signal: AbortSignal): Promise<Shape[]>
  /** Whether any lot is a few steps away, which tells a street from open water or wild land. Null when it can't say. */
  nearby(point: GeoPoint, signal: AbortSignal): Promise<boolean | null>
}

/**
 * Hillsborough County Property Appraiser, public parcel layer. The county's own map server from the first plan does not
 * answer from outside. The point goes in the body of the request, so it is in no address and in no access log of ours.
 */
const HCPA = 'https://services.arcgis.com/apTfC6SUmnNfnxuF/arcgis/rest/services/HCPA_Parcels_Daily/FeatureServer/0/query'

export function hillsborough(send: Fetch = fetch): LotProvider {
  const query = (point: GeoPoint, signal: AbortSignal, more: Record<string, string>) => askJson(send, HCPA, {
    method: 'POST', signal,
    body: new URLSearchParams({ geometry: `${point.longitude},${point.latitude}`, inSR: '4326', geometryType: 'esriGeometryPoint', spatialRel: 'esriSpatialRelIntersects', units: 'esriSRUnit_Foot', ...more }),
  })
  return {
    id: 'hillsborough',
    covers: inHillsborough,
    source: () => ({ name: 'Hillsborough County Property Appraiser', note: 'Approximate parcel line, not a survey.', url: 'https://www.hcpafl.org/', date: new Date().toISOString().slice(0, 10) }),
    async at(point, signal) {
      // An empty field list keeps every attribute out of the answer.
      const shape = { distance: '1', returnGeometry: 'true', outSR: '4326', outFields: '', resultRecordCount: '12' }
      const read = async (f: string) => readShapes(await query(point, signal, { ...shape, f }))
      try { return await read('geojson') } catch (error) {
        if (!(error instanceof BadAnswer)) throw error
        return read('json')
      }
    },
    async nearby(point, signal) {
      const answer = await query(point, signal, { distance: '80', returnCountOnly: 'true', f: 'json' }) as { count?: unknown }
      return typeof answer?.count === 'number' ? answer.count > 0 : null
    },
  }
}

/**
 * Regrid, for other counties and with an account of the owner. Written from their public documentation and never run
 * against the real service. Their records carry owner names; `readShapes` drops them before anything else sees them.
 */
export function regrid(token: string, send: Fetch = fetch): LotProvider {
  const query = async (point: GeoPoint, signal: AbortSignal, meters: string, limit: string) => {
    const answer = await askJson(send, `https://app.regrid.com/api/v2/parcels/point?${new URLSearchParams({ lat: String(point.latitude), lon: String(point.longitude), radius: meters, limit, return_geometry: 'true', return_custom: 'false', token })}`, { signal })
    return readShapes((answer as { parcels?: unknown })?.parcels ?? answer)
  }
  return {
    id: 'regrid',
    covers: ({ longitude, latitude }) => (longitude > -180 && longitude < -64 && latitude > 17 && latitude < 72 ? 'yes' : 'no'),
    source: () => ({ name: 'Regrid', note: 'Approximate parcel line, not a survey.', url: 'https://regrid.com/', date: new Date().toISOString().slice(0, 10) }),
    at: (point, signal) => query(point, signal, '0.3', '5'),
    // Every record costs money there, so an empty answer stays an empty answer.
    nearby: async () => null,
  }
}

/** Made-up lots at made-up spots in the middle of Tampa Bay. For tests and local work only. */
export const fixture = (): LotProvider => {
  const near = (point: GeoPoint) => LOT_FIXTURES.find((item) => Math.abs(item.at.longitude - point.longitude) < 0.002 && Math.abs(item.at.latitude - point.latitude) < 0.002)
  return {
    id: 'fixture',
    covers: (point) => (near(point) ? 'yes' : 'no'),
    source: () => ({ name: 'Invented test lot', note: 'Made up. No real address.' }),
    at: async (point) => { const item = near(point); if (item?.fails) throw new Busy('fixture'); return readShapes(item?.answer) },
    nearby: async (point) => near(point)?.name !== 'nothing around',
  }
}

/** The source this server may use, or null. Each one has to be switched on by name. */
export function chosenProvider(env: Record<string, string | undefined> = process.env): LotProvider | null {
  switch (env.FENCE_LOTS) {
    case 'hillsborough': return hillsborough()
    case 'regrid': return env.FENCE_REGRID_TOKEN ? regrid(env.FENCE_REGRID_TOKEN) : null
    case 'fixture': return env.NODE_ENV === 'production' ? null : fixture()
    default: return null
  }
}
