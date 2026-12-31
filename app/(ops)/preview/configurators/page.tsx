import type { Metadata } from 'next'
import Link from 'next/link'
import { assertOpsAccess } from '@/lib/ops/guard'
import { db } from '@/lib/fence/server/db'
import { attention } from '@/lib/fence/server/delivery'
import { leadCounts } from '@/lib/fence/server/leads'
import { readiness, siteAddress } from '@/lib/fence/server/readiness'
import { landingPath } from '@/lib/fence/server/site'
import { companies, draftOf, publicPath } from '@/lib/fence/server/store'
import type { FenceSettings } from '@/lib/fence/settings'
import { switchOff } from './actions'
import { Copy, Do } from './buttons'
import { Create, Duplicate } from './Create'
import { box, Locked, Page, quiet, soft, STATUS, when } from './ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Configurators' }, robots: { index: false, follow: false } }

const coverage = ({ features }: FenceSettings['site']) => (!features.planner ? 'No yard plan' : !features.addressSearch ? 'Sample yard and drawing' : features.lotLines ? 'Address search, lot outlines where a county source covers it' : 'Address search, line drawn by hand')

async function loadList() {
  const list = await companies()
  const [counts, waiting] = await Promise.all([leadCounts(list.map((company) => company.id)), db.from('fence_deliveries').select('configurator_id, status').or('status.in.(failed,held),outcome.in.(bounced,complained,failed)').limit(1000)])
  return Promise.all(list.map(async (company) => {
    const settings = await draftOf(company).catch(() => null)
    const mine = (waiting.data ?? []).filter((job) => job.configurator_id === company.id)
    const failed = mine.filter((job) => job.status === 'failed').length, held = mine.filter((job) => job.status === 'held').length, bounced = mine.length - failed - held
    const missing = settings ? readiness(settings).filter((item) => item.needed && !item.ready).length : 0
    const health = [!settings && 'Settings can not be read', failed && `${failed} not sent`, bounced && `${bounced} bounced`, held && `${held} held back`, missing && `${missing} ${missing === 1 ? 'setting' : 'settings'} missing on the server`].filter((item): item is string => Boolean(item))
    return { company, settings, health, count: counts[company.id] }
  }))
}

export default async function ConfiguratorsPage() {
  try { await assertOpsAccess() } catch { return <Locked /> }
  let list: Awaited<ReturnType<typeof loadList>> = [], problem = '', overdue = 0
  try { [list, { overdue }] = await Promise.all([loadList(), attention()]) } catch (error) { problem = error instanceof Error ? error.message : 'The list could not be loaded' }

  return (
    <Page wide>
      <header><h1 className="text-3xl font-semibold">Configurators</h1><p className={`mt-1 ${soft}`}>Fence designers for contractors. Each company has its own look, products, requests and numbers.</p></header>
      {overdue ? <p role="alert" className={`${box} border-[#FF6A55]/50 text-sm`}>{overdue} {overdue === 1 ? 'delivery is' : 'deliveries are'} more than 15 minutes late. The timer that calls /api/fence/deliver is probably not running.</p> : null}
      {problem ? <p role="alert" className={`${box} border-[#FF6A55]/50`}>{problem}</p> : <Create />}
      <ul className="grid gap-4">
        {list.map(({ company, settings, health, count }) => {
          const base = `/preview/configurators/${company.slug}`, pages = settings?.site.pages ?? 'website', open = pages === 'landing' ? landingPath(company.slug) : publicPath(company.slug), path = siteAddress() + open, landing = pages === 'website' ? null : siteAddress() + landingPath(company.slug), site = settings?.site.mainSite ?? settings?.office.website
          return (
            <li key={company.id} className={box}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words text-lg font-semibold"><Link href={base} className="underline-offset-4 hover:underline">{company.name}</Link></h2>
                  <p className="mt-0.5 text-sm"><span className={STATUS[company.status][1]}>{STATUS[company.status][0]}</span><span className="text-[#B4B1BB]">{company.mode === 'demo' ? ' · Demo' : ' · Real requests'}{site ? <> · <a className="break-all underline underline-offset-4 hover:text-white" href={site} target="_blank" rel="noreferrer">{site.replace(/^https:\/\//, '')}</a></> : ' · No website linked'}</span></p>
                </div>
                <div className="flex flex-wrap gap-2"><Link className={quiet} href={base}>Settings</Link><Link className={quiet} href={`${base}/launch`}>Setup and links</Link><Link className={quiet} href={`${base}/requests`}>Requests</Link><Link className={quiet} href={`${base}/stats`}>Statistics</Link></div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm lg:grid-cols-5">
                {([
                  ['Last update', when(company.updated_at)], ['Address coverage', settings ? coverage(settings.site) : 'Unknown'],
                  ['Requests', company.mode === 'demo' ? `${count.total}, demo requests stay in the browser` : String(count.total)], ['Last request', when(count.last)],
                ] as const).map(([label, value]) => <div key={label}><dt className="text-[#B4B1BB]">{label}</dt><dd className="mt-0.5">{value}</dd></div>)}
                <div><dt className="text-[#B4B1BB]">Health</dt><dd className={`mt-0.5 ${health.length ? 'text-[#F5C26B]' : 'text-[#6FDC9C]'}`}>{health.length ? health.join(', ') : 'Nothing to do'}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-4">
                {company.status === 'live' ? <><a className={quiet} href={open} target="_blank" rel="noreferrer">Open page</a>{landing ? <Copy label="Copy landing page link" text={landing} /> : null}{pages !== 'landing' ? <Copy label="Copy website link" text={path} /> : null}<Copy label="Copy first message" text={salesMessage(landing ?? `${path}?view=designer`)} /></> : <a className={quiet} href={`${base}/draft`} target="_blank" rel="noreferrer">Preview draft</a>}
                <Duplicate slug={company.slug} name={company.name} />
                <Do run={switchOff.bind(null, company.slug, company.status !== 'disabled')} ask={company.status === 'disabled' ? undefined : 'The public page stops working. Requests stay here.'} yes="Switch off">{company.status === 'disabled' ? 'Switch on' : 'Switch off'}</Do>
              </div>
            </li>
          )
        })}
      </ul>
    </Page>
  )
}

const salesMessage = (path: string) => `Hi, I'm with Elevaris. We made a fence designer that homeowners can use on a contractor's website. They pick a style, see it in 3D and send you the details. You can try it on your phone, no sign-up: ${path}\nWould something like this be useful on your site?`