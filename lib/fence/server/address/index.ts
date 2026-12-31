import { COUNTY_SOURCE, rank, searchAddresses, type AddressMatch, type AddressSource, type SearchOptions } from './county'
import { readAddress } from './normalize'
import { PARCEL_SOURCE, searchParcels } from './parcels'

/**
 * Asks every source this server may use at the same time. The lots of the Property Appraiser need the same written
 * permission as the lot lookup, so they hang on the same switch.
 */
export async function findAddresses(query: string, options: SearchOptions = {}, env: Record<string, string | undefined> = process.env): Promise<{ matches: AddressMatch[]; sources: AddressSource[] }> {
  const asked = readAddress(query)
  if (!asked) return { matches: [], sources: [COUNTY_SOURCE] }
  const asks = [{ source: COUNTY_SOURCE, search: searchAddresses }, ...(env.FENCE_LOTS === 'hillsborough' ? [{ source: PARCEL_SOURCE, search: searchParcels }] : [])]
  const answers = await Promise.allSettled(asks.map(({ search }) => search(query, options)))
  const found = answers.map((answer) => (answer.status === 'fulfilled' ? answer.value : []))
  // Address points come first and win a tie, because they mark the house and not just the lot.
  const matches = rank(found.flat(), asked)
  // With one source away, nothing found doesn't mean that there is no such address.
  const failed = answers.find((answer): answer is PromiseRejectedResult => answer.status === 'rejected')
  if (failed && !matches.length) throw failed.reason
  const used = matches.length ? asks.filter((_, i) => found[i].some((match) => matches.includes(match))) : asks
  return { matches, sources: used.map(({ source }) => source) }
}
