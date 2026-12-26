import type { Metadata } from 'next'
import Link from 'next/link'
import { GrowthFooter } from '@/components/growth/GrowthFooter'
import { PreviewRequestForm } from '@/components/growth/PreviewRequestForm'
import { GROWTH_CONTACT } from '@/lib/growth/contact'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacyContactPage from './legacy-page'

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata('What would you like help with?', 'Ask for a free preview, tell us about your business or get help with your current website.', '/contact-us')
  : { title: 'Contact Us' }

export default function ContactPage({ searchParams }: { searchParams: { intent?: string } }) {
  if (!growthSiteEnabled()) return <LegacyContactPage />
  const intent = searchParams.intent || 'preview'
  return (
    <main className="bg-[#0B0B0B] px-5 pb-16 pt-32 text-white">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-4xl font-bold">What would you like help with?</h1>
        <p className="mt-4 text-lg text-white/75">Ask for a free preview, tell us about your business or get help with your current website.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/contact-us?intent=preview" className="rounded-full border border-white/15 px-4 py-2 text-sm">Free preview</Link>
          <Link href="/contact-us?intent=question" className="rounded-full border border-white/15 px-4 py-2 text-sm">Sales question</Link>
          <Link href="/contact-us?intent=support" className="rounded-full border border-white/15 px-4 py-2 text-sm">Support</Link>
          <Link href="/contact-us?intent=advertising" className="rounded-full border border-white/15 px-4 py-2 text-sm">Advertising</Link>
        </div>
        <p className="mt-6 text-sm text-white/70">
          <a href={GROWTH_CONTACT.phoneHref}>{GROWTH_CONTACT.phoneLabel}</a>
          {' · '}
          <a href={GROWTH_CONTACT.emailHref}>{GROWTH_CONTACT.email}</a>
        </p>
        <p className="mt-2 text-sm text-white/50">{GROWTH_CONTACT.supportNote}</p>
        <div className="mt-8">
          {intent === 'preview' ? <PreviewRequestForm /> : (
            <div className="rounded-2xl border border-white/10 p-5">
              <p className="text-white/80">
                {intent === 'advertising' && 'Advertising is optional for businesses using Elevaris Growth. Call or email and mention the jobs you want more of.'}
                {intent === 'support' && 'For help with a current Elevaris website, call or email and describe the change or problem.'}
                {(intent === 'question' || intent === 'sales') && 'Call or email with your question about Elevaris Growth. We will reply from the same contact details.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <a href={GROWTH_CONTACT.phoneHref} className="inline-flex h-12 items-center rounded-xl bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-5 font-semibold">Call Elevaris</a>
                <a href={GROWTH_CONTACT.emailHref} className="inline-flex h-12 items-center rounded-xl border border-white/15 px-5 font-semibold">Email Elevaris</a>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="mt-16"><GrowthFooter /></div>
    </main>
  )
}
