import Link from 'next/link'
import type { ReactNode } from 'react'
import { strong } from '../ai-chat/ui'

export { box, field, quiet, Section, soft, strong } from '../ai-chat/ui'

export const Locked = () => (
  <div className="grid min-h-screen place-items-center bg-[#0C0B0E] p-6 text-white">
    <a href="/preview/login?next=/preview/configurators" className={strong}>Log in to open this page</a>
  </div>
)

export const STATUS = { draft: ['Draft', 'text-[#F5C26B]'], live: ['Live', 'text-[#6FDC9C]'], disabled: ['Switched off', 'text-[#B4B1BB]'] } as const
export const when = (value: string | null) => (value ? new Date(value).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' }) : 'Never')

export function Page({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <div className="min-h-screen bg-[#0C0B0E] px-4 pb-32 pt-8 text-white sm:px-8"><div className={`mx-auto grid gap-5 ${wide ? 'max-w-6xl' : 'max-w-5xl'} [&>*]:min-w-0`}>{children}</div></div>
}

const TABS = [['', 'Settings'], ['/launch', 'Setup and links'], ['/requests', 'Requests'], ['/stats', 'Statistics'], ['/versions', 'Versions']] as const

/** The company, its state and the way to its other pages. */
export function CompanyHead({ company, tab, action }: { company: { slug: string; name: string; mode: string; status: keyof typeof STATUS }; tab: (typeof TABS)[number][0]; action?: ReactNode }) {
  const base = `/preview/configurators/${company.slug}`
  return (
    <header className="grid gap-4">
      <Link href="/preview/configurators" className="justify-self-start text-sm text-[#B4B1BB] hover:text-white">← All configurators</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold sm:text-3xl">{company.name}</h1>
          <p className="mt-1 text-sm text-[#B4B1BB]"><span className={STATUS[company.status][1]}>{STATUS[company.status][0]}</span>{company.mode === 'demo' ? ' · Demo, sends nothing' : ' · Takes real requests'}</p>
        </div>
        {action}
      </div>
      <nav aria-label="Configurator" className="-mx-4 flex overflow-x-auto border-b border-white/10 px-4 sm:mx-0 sm:px-0">
        {TABS.map(([path, label]) => <Link key={path} href={base + path} aria-current={path === tab ? 'page' : undefined} className={`whitespace-nowrap border-b-2 px-3 py-3 text-sm ${path === tab ? 'border-[#FF6A55] text-white' : 'border-transparent text-[#B4B1BB] hover:text-white'}`}>{label}</Link>)}
      </nav>
    </header>
  )
}