/* Run: npx -y tsx lib/fence/places.test.ts. Invented addresses and answers only, nothing goes over the network. */
import assert from 'node:assert/strict'
import { createSearch, mapboxPlaces, type SearchState } from './places'

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const homes = { suggestions: [{ mapbox_id: 'home/1', name: '100 Sample Way', place_formatted: 'Exampleville, Florida' }, { mapbox_id: 'home/2', name: '100 Sample Wy' }] }

async function main() {
  // What is sent, and one session from the first suggestion to the pick.
  const asked: URL[] = []
  let made = 0
  const provider = mapboxPlaces('pk.test', {
    session: () => `s${++made}`,
    fetch: async (url) => {
      asked.push(new URL(String(url)))
      return answer(String(url).includes('/retrieve/') ? { features: [{ geometry: { coordinates: [-82.5, 27.9] } }] } : homes)
    },
  })
  const { signal } = new AbortController()
  assert.deepEqual((await provider.suggest('100 samp', signal))[0], { id: 'home/1', title: '100 Sample Way', detail: 'Exampleville, Florida' })
  await provider.suggest('100 sampl', signal)
  assert.deepEqual(await provider.locate('home/1', signal), { longitude: -82.5, latitude: 27.9 })
  await provider.suggest('200', signal)
  assert.deepEqual(asked.map((url) => url.searchParams.get('session_token')), ['s1', 's1', 's1', 's2'])
  assert.equal(asked[0].searchParams.get('country'), 'US')
  assert.equal(asked[0].searchParams.get('types'), 'address')
  assert.equal(asked[0].searchParams.get('proximity'), '-82.4572,27.9506', 'never left to the IP address')
  assert.equal(asked[2].pathname, '/search/searchbox/v1/retrieve/home%2F1')
  await assert.rejects(mapboxPlaces('pk.test', { fetch: async () => answer({}, 401), session: () => 's' }).suggest('secret street', signal), (error: Error) => !error.message.includes('secret'))
  await assert.rejects(mapboxPlaces('pk.test', { fetch: async () => answer({ features: [] }), session: () => 's' }).locate('x', signal))

  // Typing, waiting, late answers.
  const queries: string[] = []
  const states: SearchState[] = []
  const places: unknown[] = []
  let slow = 0
  let broken = false
  const aborted: string[] = []
  const search = createSearch({
    pause: 15, patience: 500,
    provider: {
      suggest: async (query, stop) => {
        queries.push(query)
        stop.addEventListener('abort', () => aborted.push(query))
        await wait(query === 'slow street' ? 400 : slow)
        if (broken) throw new Error('down')
        return query === 'nowhere' ? [] : [{ id: query, title: query, detail: '' }]
      },
      locate: async (id) => { await wait(slow); return { longitude: -82, latitude: id === 'b' ? 28 : 27 } },
    },
    onState: (state) => states.push(state),
    onPlace: (origin) => places.push(origin),
  })
  const last = () => states[states.length - 1]
  search.type('10'); await wait(100)
  assert.deepEqual([queries.length, last().is], [0, 'idle'], 'too short to ask')
  for (const text of ['100 ', '100 o', '100 oa', '100 oak']) search.type(text)
  await wait(150)
  assert.deepEqual(queries, ['100 oak'], 'one question per pause')
  search.type('slow street'); await wait(150)
  search.type('quick street'); await wait(550)
  assert.ok(aborted.includes('slow street'))
  assert.deepEqual(last(), { is: 'found', found: [{ id: 'quick street', title: 'quick street', detail: '' }] }, 'the late answer is dropped')
  search.type('nowhere'); await wait(150)
  assert.equal(last().is, 'nothing')

  broken = true
  search.type('100 pine'); await wait(150)
  assert.deepEqual(last(), { is: 'failed', during: 'search' })
  broken = false
  search.retry(); await wait(100)
  assert.equal(last().is, 'found')

  slow = 1500
  search.type('100 elm'); await wait(900)
  assert.equal(last().is, 'failed', 'gives up on a provider that never answers')

  slow = 100
  search.pick({ id: 'a', title: 'a', detail: '' }); await wait(5)
  search.pick({ id: 'b', title: 'b', detail: '' }); await wait(400)
  assert.deepEqual(places, [{ longitude: -82, latitude: 28 }], 'only the last pick opens')
  search.pick({ id: 'a', title: 'a', detail: '' }); search.stop(); await wait(300)
  assert.equal(places.length, 1, 'closing the search cancels it')
  console.log('places: all passed')
}
void main()
