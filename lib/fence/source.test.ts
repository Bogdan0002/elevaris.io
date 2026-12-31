import assert from 'node:assert/strict'
import { createAds, type Consent } from './ads'
import { campaignOf, checkBusiness, mangroveLine, secondCompany } from './business'
import { openingDraft, readDraft, saveDraft, dropEarlier } from './draft'
import { projectReducer, startProject } from './project'
import { hostOf, isOwnHost } from './hosts'
import { cameFrom, cleanTag, readCameFrom } from './source'
import { cleanDetails } from './track'

// ---- Where a visit came from: approved words only ----
for (const [raw, want] of [['Google', 'google'], ['spring vinyl', 'spring-vinyl'], ['tampa_2026', 'tampa_2026'], ['someone@example.com', undefined], ['8135550142', undefined], ['813-555-0142', undefined], ['<script>', undefined], ['https://evil.example', undefined], ['Cj0KCQiA4NWrBhD3ARIsAKhLjk9', undefined], ['x'.repeat(61), undefined], ['', undefined], [7, undefined]] as const) assert.equal(cleanTag(raw), want, String(raw))
const from = (query: string, referrer = '') => cameFrom({ query, referrer, here: 'https://www.elevaris.app/design/x', mainSite: 'https://www.maple.example/fences', page: 'vinyl-privacy' })
assert.deepEqual(from('?utm_source=google&utm_medium=cpc&utm_campaign=Vinyl&utm_term=fence+near+me&gclid=abc'), { source: 'google', page: 'vinyl-privacy', utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'vinyl' })
assert.ok(!JSON.stringify(from('?gclid=SECRET')).includes('SECRET')); assert.equal(from('?gclid=SECRET').source, 'google'); assert.equal(from('?fbclid=SECRET').source, 'meta')
assert.equal(from('', 'https://maple.example/vinyl?name=Ann').source, 'main-site'); assert.equal(from('', 'https://www.google.com/').source, 'search'); assert.equal(from('', 'https://blog.example/').source, 'other'); assert.equal(from('').source, 'direct')
assert.deepEqual(readCameFrom({ source: 'google', page: 'nope', utm_source: 'a@b.co', extra: 1 }, ['vinyl-privacy']), { source: 'google' })
assert.equal(readCameFrom({ source: 'made-up' }), null)
assert.deepEqual(cleanDetails({ entry: 'landing', source: 'meta', utm_campaign: 'deck', name: 'Ann', address: '1 Way' }), { entry: 'landing', source: 'meta', utm_campaign: 'deck' })

// ---- Conversions: once, only after a saved request, only with a yes ----
function stand(consent: Consent) {
  const calls: [string, ...unknown[]][] = [], ids = new Set<string>(), state = { consent }
  const ads = createAds({ google: { id: 'AW-123456789', label: 'abcDEF' }, meta: { pixel: '1234567890' } }, () => state.consent, { load: (src) => calls.push(['load', src]), gtag: (...args) => calls.push(['gtag', ...args]), fbq: (...args) => calls.push(['fbq', ...args]) }, ids)
  const reported = () => calls.filter((call) => call[2] === 'conversion' || call[2] === 'Lead')
  return { ads, calls, reported, state }
}
for (const no of ['no', null] as const) { const { ads, calls } = stand(no); ads.start(); ads.saved('id-1'); assert.equal(calls.length, 0, 'without a yes not even a script is loaded') }
{
  const { ads, calls, reported, state } = stand('yes')
  ads.start(); ads.start()
  assert.equal(reported().length, 0, 'arriving is not a conversion'); assert.equal(calls.filter((call) => call[0] === 'load').length, 2)
  ads.saved('id-1'); ads.saved('id-1'); ads.start()
  assert.deepEqual(reported(), [['gtag', 'event', 'conversion', { send_to: 'AW-123456789/abcDEF', transaction_id: 'id-1' }], ['fbq', 'track', 'Lead', {}, { eventID: 'id-1' }]])
  assert.ok(!calls.some((call) => call.includes('PageView') || call[2] === 'page_view'))
  state.consent = 'no'; ads.saved('id-2'); assert.equal(reported().length, 2, 'taking the yes back counts at once')
}

// ---- Campaigns: only catalog products, and what wins when several want to open ----
assert.deepEqual(checkBusiness(mangroveLine), []); assert.deepEqual(checkBusiness(secondCompany), [])
assert.equal(campaignOf(mangroveLine, '<b>'), null); assert.equal(mangroveLine.campaigns?.length, 3)
const vinyl = campaignOf(mangroveLine, 'vinyl-privacy')!
for (const wrong of [{ ...vinyl, slug: 'plan' }, { ...vinyl, look: { ...vinyl.look, design: { ...vinyl.look.design, finish: 'cedar' as never } } }]) assert.ok(checkBusiness({ ...mangroveLine, campaigns: [wrong] }).length)
assert.ok(checkBusiness({ ...mangroveLine, campaigns: [vinyl, vinyl] }).length)
{
  const box = new Map<string, string>(), storage = () => ({ getItem: (key: string) => box.get(key) ?? null, setItem: (key: string, value: string) => { box.set(key, value) }, removeItem: (key: string) => { box.delete(key) } }) as Storage
  const reduce = projectReducer(mangroveLine, vinyl.look)
  const opened = startProject(mangroveLine, null, vinyl.look)
  assert.equal(opened.design.style, vinyl.look.design.style); assert.equal(opened.chosen, false, 'a campaign shows an example, it does not choose for them')
  const tan = reduce(opened, { type: 'design', action: { type: 'finish', finish: 'sand' } })
  saveDraft(mangroveLine.slug, tan, { page: 'vinyl-privacy', storage })
  const kept = readDraft(mangroveLine, { storage })!
  assert.equal(kept.project.design.finish, 'sand')
  assert.equal(openingDraft(kept, 'vinyl-privacy').restore?.design.finish, 'sand', 'the same link goes on where they were')
  const other = openingDraft(kept, 'black-aluminum')
  assert.equal(other.restore, null); assert.equal(other.earlier?.design.finish, 'sand', 'another link never throws it away')
  saveDraft(mangroveLine.slug, other.earlier!, { page: 'vinyl-privacy', earlier: true, storage })
  assert.equal(readDraft(mangroveLine, { earlier: true, storage })?.project.design.finish, 'sand')
  void dropEarlier
}

// ---- Which addresses are ours ----
for (const [raw, want] of [['Design.Example.com:443', 'design.example.com'], ['a..b', null], ['a_b.com', null], ['x@y.com', null], ['[::1]:3000', '[::1]']] as const) assert.equal(hostOf(raw), want)
assert.ok(isOwnHost('www.elevaris.app')); assert.ok(!isOwnHost('elevaris.app.evil.com')); assert.ok(!isOwnHost('evilelevaris.app'))

console.log('fence source, ads and campaigns: all tests passed')
