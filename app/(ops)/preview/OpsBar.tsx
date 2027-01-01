'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { logOut } from './login/actions'

const PAGES = [['/preview', 'Websites'], ['/preview/ai-chat', 'AI Chat'], ['/preview/configurators', 'Configurators'], ['/preview/fence-3d', 'Fence in 3D'], ['/preview/list', 'All previews'], ['/preview/stats', 'Statistics'], ['/preview/prospecting', 'Prospecting']]

/** The way around the ops pages. */
export function OpsBar() {
  const path = usePathname() || ''
  if (path === '/preview/login') return null
  return (
    <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0C0B0E] px-2 text-sm sm:px-6">
      <nav aria-label="Elevaris tools" className="flex min-w-0 overflow-x-auto">
        {PAGES.map(([href, label]) => {
          const here = href === '/preview' ? path === href : path.startsWith(href)
          return <Link key={href} href={href} aria-current={here ? 'page' : undefined} className={`whitespace-nowrap border-b-2 px-3 py-3.5 ${here ? 'border-[#FF6A55] text-white' : 'border-transparent text-[#B4B1BB] hover:text-white'}`}>{label}</Link>
        })}
      </nav>
      <form action={logOut}><button type="submit" className="whitespace-nowrap px-3 py-3.5 text-[#B4B1BB] hover:text-white">Log out</button></form>
    </div>
  )
}
