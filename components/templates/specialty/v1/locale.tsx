'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { defaultLang, langKey, type PreviewLang } from '@/lib/previews/site/locale'
import { ES_UI } from '@/lib/previews/site/es-ui'
import type { SiteConfig } from '@/lib/previews/site/spec'

interface LocaleValue {
  lang: PreviewLang
  bilingual: boolean
  setLang: (lang: PreviewLang) => void
  tx: (english: string) => string
}

const LocaleContext = createContext<LocaleValue>({
  lang: 'en',
  bilingual: false,
  setLang: () => undefined,
  tx: (english) => english,
})

export function LocaleProvider({ slug, site, children }: { slug: string; site?: SiteConfig; children: ReactNode }) {
  const bilingual = Boolean(site?.languages?.es || site?.languages?.en)
  const fallback = defaultLang(site)
  const [lang, setLangState] = useState<PreviewLang>(fallback)

  useEffect(() => {
    if (!bilingual) return
    const saved = window.localStorage.getItem(langKey(slug))
    if (saved === 'en' || saved === 'es') setLangState(saved)
    else setLangState(fallback)
  }, [bilingual, fallback, slug])

  useEffect(() => {
    if (!bilingual) return
    document.documentElement.lang = lang
    const banner = document.querySelector('[data-preview-banner]')
    if (banner) banner.textContent = lang === 'es' ? ES_UI['Concept preview by Elevaris · not the official website'] : 'Concept preview by Elevaris · not the official website'
  }, [bilingual, lang])

  const setLang = useCallback((next: PreviewLang) => {
    setLangState(next)
    if (bilingual) window.localStorage.setItem(langKey(slug), next)
  }, [bilingual, slug])

  const tx = useCallback((english: string) => (lang === 'es' ? ES_UI[english] || english : english), [lang])
  const value = useMemo(() => ({ lang, bilingual, setLang, tx }), [lang, bilingual, setLang, tx])
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export const useLocale = () => useContext(LocaleContext)

export function LanguageSwitch({ className = '' }: { className?: string }) {
  const { lang, bilingual, setLang, tx } = useLocale()
  if (!bilingual) return null
  return (
    <div className={`flex h-10 items-center overflow-hidden rounded-[var(--radius)] border border-white/20 text-[11px] font-black tracking-[0.14em] ${className}`} role="group" aria-label={tx('Language')}>
      {(['es', 'en'] as PreviewLang[]).map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={lang === item}
          onClick={() => setLang(item)}
          className={`h-full px-2.5 uppercase transition ${lang === item ? 'bg-[var(--brand)] text-[var(--on-brand)]' : 'text-white/70 hover:text-white'}`}
        >
          {item}
        </button>
      ))}
    </div>
  )
}
