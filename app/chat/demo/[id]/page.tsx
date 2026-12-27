import type { Metadata } from 'next'
import { Schibsted_Grotesk } from 'next/font/google'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { industryOf } from '@/lib/ai-chat/industries'
import { lookOf } from '@/lib/ai-chat/look'
import { demoByPath } from '@/lib/ai-chat/store'
import { ChatDemo } from './ChatDemo'

export const dynamic = 'force-dynamic'

const font = Schibsted_Grotesk({ subsets: ['latin'], display: 'swap' })
const load = cache(async (id: string) => { const demo = await demoByPath(id); return demo?.status === 'approved' && demo.knowledge ? { ...demo, knowledge: demo.knowledge } : undefined })

const PRIVATE: Metadata = { robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } }, referrer: 'no-referrer' }

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const demo = await load(params.id)
  if (!demo) return { ...PRIVATE, title: { absolute: 'Demo not found' } }
  const title = `${demo.knowledge.business.name}: AI assistant demo`
  const description = 'A private demonstration by Elevaris. Chat with an AI assistant that has read your website.'
  return { ...PRIVATE, title: { absolute: title }, description, openGraph: { title, description, siteName: 'Elevaris AI Chat', images: [] }, twitter: { card: 'summary', title, description, images: [] }, alternates: { canonical: null } }
}

export default async function DemoPage({ params }: { params: { id: string } }) {
  const demo = await load(params.id)
  if (!demo) notFound()
  const { knowledge, brand } = demo
  const offers = knowledge.offers.filter((offer) => offer.use)
  return (
    <div className={font.className}>
      <ChatDemo
        // Only what the page shows. The knowledge itself stays on the server.
        demo={params.id} business={knowledge.business.name} domain={demo.domain} logo={brand.logo} plate={brand.plate || 'light'} look={lookOf(brand.color)}
        greeting={knowledge.greeting} questions={knowledge.questions} fields={industryOf(demo.industry).fields.map(({ key, label, needed }) => ({ key, label, needed: Boolean(needed) }))}
        read={{ services: offers.length, prices: offers.reduce((sum, offer) => sum + offer.prices.length, 0), answers: [...knowledge.faqs, ...knowledge.policies].filter((item) => item.use).length }}
      />
    </div>
  )
}
