import type { Metadata } from 'next'
import { GrowthFooter } from '@/components/growth/GrowthFooter'
import { SalesInquiryTracker } from '@/components/site/SalesInquiryTracker'
import { GROWTH_CONTACT } from '@/lib/growth/contact'
import { growthSiteEnabled } from '@/lib/growth/flag'
import { growthMetadata } from '@/lib/growth/metadata'
import LegacySchedulePage from './legacy-page'

export const metadata: Metadata = growthSiteEnabled()
  ? growthMetadata('See how a customer reaches your team.', 'Pick a time to talk through your services, see how inquiries reach you and ask about pricing.', '/schedule-a-call')
  : { title: 'Schedule a Call' }

export default function SchedulePage() {
  if (!growthSiteEnabled()) return <LegacySchedulePage />
  return (
    <main className="bg-[#0B0B0B] px-5 pb-16 pt-32 text-white">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-4xl font-bold">See how a customer reaches your team.</h1>
        <p className="mt-4 text-lg text-white/75">Pick a time to talk through your services, see how inquiries reach you and ask about pricing.</p>
        <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-white">
          <SalesInquiryTracker />
          <iframe
            src="https://link.elevaris.app/widget/booking/CE1Idz6ruqaUcAU7LYMc"
            style={{ width: '100%', height: '900px', border: 'none' }}
            scrolling="yes"
            title="Schedule a Call"
          />
        </div>
        <p className="mt-4 text-sm text-white/60">Need another time? Use the reschedule link in your confirmation.</p>
        <p className="mt-2 text-sm text-white/60">
          Prefer to write? <a href={GROWTH_CONTACT.emailHref}>{GROWTH_CONTACT.email}</a> or <a href={GROWTH_CONTACT.phoneHref}>{GROWTH_CONTACT.phoneLabel}</a>.
        </p>
      </div>
      <div className="mt-16"><GrowthFooter /></div>
    </main>
  )
}
