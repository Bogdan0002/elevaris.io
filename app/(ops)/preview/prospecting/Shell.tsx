'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { api } from './api'

const LINKS = [
  ['/preview/prospecting', 'Overview'],
  ['/preview/prospecting/campaigns', 'Campaigns'],
  ['/preview/prospecting/leads', 'Leads'],
  ['/preview/prospecting/call', 'Call Workspace'],
  ['/preview/prospecting/follow-ups', 'Follow-ups'],
  ['/preview/prospecting/activity', 'Activity'],
  ['/preview/prospecting/analytics', 'Analytics'],
  ['/preview/prospecting/settings', 'Settings'],
]

export function ProspectingShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() || ''
  const [badge, setBadge] = useState(0)
  useEffect(() => {
    api<{ badge: number }>('/api/prospecting/followups').then((data) => setBadge(data.badge || 0)).catch(() => undefined)
  }, [path])
  return (
    <div className="min-h-screen bg-[#0C0B0E] text-white">
      <div className="border-b border-white/10 px-3 sm:px-6">
        <nav aria-label="Prospecting" className="flex gap-1 overflow-x-auto">
          {LINKS.map(([href, label]) => {
            const here = href === '/preview/prospecting' ? path === href : path.startsWith(href)
            return (
              <Link key={href} href={href} aria-current={here ? 'page' : undefined} className={`whitespace-nowrap px-3 py-2.5 text-sm ${here ? 'text-white' : 'text-[#B4B1BB] hover:text-white'}`}>
                {label}{label === 'Follow-ups' && badge ? <span className="ml-1 rounded bg-[#F5C26B]/20 px-1.5 text-xs text-[#F5C26B]">{badge}</span> : null}
              </Link>
            )
          })}
        </nav>
      </div>
      <div className="px-3 py-5 sm:px-6">{children}</div>
    </div>
  )
}
