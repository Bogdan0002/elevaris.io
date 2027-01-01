import type { Metadata } from 'next'
import WebsiteEntry from '@/components/templates/fence/v1/WebsiteEntry'
import { siteMetadata, sitePage, type Query } from '@/lib/fence/server/site'

export const dynamic = 'force-dynamic'
export { viewport } from '@/app/p/mangrove-line-fence-tampa-demo/page'

type Props = { params: { slug: string }; searchParams: Query }

export const generateMetadata = ({ params }: Props): Promise<Metadata> => siteMetadata(params.slug)

/** The public page of any published company: its homepage, or the designer with ?view=designer. */
export default async function Page({ params, searchParams }: Props) {
  const { props } = await sitePage(params.slug, searchParams)
  return <WebsiteEntry {...props} />
}