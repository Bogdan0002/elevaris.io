'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Copy, ExternalLink, CheckCircle2, Search, Trash2, X } from 'lucide-react'
import { getGoogleReviewUrl } from '@/lib/previews/helpers'
import type { PreviewFunnel } from '@/lib/previews/funnel'
import { checkPreviewFit } from '@/lib/previews/template-fit'
import { MismatchPill, TemplateFamilyBadge } from '../TemplateFitPanel'

interface PreviewRow {
  id: string
  slug: string
  niche: string
  status: string
  created_at: string
  config: {
    templateId?: string
    business: { name: string; city: string; state: string; phone?: string }
    placeId: string
    googleBusinessProfile?: { primaryCategory?: string }
    services?: Array<string | { name?: string; description?: string }>
  }
  funnel: PreviewFunnel | null
  lastVisitAt?: string
  lookedAt?: string
}

const STAGES = [
  { value: '', label: 'Any stage' },
  { value: 'visited', label: 'Looked at it' },
  { value: 'seen', label: 'Saw the card' },
  { value: 'unseen', label: 'Looked, card not seen' },
  { value: 'offer', label: 'Opened the offer' },
  { value: 'cta', label: 'Clicked the button' },
  { value: 'paid', label: 'Paid' },
]

const VISITOR_CUTS = [
  { value: '0', label: 'Any number of visitors' },
  { value: '2', label: '2 or more visitors' },
  { value: '3', label: '3 or more visitors' },
  { value: '5', label: '5 or more visitors' },
]

