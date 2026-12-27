import type { PreviewConfig } from '../types'
import type { SpecialtyPresentation } from '../specialty/presentation'
import type { SpecialtyProfile } from '../specialty/types'
import type { SiteConfig } from './spec'

export type PreviewLang = 'en' | 'es'
export type LocalePack = NonNullable<NonNullable<SiteConfig['languages']>['es']>

export const langKey = (slug: string) => `elevaris-preview-lang:${slug}`

export function defaultLang(site?: SiteConfig | null): PreviewLang {
  return site?.languages?.default === 'es' ? 'es' : 'en'
}

export function packFor(site: SiteConfig | undefined, lang: PreviewLang): LocalePack | undefined {
  if (!site?.languages) return undefined
  return lang === 'es' ? site.languages.es : site.languages.en
}

/** Overlay a language pack onto the compiled shop copy. Other shops stay untouched. */
export function localizeProfile(profile: SpecialtyProfile, pack?: LocalePack): SpecialtyProfile {
  if (!pack) return profile
  return {
    ...profile,
    hero: {
      ...profile.hero,
      eyebrow: pack.hero.eyebrow || profile.hero.eyebrow,
      lines: pack.hero.lines,
      primaryCta: pack.hero.button || profile.hero.primaryCta,
      secondaryCta: pack.hero.secondary || profile.hero.secondaryCta,
      tertiaryCta: pack.hero.call || profile.hero.tertiaryCta,
    },
    copy: {
      ...profile.copy,
      whyTitle: pack.about.title,
      facts: pack.facts,
      finalTitle: pack.closing,
      slogan: pack.slogan,
    },
    quickMatch: {
      ...profile.quickMatch,
      items: profile.quickMatch.items.map((item, index) => ({ ...item, problem: pack.problems[index] || item.problem, answer: pack.problems[index] || item.answer })),
    },
  }
}

export function localizePresentation(view: SpecialtyPresentation, pack?: LocalePack): SpecialtyPresentation {
  if (!pack) return view
  return {
    ...view,
    headline: pack.hero.lines.join(' ').replace(/\*/g, ''),
    subheadline: pack.hero.text,
    about: pack.about.text,
    slogan: pack.slogan,
    services: view.services.map((service, index) => ({
      ...service,
      name: pack.services[index]?.name || service.name,
      description: pack.services[index]?.text || service.description,
    })),
  }
}

export function localizeConfig(config: PreviewConfig, pack?: LocalePack): PreviewConfig {
  if (!pack) return config
  return {
    ...config,
    hero: { ...config.hero, headline: pack.hero.lines.join(' ').replace(/\*/g, ''), subheadline: pack.hero.text },
    about: { ...config.about, story: pack.about.text.join('\n\n') },
    content: { ...config.content, footerTagline: pack.slogan },
    services: (config.services || []).map((service, index) => {
      const next = pack.services[index]
      if (!next) return service
      return typeof service === 'string' ? next.name : { ...service, name: next.name, description: next.text }
    }) as PreviewConfig['services'],
  }
}
