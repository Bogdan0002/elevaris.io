import { mangroveLine, secondCompany, lookProblem, type FenceBusiness, type PagesMode } from '../business'
import { defaultOffice, type FenceSettings } from '../settings'

/** Pure functions on settings. Ops uses them in the browser too, so nothing in here may touch the server. */

export const TEMPLATES = {
  full: { label: 'Every style and extra', site: mangroveLine },
  small: { label: 'A few styles, no extras', site: secondCompany },
} as const
export type TemplateId = keyof typeof TEMPLATES

const DEMO_NOTICE = 'Interactive demo. Requests are not sent.'

export const slugFrom = (name: string) => name.normalize('NFKD').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '')

/** The big and the small line next to the mark: "Miller Brothers" and "Fence Co." */
function wordmarkOf(name: string): FenceBusiness['wordmark'] {
  const words = name.split(/\s+/)
  const cut = words.findIndex((word, i) => i > 0 && /^(fence|fencing|fences|gate|gates)$/i.test(word))
  return cut > 0 ? { main: words.slice(0, cut).join(' ').slice(0, 60), sub: words.slice(cut).join(' ').slice(0, 60) } : { main: name.slice(0, 60), sub: '' }
}

/** A new company starts as a demo. Whatever only one real company can say about itself is left empty. */
function renamed(site: FenceBusiness, { name, slug, area, pages, mainSite }: { name: string; slug: string; area: string; pages?: PagesMode; mainSite?: string }): FenceBusiness {
  const { logo: _logo, phone: _phone, email: _email, address: _address, story: _story, serviceAreas: _areas, license: _license, insurance: _insurance, financing: _financing, reviews: _reviews, projects: _projects, mainSite: _mainSite, ads: _ads, nextStep: _nextStep, ...rest } = structuredClone(site)
  return {
    ...rest, slug, name, area, mode: 'demo', wordmark: wordmarkOf(name), notice: DEMO_NOTICE,
    ...(pages ? { pages } : {}), ...(mainSite ? { mainSite } : {}),
    hero: { ...rest.hero, eyebrow: `Residential fencing · ${area}`.slice(0, 80) }, pricing: 'request-only',
  }
}

export function fromTemplate(template: TemplateId, who: { name: string; slug: string; area: string; pages?: PagesMode; mainSite?: string }): FenceSettings {
  return { site: renamed(TEMPLATES[template].site, who), office: structuredClone(defaultOffice) }
}

/** Copies the look, the products and the texts. Never requests, links, recipients, names of keys, rates or allowed websites. */
export function copyOf(settings: FenceSettings, who: { name: string; slug: string }): FenceSettings {
  return {
    site: renamed(settings.site, { ...who, area: settings.site.area }),
    office: { ...structuredClone(defaultOffice), privacy: { ...settings.office.privacy }, limits: { ...settings.office.limits } },
  }
}

/** Going live takes the demo line off, and going back puts it on. Anything written by hand stays. */
export const withMode = (site: FenceBusiness, mode: FenceBusiness['mode']): FenceBusiness => ({ ...site, mode, notice: mode === 'live' && site.notice === DEMO_NOTICE ? '' : mode === 'demo' && !site.notice ? DEMO_NOTICE : site.notice })

/** A real homeowner must not read that nothing is sent. Checked before publishing, next to the shared checks. */
export const noticeProblem = (site: FenceBusiness) => (site.mode === 'live' && /demo|fictional|not sent/i.test(site.notice) ? 'The line above the header still says that this is a demo.' : null)

/** Takes out examples that use something the company no longer offers, and moves the starting design to an offered one. */
export function withoutUnoffered(site: FenceBusiness, fallback: FenceBusiness['example']): FenceBusiness {
  const fits = (item: { look: FenceBusiness['heroLooks'][number]['look'] }) => !lookProblem(site, item.look)
  const heroLooks = site.heroLooks.filter(fits)
  return {
    ...site,
    example: lookProblem(site, { design: site.example, gates: [] }) ? fallback : site.example,
    heroLooks: heroLooks.length ? heroLooks : [{ label: 'Our pick', look: { design: fallback, gates: [] } }],
    gallery: site.gallery.filter(fits),
    ...(site.campaigns ? { campaigns: site.campaigns.filter(fits).map((item) => (item.gallery ? { ...item, gallery: item.gallery.filter(fits) } : item)) } : {}),
  }
}
