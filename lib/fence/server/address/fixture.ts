import { fixtureLot } from '../lots/fixtures'
import { rank, type AddressMatch, type AddressSource } from './county'
import { readAddress } from './normalize'

/** Invented addresses on the invented lots in Tampa Bay, so a test can go from an address to a lot without the county. */
export const FIXTURE_SOURCE: AddressSource = { name: 'Invented test addresses', license: 'Made up', url: '' }

const invented = (id: string, line: string, lot: string, unit?: string): AddressMatch => ({ id, line, city: 'Sampleton', zip: '00000', ...(unit ? { unit } : {}), ...fixtureLot(lot).at })
const ADDRESSES = [
  invented('f1', '100 Sample Fern Way', 'plain'),
  invented('f2', '100 Sample Fernwood Dr', 'rotated'),
  invented('f3', '200 Invented Heron Ct', 'corner'),
  invented('f4', '300 E Made Up Blvd', 'condo stack', 'Apt 1'),
  invented('f5', '300 E Made Up Blvd', 'condo stack', 'Apt 2'),
  invented('f6', '300 E Made Up Blvd', 'condo stack', 'Apt 10'),
  invented('f7', '400 Sample Street Rd', 'street'),
  invented('f8', '500 Sample Outage Ln', 'service down'),
]

export async function searchFixture(query: string): Promise<AddressMatch[]> {
  const asked = readAddress(query)
  if (!asked) return []
  // For testing what the page says when the address search itself is away.
  if (asked.number === '503') throw new Error('fixture')
  return rank(ADDRESSES.filter(({ line }) => asked.streets.some((street) => line.toUpperCase().startsWith(`${asked.number} ${street}`))), asked)
}
