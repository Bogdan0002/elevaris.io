import Link from 'next/link'
import { GrowthFooter } from './GrowthFooter'

export function ServicePage({
  h1,
  opening,
  example,
  scope,
  faqQ,
  faqA,
  cta,
  ctaHref,
  secondaryCta,
  secondaryHref,
}: {
  h1: string
  opening: string
  example: string
  scope: string
  faqQ: string
  faqA: string
  cta: string
  ctaHref: string
  secondaryCta?: string
  secondaryHref?: string
}) {
  return (
    <main className="bg-[#0B0B0B] px-5 pb-16 pt-32 text-white">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-4xl font-bold leading-tight">{h1}</h1>
        <p className="mt-4 text-lg leading-relaxed text-white/75">{opening}</p>
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#FF6A55]">Example</p>
          <p className="mt-3 leading-relaxed text-white/80">{example}</p>
        </div>
        <p className="mt-6 leading-relaxed text-white/70">{scope}</p>
        <details className="mt-6 rounded-2xl border border-white/10 p-4">
          <summary className="cursor-pointer font-semibold">{faqQ}</summary>
          <p className="mt-2 text-sm leading-relaxed text-white/70">{faqA}</p>
        </details>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href={ctaHref} className="inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-5 font-semibold">{cta}</Link>
          {secondaryCta && secondaryHref && (
            <Link href={secondaryHref} className="inline-flex h-12 items-center justify-center rounded-xl border border-white/15 px-5 font-semibold">{secondaryCta}</Link>
          )}
        </div>
      </div>
      <div className="mt-16">
        <GrowthFooter />
      </div>
    </main>
  )
}
