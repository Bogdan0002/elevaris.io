import type { Metadata } from 'next'
import LandingEntry from '@/components/templates/fence/v1/LandingEntry'
import { landingMetadata, landingPage, type Query } from '@/lib/fence/server/site'

export const dynamic = 'force-dynamic'
export { viewport } from '@/app/p/mangrove-line-fence-tampa-demo/page'

type Props = { params: { slug: string; campaign?: string[] }; searchParams: Query }

export const generateMetadata = ({ params }: Props): Promise<Metadata> => landingMetadata(params.slug, params.campaign)

/** The designer as a page of its own, next to a website the company already has. One address per campaign. */
export default async function Page({ params, searchParams }: Props) {
  return <LandingEntry {...await landingPage(params.slug, params.campaign, searchParams)} />
}
