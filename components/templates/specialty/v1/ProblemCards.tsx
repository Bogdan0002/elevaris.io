'use client'

import { ArrowRight } from 'lucide-react'
import { pexels } from '@/lib/previews/specialty/presentation'
import { openTarget } from './concerns-store'
import { Kicker, Reveal, Title, radius, useHeading, useSpecialty } from './shared'
import { useLocale } from './locale'

/** Quick match as full photo cards. Each one goes straight to the matching place in the symptom explorer. */
export function ProblemCards() {
  const { profile, requestQuote } = useSpecialty()
  const { tx } = useLocale()
  const heading = useHeading()
  const { quickMatch } = profile
  return (
    <section id="problems" className="relative scroll-mt-20 bg-[var(--bg)] py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-8 max-w-3xl">
          <Kicker>{tx(quickMatch.kicker)}</Kicker>
          <Title parts={[tx(quickMatch.title[0]), tx(quickMatch.title[1])]} />
          <p className="mt-4 max-w-xl text-white/75">{tx(quickMatch.intro)}</p>
        </Reveal>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickMatch.items.map((item, index) => (
            <Reveal key={item.id} delay={index * 0.06}>
              <button
                type="button"
                data-problem={item.id}
                onClick={() => openTarget(item) || requestQuote(item.option, item.problem)}
                className={`${radius} group relative flex h-[250px] w-full flex-col justify-end overflow-hidden border border-white/10 text-left transition hover:border-[var(--mark)] sm:h-[330px] lg:h-[430px]`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.imageSrc || pexels(item.image, 900)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-[rgba(var(--bg-rgb),0.62)] to-[rgba(var(--bg-rgb),0.1)]" />
                <span className={`${heading} absolute left-5 top-4 text-5xl text-white [text-shadow:0_2px_14px_rgba(5,9,18,0.8)] lg:text-6xl`}>{String(index + 1).padStart(2, '0')}</span>
                <span className="relative p-5">
                  <span className={`${heading} block text-[2rem] text-white lg:text-4xl`}>{tx(item.problem)}</span>
                  <span className="mt-3 flex items-center gap-2 text-sm font-bold text-[var(--mark)]">
                    {tx(item.cta || item.detail)}
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" strokeWidth={3} />
                  </span>
                </span>
              </button>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