function localDay(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dayWindow(day: string) {
  const start = new Date(`${day}T00:00:00`)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { seenFrom: start.toISOString(), seenTo: end.toISOString() }
}

const FUNNEL_STEPS: { key: keyof Omit<PreviewFunnel, 'lastSeenAt'>; label: string; title: string }[] = [
  { key: 'visitors', label: 'Visitors', title: 'Unique visitors who stayed at least 3 seconds' },
  { key: 'engaged', label: 'Engaged', title: 'Stayed 30+ seconds or scrolled halfway' },
  { key: 'offerImpressions', label: 'Seen', title: 'Sales bar / card was on screen for 1.5+ seconds (offer UI v2+)' },
  { key: 'offerOpens', label: 'Offer', title: 'Opened the detailed offer panel' },
  { key: 'ctaClicks', label: 'CTA', title: 'Clicked "Get my website live" (purchase CTA)' },
  { key: 'inquiries', label: 'Inquiry', title: 'Booked a call or sent the contact form' },
  { key: 'checkouts', label: 'Stripe', title: 'Followed the checkout button to Stripe' },
  { key: 'subscriptions', label: 'Paid', title: 'Completed subscription' },
]

function FunnelCell({ funnel }: { funnel: PreviewFunnel | null }) {
  if (!funnel) return <span className="text-xs text-foreground-muted">No visits yet</span>
  return (
    <div className="flex flex-wrap gap-1.5">
      {FUNNEL_STEPS.map((step) => {
        const value = funnel[step.key]
        return (
          <span
            key={step.key}
            title={step.title}
            className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
              value > 0
                ? step.key === 'subscriptions' ? 'bg-green-500/20 text-green-400' : 'bg-cyan-500/15 text-cyan-300'
                : 'bg-white/5 text-foreground-muted'
            }`}
          >
            {step.label} {value}
          </span>
        )
      })}
      {funnel.lastSeenAt && (
        <span className="w-full text-[11px] text-foreground-muted">
          Last activity {new Date(funnel.lastSeenAt).toLocaleString()}
        </span>
      )}
    </div>
  )
}

function ListPreviewsContent() {
  const router = useRouter()

  const [previews, setPreviews] = useState<PreviewRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [lookedOn, setLookedOn] = useState('')
  const [stage, setStage] = useState('')
  const [minVisitors, setMinVisitors] = useState('0')
  const [copied, setCopied] = useState<string | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [impressionsReady, setImpressionsReady] = useState(true)

  useEffect(() => {
    const fetchPreviews = async () => {
      setLoading(true)
      try {
        const params = new URLSearchParams()
        if (search) params.set('search', search)
        if (lookedOn) {
          const window = dayWindow(lookedOn)
          params.set('seenFrom', window.seenFrom)
          params.set('seenTo', window.seenTo)
        }
        if (stage) params.set('stage', stage)
        if (minVisitors !== '0') params.set('minVisitors', minVisitors)
        params.set('order', 'desc')
        params.set('_', String(Date.now()))

        const response = await fetch(`/api/previews/list?${params.toString()}`, {
          cache: 'no-store',
        })
        const data = await response.json()
        if (!response.ok || !Array.isArray(data)) {
          console.error('Failed to fetch previews:', data)
          setPreviews([])
          return
        }
        setPreviews(data)
      } catch (error) {
        console.error('Failed to fetch previews:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchPreviews()
  }, [search, lookedOn, stage, minVisitors])

  useEffect(() => {
    fetch(`/api/previews/stats?probe=1`, { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => setImpressionsReady(data.impressionsReady !== false))
      .catch(() => undefined)
  }, [])

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text)
    setCopied(type)
    setTimeout(() => setCopied(null), 2000)
  }

  const getPreviewUrl = (slug: string) => `https://elevaris.app/p/${slug}`
  const getReviewUrl = (placeId: string) => getGoogleReviewUrl(placeId)

  const handleDelete = async (preview: PreviewRow) => {
    if (deleteConfirm !== preview.id) {
      setDeleteConfirm(preview.id)
      return
    }

    setDeleting(preview.id)
    try {
      const response = await fetch('/api/previews/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: preview.slug }),
      })
      
      const data = await response.json()
      
      if (data.success) {
        // Remove from local state
        setPreviews(prev => prev.filter(p => p.id !== preview.id))
      } else {
        alert(`Failed to delete: ${data.error}`)
      }
    } catch (error) {
      console.error('Delete error:', error)
      alert('Failed to delete preview')
    } finally {
      setDeleting(null)
      setDeleteConfirm(null)
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0B0B] p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-foreground mb-2">
                Preview History
              </h1>
              <p className="text-foreground-secondary">
                {lookedOn ? `Looked on ${lookedOn} · latest look first` : 'Full history · newest first'}
                {!loading ? ` · ${previews.length} shown` : ''}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => router.push('/preview/stats')}
              >
                Statistics
              </Button>
              <Button
                variant="outline"
                onClick={() => router.push('/preview')}
              >
                Create New
              </Button>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9A9A9A] z-10" />
            <Input
              placeholder="Search by name, city, or slug..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50 focus-visible:ring-[#FF6A55]/50"
            />
          </div>

          <div className="mt-4 grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 md:grid-cols-4">
            <label className="text-xs text-[#9A9A9A]">
              Looked on
              <Input
                type="date"
                value={lookedOn}
                onChange={(event) => setLookedOn(event.target.value)}
                className="mt-1 border-white/10 bg-[#111111] text-white"
              />
            </label>
            <div className="flex items-end gap-2">
              <Button type="button" variant={lookedOn === localDay(new Date()) ? 'default' : 'outline'} onClick={() => setLookedOn(localDay(new Date()))}>
                Today
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const yesterday = new Date()
                  yesterday.setDate(yesterday.getDate() - 1)
                  setLookedOn(localDay(yesterday))
                }}
              >
                Yesterday
              </Button>
              <Button type="button" variant="outline" onClick={() => setLookedOn('')} disabled={!lookedOn}>
                Any day
              </Button>
            </div>
            <label className="text-xs text-[#9A9A9A]">
              Stage
              <select value={stage} onChange={(event) => setStage(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#111111] px-3 text-sm text-white">
                {STAGES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="text-xs text-[#9A9A9A]">
              Visitors
              <select value={minVisitors} onChange={(event) => setMinVisitors(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#111111] px-3 text-sm text-white">
                {VISITOR_CUTS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <p className="text-xs text-foreground-muted md:col-span-4">
              Looked on uses the day the page was opened, including a later return visit. Stage and visitors use the whole history of that preview.
            </p>
          </div>

          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-sm font-semibold text-foreground mb-2">Funnel steps</p>
            <p className="text-xs text-foreground-muted mb-3">
              Unique visitors only (one count per browser). Browsers that have opened the ops console are marked internal and not counted.
            </p>
            {!impressionsReady && (
              <p className="mb-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-100">
                Seen stays at 0 because the database is still rejecting offer impressions. Run supabase/migrations/004_offer_impressions.sql in Supabase, then new visits can count.
              </p>
            )}
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {FUNNEL_STEPS.map((step) => (
                <div key={step.key} className="rounded-xl border border-white/5 bg-black/20 px-3 py-2">
                  <div className="text-xs font-semibold text-cyan-300">{step.label}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-foreground-muted">{step.title}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-white/10 rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-foreground-secondary">
              Loading...
            </div>
          ) : previews.length === 0 ? (
            <div className="p-12 text-center text-foreground-secondary">
              No previews found
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-white/10">
                  <tr>
                    <th className="text-left p-4 text-sm font-semibold text-foreground-secondary">
                      Business Name
                    </th>
                    <th className="text-left p-4 text-sm font-semibold text-foreground-secondary">
                      Location
                    </th>
                    <th className="text-left p-4 text-sm font-semibold text-foreground-secondary">
                      Created
                    </th>
                    <th className="text-left p-4 text-sm font-semibold text-foreground-secondary">
                      Status
                    </th>
                    <th className="text-left p-4 text-sm font-semibold text-foreground-secondary">
                      Funnel
                    </th>
                    <th className="text-right p-4 text-sm font-semibold text-foreground-secondary">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {previews.map((preview) => {
                    const previewUrl = getPreviewUrl(preview.slug)
                    const reviewUrl = getReviewUrl(preview.config.placeId)
                    const fit = checkPreviewFit(preview.config)
                    return (
                      <tr
                        key={preview.id}
                        className="border-b border-white/5 hover:bg-white/5 transition-colors"
                      >
                        <td className="p-4">
                          <div className="font-medium text-foreground">
                            {preview.config.business.name}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            <TemplateFamilyBadge templateId={preview.config.templateId} />
                            <MismatchPill fit={fit} />
                          </div>
                          <div className="text-xs text-foreground-muted mt-1">
                            {preview.slug}
                          </div>
                        </td>
                        <td className="p-4 text-foreground-secondary">
                          <div>{preview.config.business.city}, {preview.config.business.state}</div>
                          {preview.config.business.phone && (
                            <a href={`tel:${preview.config.business.phone}`} className="mt-1 block text-xs text-cyan-300 hover:underline">
                              {preview.config.business.phone}
                            </a>
                          )}
                        </td>
                        <td className="p-4 text-foreground-secondary text-sm whitespace-nowrap">
                          {new Date(preview.created_at).toLocaleString()}
                        </td>
                        <td className="p-4">
                          <span
                            className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                              preview.status === 'preview'
                                ? 'bg-yellow-500/20 text-yellow-400'
                                : 'bg-green-500/20 text-green-400'
                            }`}
                          >
                            {preview.status}
                          </span>
                        </td>
                        <td className="p-4 min-w-[260px]">
                          <FunnelCell funnel={preview.funnel} />
                          {(preview.lookedAt || preview.lastVisitAt) && (
                            <div className="mt-1 text-[11px] text-foreground-muted">
                              {lookedOn ? 'Looked' : 'Last look'} {new Date(preview.lookedAt || preview.lastVisitAt || '').toLocaleString()}
                            </div>
                          )}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => window.open(previewUrl, '_blank')}
                              title="Open Preview"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                const mismatch = fit.issues.find((issue) => issue.level === 'error')
                                if (mismatch && !window.confirm(`${mismatch.message}\n\nCopy the link anyway?`)) return
                                copyToClipboard(previewUrl, `preview-${preview.id}`)
                              }}
                              title="Copy Preview Link"
                            >
                              {copied === `preview-${preview.id}` ? (
                                <CheckCircle2 className="h-4 w-4 text-green-400" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                copyToClipboard(reviewUrl, `review-${preview.id}`)
                              }
                              title="Copy Review Link"
                            >
                              {copied === `review-${preview.id}` ? (
                                <CheckCircle2 className="h-4 w-4 text-green-400" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </Button>
                            {/* Delete button with confirmation */}
                            {deleteConfirm === preview.id ? (
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDelete(preview)}
                                  disabled={deleting === preview.id}
                                  className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                                  title="Confirm Delete"
                                >
                                  {deleting === preview.id ? (
                                    <span className="animate-spin">⏳</span>
                                  ) : (
                                    <CheckCircle2 className="h-4 w-4" />
                                  )}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setDeleteConfirm(null)}
                                  className="text-gray-400 hover:text-gray-300"
                                  title="Cancel"
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(preview)}
                                className="text-red-400/60 hover:text-red-400 hover:bg-red-500/10"
                                title="Delete Preview"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ListPreviewsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#0B0B0B]">
        <div className="text-foreground-secondary">Loading...</div>
      </div>
    }>
      <ListPreviewsContent />
    </Suspense>
  )
}

