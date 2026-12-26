'use client'

import { useMemo, useState } from 'react'

type DemoPath = 'call' | 'quote'
type DemoStatus = 'idle' | 'missed' | 'texted' | 'replied' | 'saved' | 'opted-out' | 'closed' | 'quoted' | 'followed' | 'owner-set'

export function MissedCallDemo({
  businessName = 'the shop',
  customerLine = 'Can you check the brakes on my 2018 Civic this week?',
}: {
  businessName?: string
  customerLine?: string
}) {
  const [path, setPath] = useState<DemoPath>('call')
  const [status, setStatus] = useState<DemoStatus>('idle')
  const stopped = status === 'opted-out' || status === 'closed' || status === 'replied' || status === 'saved' || status === 'owner-set'

  const transcript = useMemo(() => {
    if (path === 'quote') {
      const lines = [`Pending estimate: ${customerLine}`]
      if (status === 'followed' || status === 'owner-set' || status === 'replied' || status === 'closed') {
        lines.push('Check-in: Just checking whether you still want that estimate.')
      }
      if (status === 'replied') lines.push('Customer reply: Yes, please follow up with me.')
      if (status === 'owner-set') lines.push('Owner status: Waiting on the customer.')
      if (status === 'closed') lines.push('Owner status: Closed. Follow-up stopped.')
      return lines
    }
    const lines: string[] = []
    if (status !== 'idle') lines.push('Missed call · 2:14 PM')
    if (status === 'texted' || status === 'replied' || status === 'saved' || status === 'opted-out' || status === 'closed') {
      lines.push(`${businessName}: Sorry we missed you. What can we help with?`)
    }
    if (status === 'replied' || status === 'saved' || status === 'closed') lines.push(`Customer: ${customerLine}`)
    if (status === 'saved') lines.push('Saved request · Next action: Call the customer back.')
    if (status === 'opted-out') lines.push('Customer opted out. Follow-up stopped.')
    if (status === 'closed') lines.push('Request closed. Follow-up stopped.')
    return lines
  }, [businessName, customerLine, path, status])

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#FF6A55]">Example only · No call or text will be sent.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => { setPath('call'); setStatus('idle') }} className={`rounded-full px-3 py-1.5 text-sm ${path === 'call' ? 'bg-white text-black' : 'border border-white/15 text-white/80'}`}>
          Try a missed call
        </button>
        <button type="button" onClick={() => { setPath('quote'); setStatus('quoted') }} className={`rounded-full px-3 py-1.5 text-sm ${path === 'quote' ? 'bg-white text-black' : 'border border-white/15 text-white/80'}`}>
          What if they ask for a quote?
        </button>
      </div>

      <div className="mt-4 min-h-[160px] space-y-2 rounded-xl bg-black/30 p-4 text-sm leading-relaxed text-white/85" aria-live="polite">
        {transcript.length === 0 ? <p className="text-white/50">Tap through the example. Nothing is sent to a real customer.</p> : transcript.map((line) => <p key={line}>{line}</p>)}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {path === 'call' && status === 'idle' && <DemoButton onClick={() => setStatus('missed')}>Show the missed call</DemoButton>}
        {path === 'call' && status === 'missed' && <DemoButton onClick={() => setStatus('texted')}>Show the shop text</DemoButton>}
        {path === 'call' && status === 'texted' && <DemoButton onClick={() => setStatus('replied')}>Show the customer reply</DemoButton>}
        {path === 'call' && status === 'replied' && <DemoButton onClick={() => setStatus('saved')}>Save the request</DemoButton>}
        {path === 'quote' && status === 'quoted' && <DemoButton onClick={() => setStatus('followed')}>Show one check-in</DemoButton>}
        {path === 'quote' && (status === 'followed' || status === 'replied') && <DemoButton onClick={() => setStatus('owner-set')}>Set owner status</DemoButton>}
        {!stopped && status !== 'idle' && status !== 'quoted' && (
          <>
            <DemoButton onClick={() => setStatus('opted-out')}>Customer opts out</DemoButton>
            <DemoButton onClick={() => setStatus('closed')}>Close the request</DemoButton>
          </>
        )}
        {path === 'quote' && status === 'followed' && <DemoButton onClick={() => setStatus('replied')}>Customer replies</DemoButton>}
        <DemoButton onClick={() => { setPath('call'); setStatus('idle') }}>Reset example</DemoButton>
      </div>
    </div>
  )
}

function DemoButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-lg border border-white/15 px-3 py-2 text-sm font-semibold text-white/90 hover:bg-white/5">
      {children}
    </button>
  )
}
