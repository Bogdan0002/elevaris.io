import type { Metadata } from 'next'
import SpecialtyTemplate from '@/components/templates/specialty/v1/Template'
import { AUTO_GOOGLE_CATEGORIES } from '@/lib/previews/auto-presentation'
import { autoDemoShop } from '@/lib/previews/auto-demo'
import { applyPreviewDefaults } from '@/lib/previews/helpers'

export const metadata: Metadata = {
  title: 'Auto repair website demo',
  robots: { index: false, follow: false },
}

export default async function AutoRepairDemoPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const shop = autoDemoShop((await searchParams).c)
  const config = applyPreviewDefaults({
    slug: `demo-${shop.category}`,
    niche: 'auto-repair',
    templateId: 'auto-repair-v1',
    mode: 'preview',
    business: { name: shop.name, city: 'Springfield', state: 'IL', phone: '+1 217-555-0142' },
    offer: { shortText: 'Send the year, make, model and the problem' },
    services: shop.services.map((name) => ({ name, description: '' })),
    areasServed: ['Springfield', 'Chatham', 'Rochester', 'Sherman'],
    hours: 'Mon–Fri 7:30am–6pm · Sat 8am–2pm',
    googleBusinessProfile: { primaryCategory: AUTO_GOOGLE_CATEGORIES[shop.category][0] },
  })

  return <SpecialtyTemplate config={config} embedded />
}
