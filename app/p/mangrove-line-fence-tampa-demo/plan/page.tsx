import WebsiteEntry from '@/components/templates/fence/v1/WebsiteEntry'
import { mangroveLine } from '@/lib/fence/business'
import { sitePage, type Query } from '@/lib/fence/server/site'
import { metadata as demo } from '../page'

/** Opens the yard plan right away. ?view=designer still leads to the designer, like in older links. */
export const metadata = { ...demo, title: { absolute: `${mangroveLine.name} | Yard plan` } }
export { viewport } from '../page'
export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams: Query }) {
  const { props } = await sitePage(mangroveLine.slug, searchParams, 'planner')
  return <WebsiteEntry {...props} />
}