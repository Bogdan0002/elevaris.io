// Asks the real county, so run it by hand and rarely. Public buildings only, never a private home.
//   npx -y tsx scripts/fence-address-check.mjs          libraries in the county, 9 requests
//   npx -y tsx scripts/fence-address-check.mjs city     City of Tampa, about 9 requests; 'city museum' asks for one building
import { findAddresses } from '../lib/fence/server/address/index.ts'
import { searchAddresses } from '../lib/fence/server/address/county.ts'
import { searchParcels } from '../lib/fence/server/address/parcels.ts'
import { findLot } from '../lib/fence/server/lots/index.ts'
import { hillsborough } from '../lib/fence/server/lots/providers.ts'

const SERVICES = 'https://services.arcgis.com/apTfC6SUmnNfnxuF/arcgis/rest/services'
const LIBRARIES = ['17808 Wayne Road, Odessa, FL', '2902 bearss avenue', '26 Dickman Drive Southeast, Ruskin FL 33570']
// Typed the way people do: direction on the wrong side, missing, or written out.
const CITY = [['County center', '601 Kennedy Blvd E, Tampa'], ['Old City Hall', '315 kennedy blvd'], ['John F. Germany Library', '900 North Ashley Drive, Tampa, FL 33602'], ['Tampa Museum of Art', '120 W Gasparilla Plaza']]

let asked = 0
const real = globalThis.fetch
globalThis.fetch = (...rest) => { asked++; return real(...rest) }
let failed = false
const timed = async (work) => { const started = performance.now(); return [await work, Math.round(performance.now() - started)] }

async function folios(layer, more) {
  const response = await fetch(`${SERVICES}/${layer}/FeatureServer/0/query`, { method: 'POST', body: new URLSearchParams({ f: 'json', outFields: 'FOLIO', returnGeometry: 'false', ...more }) })
  const { features = [] } = await response.json()
  return features.map(({ attributes }) => attributes.FOLIO)
}
const digits = (folio) => String(folio).replace(/\D/g, '').replace(/^0+/, '')

async function libraries() {
  for (const query of LIBRARIES) {
    const [[match], ms] = await timed(searchAddresses(query))
    if (!match) { console.log(`${query}: nothing found, ${ms} ms`); failed = true; continue }
    const [point] = await folios('Site_Address_Point', { objectIds: match.id })
    const parcels = await folios('HCPA_Parcels_Daily', { geometry: `${match.longitude},${match.latitude}`, geometryType: 'esriGeometryPoint', inSR: '4326', spatialRel: 'esriSpatialRelIntersects' })
    const same = parcels.some((folio) => digits(folio) === digits(point))
    failed ||= !same
    console.log(`${query} -> ${match.line}, ${match.city} ${match.zip}, ${ms} ms; FOLIO ${same ? 'same' : 'DIFFERENT'}`)
  }
}

async function city() {
  for (const [i, [name, query]] of CITY.entries()) {
    if (process.argv[3] && !name.toLowerCase().includes(process.argv[3])) continue
    // The first one goes through both sources, the others only through the lots, to ask the county less.
    const [{ matches, sources }, ms] = await timed(i ? searchParcels(query).then((matches) => ({ matches, sources: [{ name: 'lots only' }] })) : findAddresses(query, {}, { FENCE_LOTS: 'hillsborough' }))
    const [match] = matches
    if (!match) { console.log(`${name}, "${query}": nothing found, ${ms} ms`); failed = true; continue }
    const [lot, lotMs] = await timed(findLot(match, { provider: hillsborough() }))
    failed ||= !['found', 'several', 'unusual'].includes(lot.status)
    console.log(`${name}, "${query}" -> ${match.line}, ${match.city} ${match.zip} (${matches.length} in all, ${sources.map((source) => source.name).join(' and ')}), ${ms} ms; lot: ${lot.status}, ${lotMs} ms`)
  }
}

await (process.argv[2] === 'city' ? city() : libraries())
console.log(`${asked} requests`)
process.exitCode = failed ? 1 : 0
