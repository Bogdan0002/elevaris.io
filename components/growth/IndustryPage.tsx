import Link from 'next/link'
import { GrowthFaq } from './GrowthFaq'
import { GrowthFooter } from './GrowthFooter'
import { GrowthPricing } from './GrowthPricing'
import { HowItWorks } from './HowItWorks'
import { MissedCallDemo } from './MissedCallDemo'
import { PreviewAwareCtas } from './PreviewAwareCtas'
import type { GrowthIndustry } from '@/lib/growth/industries'

export function IndustryPage({ industry }: { industry: GrowthIndustry }) {
  return (
    <main className="bg-[#0B0B0B] text-white">
      <section className="px-5 pb-12 pt-32">
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#FF6A55]">Elevaris Growth</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight">{industry.h1}</h1>
            <p className="mt-4 text-lg leading-relaxed text-white/75">{industry.subhead}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <PreviewAwareCtas previewLabel={industry.previewCta} />
              <a href="#example" className="inline-flex h-12 items-center justify-center rounded-xl border border-white/15 px-5 font-semibold">{industry.exampleCta}</a>
            </div>
          </div>
          <div id="example" className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">Demonstration · not a live customer request</p>
            <p className="mt-3 text-lg">{industry.customerLine}</p>
            <ul className="mt-4 space-y-2 text-sm text-white/70">
              {industry.formFields.map((field) => <li key={field}>{field}</li>)}
            </ul>
            <p className="mt-4 text-sm text-white/50">The sample customer form stays separate from the Elevaris preview request.</p>
          </div>
        </div>
      </section>
      <HowItWorks industry={industry} />
      <section className="px-5 py-8">
        <div className="mx-auto max-w-3xl">
          <MissedCallDemo businessName="the shop" customerLine={industry.customerLine} />
        </div>
      </section>
      <GrowthPricing />
      <GrowthFaq extra={{ q: industry.faqQ, a: industry.faqA }} />
      <GrowthFooter />
    </main>
  )
}
