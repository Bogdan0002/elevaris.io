'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AlertCircle, BarChart3, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { PreviewStats } from '@/lib/previews/stats'

const STAGES = [
  { value: '', label: 'Any stage' },
  { value: 'visited', label: 'Visited' },
  { value: 'engaged', label: 'Engaged' },
  { value: 'seen', label: 'Offer seen' },
  { value: 'offer', label: 'Offer opened' },
  { value: 'cta', label: 'CTA clicked' },
  { value: 'checkout', label: 'Checkout started' },
  { value: 'converted', label: 'Converted' },
]

const PRESETS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
]

function isoDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function daysAgo(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - (days - 1))
  return isoDate(date)
}

function rate(part: number, whole: number) {
  if (!whole) return '—'
  return `${Math.round((part / whole) * 100)}%`
}

function StatsContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const key = searchParams.get('key')
  const OPS_KEY = process.env.NEXT_PUBLIC_OPS_KEY || ''
  const isAuthorized = key && key === OPS_KEY

  const [preset, setPreset] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [niche, setNiche] = useState('')
  const [template, setTemplate] = useState('')
  const [status, setStatus] = useState('')
  const [stage, setStage] = useState('')
  const [search, setSearch] = useState('')
  const [stats, setStats] = useState<PreviewStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (preset === 'all') {
      setFrom('')
      setTo('')
      return
    }
    if (preset === 'custom') return
    setFrom(daysAgo(Number(preset)))
    setTo(isoDate(new Date()))
  }, [preset])

  useEffect(() => {
    if (!isAuthorized || !key) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setError('')
      try {
        const params = new URLSearchParams({ key, _: String(Date.now()) })
        if (from) params.set('from', from)
        if (to) params.set('to', to)
        if (niche) params.set('niche', niche)
        if (template) params.set('template', template)
        if (status) params.set('status', status)
        if (stage) params.set('stage', stage)
        if (search.trim()) params.set('search', search.trim())
        const response = await fetch(`/api/previews/stats?${params.toString()}`, { cache: 'no-store', signal: controller.signal })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Could not load stats')
        setStats(data)
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        setError(err instanceof Error ? err.message : 'Could not load stats')
      } finally {
        setLoading(false)
      }
    }, 200)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [isAuthorized, key, from, to, niche, template, status, stage, search])

  const cards = useMemo(() => {
    const totals = stats?.totals
    if (!totals) return []
    return [
      { label: 'Generated', value: totals.generated, detail: 'Previews created in this filter' },
      { label: 'Visited', value: totals.visited, detail: `${totals.visitors} unique visitors · ${rate(totals.visited, totals.generated)} of generated` },
      { label: 'Seen', value: totals.seen, detail: 'Offer bar or card stayed on screen' },
      { label: 'Offer opened', value: totals.offerOpens, detail: `${rate(totals.offerOpens, totals.visitors)} of visitors` },
      { label: 'CTA', value: totals.ctaClicks, detail: 'Clicked Get my website live' },
      { label: 'Checkout', value: totals.checkouts, detail: 'Started Stripe checkout' },
      { label: 'Converted', value: totals.converted, detail: `${rate(totals.converted, totals.generated)} of generated · paid` },
      { label: 'Sent', value: totals.sent, detail: 'Marked sent from ops' },
    ]
  }, [stats])

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B0B0B] p-4">
        <div className="text-center space-y-4">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
          <h1 className="text-2xl font-bold text-foreground">Unauthorized</h1>
          <p className="text-foreground-secondary">Access denied. Please provide a valid key.</p>
        </div>
      </div>
    )
  }

  const selectClass = 'h-10 rounded-lg border border-white/10 bg-[#111111] px-3 text-sm text-white'

  return (
    <div className="min-h-screen bg-[#0B0B0B] p-4 md:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#FF6A55]">
              <BarChart3 className="h-4 w-4" />
              Ops statistics
            </p>
            <h1 className="text-3xl font-bold text-white">Preview funnel</h1>
            <p className="mt-2 max-w-2xl text-sm text-[#9A9A9A]">
              Counts follow the previews created in the selected dates. Visitor numbers are unique browsers. Converted means a paid subscription.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => router.push(`/preview/list?key=${key}`)}>Preview list</Button>
            <Button variant="outline" onClick={() => router.push(`/preview?key=${key}`)}>Generator</Button>
          </div>
        </div>

        {stats && !stats.impressionsReady && (
          <div className="mb-6 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
            <p className="font-semibold">Seen stays at 0 because offer impressions are not being saved.</p>
            <p className="mt-1 text-amber-100/80">
              The live database still rejects the <code>offer_impression</code> event. Run <code>supabase/migrations/004_offer_impressions.sql</code> in the Supabase SQL editor. Until that runs, visitors, offer opens, and checkouts still count, and Seen cannot.
            </p>
          </div>
        )}

        <div className="mb-6 grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 md:grid-cols-4">
          <label className="text-xs text-[#9A9A9A]">
            Period
            <select value={preset} onChange={(event) => setPreset(event.target.value)} className={`${selectClass} mt-1 w-full`}>
              {PRESETS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              <option value="custom">Custom dates</option>
            </select>
          </label>
          <label className="text-xs text-[#9A9A9A]">
            From
            <Input type="date" value={from} onChange={(event) => { setPreset('custom'); setFrom(event.target.value) }} className="mt-1 border-white/10 bg-[#111111] text-white" />
          </label>
          <label className="text-xs text-[#9A9A9A]">
            To
            <Input type="date" value={to} onChange={(event) => { setPreset('custom'); setTo(event.target.value) }} className="mt-1 border-white/10 bg-[#111111] text-white" />
          </label>
          <label className="text-xs text-[#9A9A9A]">
            Stage
            <select value={stage} onChange={(event) => setStage(event.target.value)} className={`${selectClass} mt-1 w-full`}>
              {STAGES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className="text-xs text-[#9A9A9A]">
            Niche
            <select value={niche} onChange={(event) => setNiche(event.target.value)} className={`${selectClass} mt-1 w-full`}>
              <option value="">All niches</option>
              {(stats?.options.niches || []).map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-xs text-[#9A9A9A]">
            Template
            <select value={template} onChange={(event) => setTemplate(event.target.value)} className={`${selectClass} mt-1 w-full`}>
              <option value="">All templates</option>
              {(stats?.options.templates || []).map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-xs text-[#9A9A9A]">
            Status
            <select value={status} onChange={(event) => setStatus(event.target.value)} className={`${selectClass} mt-1 w-full`}>
              <option value="">All statuses</option>
              {(stats?.options.statuses || []).map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-xs text-[#9A9A9A]">
            Search
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, city, or slug" className="mt-1 border-white/10 bg-[#111111] text-white" />
          </label>
        </div>

        {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

        <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <div key={card.label} className="rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9A9A9A]">{card.label}</p>
              <p className="mt-2 text-3xl font-bold text-white">{loading && !stats ? '—' : card.value}</p>
              <p className="mt-1 text-xs text-[#9A9A9A]">{card.detail}</p>
            </div>
          ))}
        </div>

        <section className="mb-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <h2 className="text-sm font-semibold text-white">Offer experiment</h2>
          <p className="mt-1 text-xs text-[#9A9A9A]">
            Variant A keeps the current price-first offer. Variant B is the value-first presentation. Each preview stays on one variant. Events recorded before a UI version was stored follow the preview assignment.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-[#9A9A9A]">
                <tr>
                  <th className="pb-2 font-medium">Variant</th>
                  <th className="pb-2 font-medium">Previews</th>
                  <th className="pb-2 font-medium">Visitors</th>
                  <th className="pb-2 font-medium">Seen</th>
                  <th className="pb-2 font-medium">Opened</th>
                  <th className="pb-2 font-medium">15s+</th>
                  <th className="pb-2 font-medium">Pricing</th>
                  <th className="pb-2 font-medium">Contact</th>
                  <th className="pb-2 font-medium">Inquiry</th>
                  <th className="pb-2 font-medium">Checkout</th>
                  <th className="pb-2 font-medium">Paid</th>
                </tr>
              </thead>
              <tbody>
                {(stats?.byVariant || []).map((row) => (
                  <tr key={row.variant} className="border-t border-white/5 text-white/80">
                    <td className="py-2 font-medium text-white">{row.variant === 'a' ? 'A · Current' : 'B · Value-first'}</td>
                    <td className="py-2">{row.previews}</td>
                    <td className="py-2">{row.visitors}</td>
                    <td className="py-2">{row.offerImpressions}</td>
                    <td className="py-2">{row.offerOpens} · {rate(row.offerOpens, row.visitors)}</td>
                    <td className="py-2">{row.offerEngaged}</td>
                    <td className="py-2">{row.pricingViews}</td>
                    <td className="py-2">{row.contactClicks}</td>
                    <td className="py-2">{row.inquiries}</td>
                    <td className="py-2">{row.checkouts} · {rate(row.checkouts, row.visitors)}</td>
                    <td className="py-2">{row.subscriptions} · {rate(row.subscriptions, row.visitors)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-[#9A9A9A]">
            Scroll depth for Variant B: {(stats?.byVariant || []).find((row) => row.variant === 'b')?.scroll25 || 0} reached 25%, {(stats?.byVariant || []).find((row) => row.variant === 'b')?.scroll50 || 0} reached 50%, {(stats?.byVariant || []).find((row) => row.variant === 'b')?.scroll75 || 0} reached 75%, {(stats?.byVariant || []).find((row) => row.variant === 'b')?.scroll100 || 0} reached 100%.
            If the new event columns stay at 0 after live traffic, run <code>supabase/migrations/005_offer_experiment.sql</code>.
          </p>
        </section>

        <div className="mb-6 grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <h2 className="mb-3 text-sm font-semibold text-white">By template</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-[#9A9A9A]">
                  <tr>
                    <th className="pb-2 font-medium">Template</th>
                    <th className="pb-2 font-medium">Generated</th>
                    <th className="pb-2 font-medium">Visited</th>
                    <th className="pb-2 font-medium">Seen</th>
                    <th className="pb-2 font-medium">Converted</th>
                  </tr>
                </thead>
                <tbody>
                  {(stats?.byTemplate || []).map((row) => (
                    <tr key={row.templateId} className="border-t border-white/5 text-white/80">
                      <td className="py-2">{row.templateId}</td>
                      <td className="py-2">{row.generated}</td>
                      <td className="py-2">{row.visited}</td>
                      <td className="py-2">{row.seen}</td>
                      <td className="py-2">{row.converted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <h2 className="mb-3 text-sm font-semibold text-white">By day created</h2>
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-[#9A9A9A]">
                  <tr>
                    <th className="pb-2 font-medium">Date</th>
                    <th className="pb-2 font-medium">Generated</th>
                    <th className="pb-2 font-medium">Visited</th>
                    <th className="pb-2 font-medium">Converted</th>
                  </tr>
                </thead>
                <tbody>
                  {(stats?.byDay || []).slice(0, 30).map((row) => (
                    <tr key={row.date} className="border-t border-white/5 text-white/80">
                      <td className="py-2">{row.date}</td>
                      <td className="py-2">{row.generated}</td>
                      <td className="py-2">{row.visited}</td>
                      <td className="py-2">{row.converted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section className="overflow-hidden rounded-2xl border border-white/10">
          <div className="border-b border-white/10 px-4 py-3 text-sm text-[#9A9A9A]">
            {loading ? 'Loading previews…' : `${stats?.rows.length || 0} previews match these filters`}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-[#9A9A9A]">
                <tr>
                  <th className="p-3 font-medium">Business</th>
                  <th className="p-3 font-medium">Variant</th>
                  <th className="p-3 font-medium">Created</th>
                  <th className="p-3 font-medium">Visitors</th>
                  <th className="p-3 font-medium">Seen</th>
                  <th className="p-3 font-medium">Offer</th>
                  <th className="p-3 font-medium">CTA</th>
                  <th className="p-3 font-medium">Checkout</th>
                  <th className="p-3 font-medium">Converted</th>
                  <th className="p-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {(stats?.rows || []).map((row) => (
                  <tr key={row.id} className="border-t border-white/5 text-white/80">
                    <td className="p-3">
                      <div className="font-medium text-white">{row.name}</div>
                      <div className="text-xs text-[#9A9A9A]">{row.templateId} · {row.city}{row.state ? `, ${row.state}` : ''}</div>
                    </td>
                    <td className="p-3 uppercase">{row.variant}</td>
                    <td className="p-3 whitespace-nowrap">{new Date(row.createdAt).toLocaleDateString()}</td>
                    <td className="p-3">{row.funnel.visitors}</td>
                    <td className="p-3">{row.funnel.offerImpressions}</td>
                    <td className="p-3">{row.funnel.offerOpens}</td>
                    <td className="p-3">{row.funnel.ctaClicks}</td>
                    <td className="p-3">{row.funnel.checkouts}</td>
                    <td className="p-3">{row.funnel.subscriptions}</td>
                    <td className="p-3">
                      <a href={`https://elevaris.app/p/${row.slug}`} target="_blank" rel="noreferrer" className="inline-flex text-[#FF6A55]" title="Open preview">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}

export default function PreviewStatsPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#0B0B0B] text-[#9A9A9A]">Loading...</div>}>
      <StatsContent />
    </Suspense>
  )
}
