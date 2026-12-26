import Link from 'next/link'
import { GrowthFaq } from './GrowthFaq'
import { GrowthFooter } from './GrowthFooter'
import { GrowthPricing } from './GrowthPricing'
import { HowItWorks } from './HowItWorks'
import { MissedCallDemo } from './MissedCallDemo'
import { PreviewAwareCtas } from './PreviewAwareCtas'
import { PreviewRequestForm } from './PreviewRequestForm'
import { GROWTH_INDUSTRIES } from '@/lib/growth/industries'

export function GrowthHome() {
  return (
    <main className="bg-[#0B0B0B] text-white">
      <section className="px-5 pb-12 pt-32">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#FF6A55]">Elevaris Growth · For local service businesses</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight md:text-5xl">Turn more local inquiries into booked jobs.</h1>
            <p className="mt-4 text-lg leading-relaxed text-white/75">We help customers find you online, text back when you miss a call and follow up on open quotes. Your team sees every conversation in one place.</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a href="#how-it-works" className="inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-5 font-semibold">See how it works</a>
              <PreviewAwareCtas previewHref="#preview" />
            </div>
            <p className="mt-4 text-sm text-white/55">See how a customer could find you and request a job. Free personalized preview. No card required.</p>
          </div>
          <div className="rounded-[2rem] border border-white/10 bg-[#111114] p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">Example from an auto repair shop</p>
            <div className="mt-4 rounded-2xl bg-black/40 p-4">
              <p className="text-sm text-white/50">Customer inquiry</p>
              <p className="mt-2 text-base text-white">Can you check the brakes on my 2018 Civic this week?</p>
              <div className="mt-4 rounded-xl border border-white/10 p-3">
                <p className="text-xs text-white/45">Shop inbox</p>
                <p className="mt-1 text-sm font-semibold">New request · 2018 Civic · brakes</p>
                <p className="mt-1 text-sm text-white/65">Callback number saved with the message.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <HowItWorks />

      <section className="px-5 py-8">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-bold">Try the follow-up</h2>
          <p className="mt-2 text-white/70">See a missed call and a pending quote. This is an example only.</p>
          <div className="mt-5">
            <MissedCallDemo />
          </div>
        </div>
      </section>

      <section id="examples" className="px-5 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-3xl font-bold">See what a customer would see</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {GROWTH_INDUSTRIES.filter((industry) => ['auto-repair', 'cleaning', 'roofing'].includes(industry.slug)).map((industry) => (
              <Link key={industry.slug} href={`/${industry.slug}`} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 hover:border-white/25">
                <p className="text-sm font-semibold text-[#FF6A55]">{industry.exampleCaption}</p>
                <p className="mt-3 text-sm text-white/70">{industry.customerLine}</p>
                <p className="mt-4 text-xs uppercase tracking-[0.12em] text-white/40">Concept example</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="px-5 py-12">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-bold">Who keeps it all running?</h2>
          <p className="mt-4 text-lg leading-relaxed text-white/75">We set up your website, connect your calls and messages, and test the whole process with you. When your services change, we update what customers see and what the forms ask.</p>
          <Link href="/contact-us" className="mt-4 inline-flex text-sm font-semibold text-[#FF6A55]">Contact support</Link>
        </div>
      </section>

      <section className="px-5 py-8">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-bold">What you&apos;re paying for each month</h2>
          <p className="mt-4 text-lg leading-relaxed text-white/75">We keep your website up to date and your follow-ups running. Your team can see who asked for a quote, who still needs an answer and which jobs you&apos;ve booked.</p>
        </div>
      </section>

      <GrowthPricing />
      <GrowthFaq />

      <section className="px-5 py-12">
        <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold">Want to see your business here?</h2>
            <p className="mt-3 text-white/70">Get a free preview. No card required.</p>
            <div className="mt-4">
              <PreviewAwareCtas previewHref="#preview" />
            </div>
            <div className="mt-6 rounded-2xl border border-white/10 p-5">
              <p className="text-sm font-semibold">When you need more help</p>
              <p className="mt-2 text-sm text-white/65">Elevaris Accelerator is optional advertising for businesses already using Elevaris Growth. Management is quoted separately from ad spend.</p>
              <Link href="/advertising" className="mt-3 inline-flex text-sm font-semibold text-[#FF6A55]">Ask about advertising</Link>
            </div>
          </div>
          <PreviewRequestForm />
        </div>
      </section>
      <GrowthFooter />
    </main>
  )
}
