import type { Metadata } from 'next'
import WebsiteEntry from '@/components/templates/fence/v1/WebsiteEntry'
import { siteMetadata, sitePage, type Query } from '@/lib/fence/server/site'
import { FrameSize } from './FrameSize'

export const dynamic = 'force-dynamic'
export { viewport } from '@/app/p/mangrove-line-fence-tampa-demo/page'

type Props = { params: { slug: string }; searchParams: Query }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { ...(await siteMetadata(params.slug)), robots: { index: false, follow: false } }
}

/** The designer without the website around it. Who may frame it is decided in lib/fence/server/frames.ts. */
export default async function Page({ params, searchParams }: Props) {
  const { props, embedHosts } = await sitePage(params.slug, searchParams, 'designer')
  return <FrameSize hosts={embedHosts}><WebsiteEntry {...props} embed /></FrameSize>
}