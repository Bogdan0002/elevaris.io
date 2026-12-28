import type { Metadata } from 'next'
import { Archivo } from 'next/font/google'
import { notFound } from 'next/navigation'
import { industryOf } from '@/lib/ai-chat/industries'
import { typicalJob } from '@/lib/ai-chat/knowledge'
import { lookOf } from '@/lib/ai-chat/look'
import { ChatDemo } from './ChatDemo'
import { load } from './load'

export const dynamic = 'force-dynamic'

const font = Archivo({ subsets: ['latin'], display: 'swap', axes: ['wdth'] })

const PRIVATE: Metadata = { robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } }, referrer: 'no-referrer' }

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const demo = await load(params.id)
  if (!demo) return { ...PRIVATE, title: { absolute: 'Demo not found' } }
  // This is what the text message shows under the link, together with opengraph-image.tsx.
  const title = `An AI assistant for ${demo.knowledge.business.name}`
  const description = 'It has read your website. Ask it something a customer would ask.'
  return { ...PRIVATE, title: { absolute: title }, description, openGraph: { title, description, siteName: 'Elevaris' }, twitter: { card: 'summary_large_image', title, description }, alternates: { canonical: null } }
}

export default async function DemoPage({ params }: { params: { id: string } }) {
  const demo = await load(params.id)
  if (!demo) notFound()
  const { knowledge, brand } = demo
  const offers = knowledge.offers.filter((offer) => offer.use)
  const digits = brand.owner?.phone.replace(/\D/g, '') || ''
  return (
    <div className={font.className}>
      <ChatDemo
        // Only what the page shows. The knowledge and the owner's number stay on the server.
        demo={params.id} business={knowledge.business.name} domain={demo.domain} logo={brand.logo} plate={brand.plate || 'light'} look={lookOf(brand.color)}
        greeting={knowledge.greeting} questions={knowledge.questions} fields={industryOf(demo.industry).fields.map(({ key, label, needed }) => ({ key, label, needed: Boolean(needed) }))}
        read={{ services: offers.length, prices: offers.reduce((sum, offer) => sum + offer.prices.filter((price) => /\d/.test(price.price)).length, 0) }}
        job={typicalJob(knowledge)} owner={{ name: brand.owner?.name || '', ending: digits.length >= 10 ? digits.slice(-4) : '' }} partner={brand.partner}
      />
    </div>
  )
}
