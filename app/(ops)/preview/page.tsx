'use client'

import { useState, useEffect, useMemo, useRef, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { createPreviewAction } from './actions'
import { generateContentAction } from './ai-actions'
import { generateFromDescriptionAction } from './ai-description-action'
import { getTemplateById, TEMPLATE_REGISTRY } from '@/lib/templates/registry'
import { Copy, ExternalLink, CheckCircle2, AlertCircle, Sparkles, Loader2, Clock, List, Building2 } from 'lucide-react'
import type { BusinessNiche, CleaningAudience, CleaningCategory, CleaningEnvironment } from '@/lib/previews/types'
import { CLEANING_CATEGORIES } from '@/lib/previews/cleaning-presentation'
import { AUTO_GOOGLE_CATEGORIES } from '@/lib/previews/auto-presentation'
import { CLEAN_GOOGLE_CATEGORY_LABELS } from '@/lib/previews/clean-presentation'
import { checkPreviewFit, checkTemplateFit, detectFamily, FAMILY_LABEL, TEMPLATE_FAMILY, type TemplateFamily, type TemplateFit } from '@/lib/previews/template-fit'
import { SPECIALTY_PROFILES, specialtyProfileFor } from '@/lib/previews/specialty'
import type { SpecialtyKey } from '@/lib/previews/specialty/types'
import { MismatchPill, TemplateFamilyBadge, TemplateFitPanel } from './TemplateFitPanel'
import { useRouter } from 'next/navigation'
import { SiteGenerator } from './SiteGenerator'

type OpsNiche = 'cleaning' | 'auto-repair' | 'heavy-equipment' | 'tire-wheel' | SpecialtyKey

const OPS_NICHES: Record<OpsNiche, { label: string; niche: 'cleaning' | 'auto-repair'; family: TemplateFamily; templateId: string; placeholder: string; hint: string }> = {
  cleaning: {
    label: 'Cleaning',
    niche: 'cleaning',
    family: 'cleaning',
    templateId: 'cleaning-v2',
    placeholder: 'Example: Mako Bros Window Cleaning, Window cleaning service, Orlando, FL. Phone +1 407-883-2877. 4.9 stars, 86 Google reviews. Residential window cleaning, pressure washing, soft washing, gutter cleaning. Serving Orlando, Winter Park, Maitland. Mon-Sat 8am-7pm. Paste the Google listing, categories, and any reviews here.',
    hint: 'Covers house, commercial, carpet, upholstery, tile, floors, pressure washing, windows, gutters, graffiti, ducts, dryer vents, chimneys, restoration, blasting, tanks, junk, pools, laundry, dry cleaning, car detailing, car washes, and boats. Include the Google category for the best hero photo.',
  },
  'auto-repair': {
    label: 'Auto Repair / Mechanic',
    niche: 'auto-repair',
    family: 'auto',
    templateId: 'auto-repair-v1',
    placeholder: 'Example: Ace Auto Repair, Auto repair shop, 1420 W Main St, Mesa, AZ. Phone (480) 555-0142. 4.8 stars, 212 Google reviews. Brakes, check engine diagnostics, A/C repair, transmission service, oil changes. Serving Mesa, Gilbert, Chandler. Mon-Fri 7:30am-6pm, Sat 8am-2pm. Paste the Google listing, categories, and any reviews here.',
    hint: 'Covers mechanics, auto repair, brakes, transmission, diesel, A/C, electrical, tune-up, radiator, muffler, oil change and alignment. Include the Google category for the best hero photo.',
  },
  'heavy-equipment': {
    label: 'Heavy Equipment / Diesel',
    niche: 'auto-repair',
    family: 'heavy',
    templateId: 'heavy-equipment-v1',
    placeholder: 'Example: D&E Equipment Repair LLC, Heavy equipment repair, 235 Greenleaf St, Gladewater, TX. Phone (903) 316-1996. 4.9 stars, 35 Google reviews. Heavy-duty equipment repair, diesel engines, mobile repair, truck, tractor and excavator repair. Serving Gladewater, Longview, Tyler. Paste the Google listing, categories, and any reviews here.',
    hint: 'Industrial layout for heavy equipment, diesel, truck, farm/tractor, construction equipment and mobile field repair.',
  },
  'tire-wheel': {
    label: 'Tire & Wheel Shop',
    niche: 'auto-repair',
    family: 'tire',
    templateId: 'tire-wheel-v1',
    placeholder: 'Example: Sulphur Tires and Wheels, Tire shop, 136 S Cities Service Hwy, Sulphur, LA 70663. Phone (337) 313-3562. New and used tires, aftermarket wheels and rims, mounting and balancing, flat repair, rotation, brakes. Same-day installation. Serving Sulphur, Lake Charles, Westlake. Mon-Sat 8 AM-7 PM, Sun 9 AM-6 PM. Paste the Google listing, categories, and any reviews here.',
    hint: 'Sales layout for tire dealers, used tire shops, wheel and rim stores and custom wheel shops: vehicle and tire-size quotes, new vs. used tires, wheel gallery and packages. Mention same-day installation only if the business offers it.',
  },
  ...(Object.fromEntries(
    SPECIALTY_PROFILES.map((profile) => [
      profile.key,
      {
        label: profile.industry,
        niche: 'auto-repair',
        family: profile.key,
        templateId: profile.templateId,
        placeholder: 'Paste the Google listing: business name, Google category, address, phone, services, areas served, hours and any reviews.',
        hint: `${profile.description}. Mention mobile service or insurance help only if the business offers it.`,
      },
    ]),
  ) as Record<SpecialtyKey, (typeof OPS_NICHES)['cleaning']>),
}

const NICHE_FOR_FAMILY: Record<TemplateFamily, OpsNiche> = {
  cleaning: 'cleaning',
  auto: 'auto-repair',
  heavy: 'heavy-equipment',
  tire: 'tire-wheel',
  ...(Object.fromEntries(SPECIALTY_PROFILES.map((profile) => [profile.key, profile.key])) as Record<SpecialtyKey, OpsNiche>),
}

const AUTO_PLACEHOLDER =
  'Paste the Google listing: business name, Google category, address, phone, services, areas served, hours and any reviews. The template is picked automatically from what the business is (cleaning, mechanic, heavy equipment, tires, auto glass, body shop, performance, diesel engines).'

const confirmMismatch = (fit: TemplateFit | null | undefined, action: string) => {
  const error = fit?.issues.find((issue) => issue.level === 'error')
  return !error || window.confirm(`${error.message}\n\n${action} anyway?`)
}

function OpsConsoleContent() {
  const searchParams = useSearchParams()
  const key = searchParams.get('key')
  const [hostname, setHostname] = useState<string>('')

  useEffect(() => {
    // Get hostname on client side
    setHostname(window.location.hostname)
  }, [])

  // Access gate - check against server-side env var
  // Note: In production, this should be server-side validated
  const OPS_KEY = process.env.NEXT_PUBLIC_OPS_KEY || ''
  const isAuthorized = key && key === OPS_KEY
  const isOpsSubdomain = hostname.startsWith('ops.')

  const [older, setOlder] = useState(false)
  const [companyDescription, setCompanyDescription] = useState('')
  const [nicheChoice, setNicheChoice] = useState<OpsNiche | 'auto'>('auto')
  const detectedNiche = useMemo(() => {
    if (companyDescription.trim().length <= 40) return undefined
    const family = detectFamily({ description: companyDescription }).family
    return family ? NICHE_FOR_FAMILY[family] : undefined
  }, [companyDescription])
  const selectedNiche: OpsNiche = nicheChoice === 'auto' ? detectedNiche || 'cleaning' : nicheChoice
  const nicheUndecided = nicheChoice === 'auto' && !detectedNiche
  const [formData, setFormData] = useState({
    templateId: 'cleaning-v2',
    niche: 'cleaning' as BusinessNiche,
    businessName: '',
    city: '',
    state: '',
    phone: '',
    address: '',
    placeId: '',
    offerText: '',
    offerBadge: '',
    primaryColor: '#0EA5E9',
    accentColor: '#10B981',
    services: '',
    areasServed: '',
    hours: '',
    lat: '',
    lng: '',
    radiusMiles: '15',
    // New fields for enhanced content
    heroHeadline: '',
    heroSubheadline: '',
    aboutStory: '',
    primaryCategory: 'residential-cleaning' as CleaningCategory,
    secondaryCategories: '',
    audience: 'residential' as CleaningAudience,
    environment: 'interior' as CleaningEnvironment,
    reviewsText: '',
    googleRating: '',
    googleReviewCount: '',
    gbpCategory: '',
    mobileService: false,
    insuranceHelp: false,
    shopUrl: '',
    shopBrands: '',
    updateExisting: false,
  })

  const [loading, setLoading] = useState(false)
  const [aiGenerating, setAiGenerating] = useState(false)
  const [formGenerated, setFormGenerated] = useState(false)
  const [result, setResult] = useState<{
    success: boolean
    slug?: string
    previewUrl?: string
    reviewUrl?: string
    templateName?: string
    error?: string
    conflict?: boolean
  } | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [submittedFit, setSubmittedFit] = useState<TemplateFit | null>(null)
  const [recentPreviews, setRecentPreviews] = useState<Array<{
    id: string
    slug: string
    config: any
    created_at: string
  }>>([])
  const [loadingRecent, setLoadingRecent] = useState(false)
  const historyListRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  const scrollHistoryToTop = () => {
    requestAnimationFrame(() => {
      const el = historyListRef.current
      if (el) el.scrollTop = 0
    })
  }

  const fetchPreviewHistory = async (opts?: { silent?: boolean }) => {
    if (!key) return
    if (!opts?.silent) setLoadingRecent(true)
    try {
      // Full history, newest → oldest so recent previews stay at the top
      const response = await fetch(
        `/api/previews/list?order=desc&key=${encodeURIComponent(key)}&_=${Date.now()}`,
        { cache: 'no-store' },
      )
      const data = await response.json()
      if (!response.ok || !Array.isArray(data)) {
        console.error('Failed to fetch preview history:', data)
        return
      }
      setRecentPreviews(data)
      scrollHistoryToTop()
    } catch (error) {
      console.error('Failed to fetch preview history:', error)
    } finally {
      if (!opts?.silent) setLoadingRecent(false)
    }
  }

  useEffect(() => {
    if (!isAuthorized || !key) return
    fetchPreviewHistory()
  }, [isAuthorized, key])

  const descriptionFit = useMemo(
    () => companyDescription.trim().length > 40 && !nicheUndecided
      ? checkTemplateFit({ templateId: OPS_NICHES[selectedNiche].templateId, description: companyDescription })
      : null,
    [companyDescription, selectedNiche, nicheUndecided],
  )

  const formFit = useMemo(
    () => formGenerated
      ? checkTemplateFit({
          templateId: formData.templateId,
          businessName: formData.businessName,
          gbpCategory: formData.gbpCategory,
          services: formData.services.split(/\n\s*\n/).map((block) => block.split('\n')[0]?.trim() || '').filter(Boolean),
          description: companyDescription,
          city: formData.city,
          phone: formData.phone,
          placeId: formData.placeId,
        })
      : null,
    [formGenerated, formData, companyDescription],
  )

  const selectNiche = (niche: OpsNiche) => {
    setNicheChoice(niche)
    setFormData((current) => ({ ...current, niche: OPS_NICHES[niche].niche, templateId: OPS_NICHES[niche].templateId }))
  }

  const fixFormTemplate = (templateId: string) => {
    const family = TEMPLATE_FAMILY[templateId]?.family
    if (!family) return
    const crossFamily = (family === 'cleaning') !== (TEMPLATE_FAMILY[formData.templateId]?.family === 'cleaning')
    if (crossFamily) {
      // Copy was generated for the wrong niche: switch and send the operator back to regenerate.
      selectNiche(NICHE_FOR_FAMILY[family])
      setFormGenerated(false)
      return
    }
    setFormData((current) => ({ ...current, templateId, niche: getTemplateById(templateId)?.niche || current.niche }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!confirmMismatch(formFit, 'Create the preview')) return
    setLoading(true)
    setResult(null)

    try {
      // Parse services - format is "Service Name\nDescription\n\nNext Service..."
      const services = formData.services.split(/\n\s*\n/).map((block) => {
        const [name, ...rest] = block.split('\n').map((line) => line.trim()).filter(Boolean)
        return { name, description: rest.join(' ') }
      }).filter((service) => service.name)
      
      const areasServed = formData.areasServed
        .split('\n')
        .map((a) => a.trim())
        .filter((a) => a.length > 0)

      const response = await createPreviewAction({
        templateId: formData.templateId,
        niche: formData.niche,
        businessName: formData.businessName,
        city: formData.city,
        state: formData.state,
        phone: formData.phone,
        address: formData.address || undefined,
        placeId: formData.placeId,
        offerText: formData.offerText,
        offerBadge: formData.offerBadge || undefined,
        primaryColor: formData.primaryColor,
        accentColor: formData.accentColor,
        services,
        areasServed,
        hours: formData.hours || undefined,
        lat: formData.lat ? parseFloat(formData.lat) : undefined,
        lng: formData.lng ? parseFloat(formData.lng) : undefined,
        radiusMiles: formData.radiusMiles
          ? parseFloat(formData.radiusMiles)
          : undefined,
        sampleReviews: formData.reviewsText.split('\n').map((line) => {
          const [name, stars, text, source] = line.split('|').map((part) => part.trim())
          if (!name || !text) return null
          return {
            name,
            stars: Number(stars) || 5,
            text,
            kind: 'genuine' as const,
            source: source === 'google' ? 'google' as const : 'operator' as const,
          }
        }).filter((review): review is NonNullable<typeof review> => Boolean(review)),
        heroHeadline: formData.heroHeadline || undefined,
        heroSubheadline: formData.heroSubheadline || undefined,
        aboutStory: formData.aboutStory || undefined,
        cleaningProfile: formData.niche !== 'cleaning' ? undefined : {
          primaryCategory: formData.primaryCategory,
          secondaryCategories: formData.secondaryCategories.split(',').map((item) => item.trim()).filter((item): item is CleaningCategory => CLEANING_CATEGORIES.includes(item as CleaningCategory)),
          audience: formData.audience,
          environment: formData.environment,
          assetCollection: formData.primaryCategory,
        },
        googleBusinessProfile: {
          placeId: formData.placeId || undefined,
          rating: formData.googleRating ? Number(formData.googleRating) : undefined,
          reviewCount: formData.googleReviewCount ? Number(formData.googleReviewCount) : undefined,
          primaryCategory: formData.gbpCategory || undefined,
        },
        features: { mobileService: formData.mobileService, insuranceHelp: formData.insuranceHelp },
        shop: specialtyProfileFor(formData.templateId)?.hero.shopCta && formData.shopUrl.trim()
          ? { url: formData.shopUrl.trim(), brands: formData.shopBrands.split(',') }
          : undefined,
        updateExisting: formData.updateExisting,
      })

      setResult(response)
      setSubmittedFit(response.success ? formFit : null)
      
      // Refresh full history after successful creation (newest lands at the top)
      if (response.success) {
        fetchPreviewHistory({ silent: true })
      }
    } catch (error) {
      setResult({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateFromDescription = async () => {
    if (!companyDescription.trim()) {
      alert('Please enter a company description.')
      return
    }
    if (nicheUndecided) {
      alert('Could not tell the industry from the description. Pick the niche manually.')
      return
    }
    if (!confirmMismatch(descriptionFit, 'Generate')) return

    setAiGenerating(true)
    setResult(null)
    setFormData((current) => ({
      ...current,
      services: '',
      reviewsText: '',
      aboutStory: '',
      heroHeadline: '',
      heroSubheadline: '',
    }))
    try {
        const aiResult = await generateFromDescriptionAction({
        description: companyDescription,
        placeId: formData.placeId || undefined,
          niche: OPS_NICHES[selectedNiche].niche,
          templateId: OPS_NICHES[selectedNiche].templateId,
      })

      if (aiResult.success && aiResult.data) {
        const data = aiResult.data
        // Auto-fill form with generated data (now includes more fields)
        setFormData({
          ...formData,
          niche: data.niche,
          templateId: OPS_NICHES[selectedNiche].templateId,
          businessName: data.business.name,
          city: data.business.city,
          state: data.business.state,
          phone: data.business.phone,
          address: data.business.address || '',
          offerText: data.offer.shortText,
          offerBadge: data.offer.badge || '',
          primaryColor: data.branding.primaryColor,
          accentColor: data.branding.accentColor,
          services: data.services.map(s => `${s.name}\n${s.description}${s.features?.length ? '\n• ' + s.features.join('\n• ') : ''}`).join('\n\n'),
          areasServed: data.areasServed.join('\n'),
          hours: data.hours || '',
          heroHeadline: data.heroHeadline || '',
          heroSubheadline: data.heroSubheadline || '',
          aboutStory: data.aboutStory || '',
          primaryCategory: data.cleaningProfile?.primaryCategory || formData.primaryCategory,
          secondaryCategories: (data.cleaningProfile?.secondaryCategories || []).join(', '),
          audience: data.cleaningProfile?.audience || formData.audience,
          environment: data.cleaningProfile?.environment || formData.environment,
          reviewsText: (data.sampleReviews || []).map((review) => `${review.name} | ${review.stars} | ${review.text} | ${review.source}`).join('\n'),
          googleRating: data.googleBusinessProfile?.rating ? String(data.googleBusinessProfile.rating) : '',
          googleReviewCount: data.googleBusinessProfile?.reviewCount ? String(data.googleBusinessProfile.reviewCount) : '',
          gbpCategory: data.googleBusinessProfile?.primaryCategory || '',
          placeId: data.googleBusinessProfile?.placeId || formData.placeId,
          mobileService: data.features?.mobileService === true,
          insuranceHelp: data.features?.insuranceHelp === true,
          updateExisting: false,
        })
        setFormGenerated(true)
      } else {
        setResult({
          success: false,
          error: aiResult.error || 'Failed to generate content',
        })
      }
    } catch (error) {
      setResult({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    } finally {
      setAiGenerating(false)
    }
  }

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text)
    setCopied(type)
    setTimeout(() => setCopied(null), 2000)
  }

  if (!isAuthorized) {
    const opsKey = OPS_KEY || 'your-ops-key'
    const currentUrl = typeof window !== 'undefined' ? window.location.href : ''
    const separator = currentUrl.includes('?') ? '&' : '?'
    const urlWithKey = `${currentUrl.split('?')[0]}${separator}key=${opsKey}`
    
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-50 p-4">
        <div className="text-center space-y-6 max-w-md">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-100">
            <AlertCircle className="h-8 w-8 text-red-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 mb-2">Unauthorized</h1>
            <p className="text-slate-600">
              Access denied. Please provide a valid key.
            </p>
          </div>
          {isOpsSubdomain && (
            <div className="mt-6 p-5 bg-white rounded-xl border border-slate-200 shadow-sm text-left">
              <p className="text-sm font-medium text-slate-700 mb-3">
                Access this page with:
              </p>
              <code className="block text-xs text-blue-600 break-all bg-blue-50 p-3 rounded-lg border border-blue-100 mb-3 font-mono">
                {urlWithKey}
              </code>
              <p className="text-xs text-slate-500">
                Or add <code className="text-blue-600 font-mono bg-blue-50 px-1.5 py-0.5 rounded">?key={opsKey}</code> to your URL
              </p>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0B0B0B] via-[#111111] to-[#0B0B0B] p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-4xl font-bold text-white mb-2">
                Preview Generator
              </h1>
              <p className="text-[#CFCFCF]">
                Paste a business and get a finished draft to check
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => router.push(`/preview/stats?key=${key}`)}
                className="border-[#FF6A55]/30 hover:bg-[#FF6A55]/10 text-[#FF6A55]"
              >
                Statistics
              </Button>
              <Button
                variant="outline"
                onClick={() => router.push(`/preview/list?key=${key}`)}
                className="border-[#FF6A55]/30 hover:bg-[#FF6A55]/10 text-[#FF6A55]"
              >
                <List className="h-4 w-4 mr-2" />
                View All Previews
              </Button>
            </div>
          </div>
        </div>

        <div className="mb-6 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-white/10 bg-[#141216] p-1" role="group" aria-label="Generator">
          <button type="button" aria-pressed={!older} onClick={() => setOlder(false)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${older ? 'text-[#A8A5AE] hover:text-white' : 'bg-white/10 text-white'}`}>Vehicles and cleaning</button>
          <button type="button" aria-pressed={older} onClick={() => setOlder(true)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${older ? 'bg-white/10 text-white' : 'text-[#A8A5AE] hover:text-white'}`}>Other businesses and older designs</button>
        </div>
        <div className={older ? 'hidden' : ''}><SiteGenerator opsKey={key || ''} onPublished={() => fetchPreviewHistory({ silent: true })} onOther={() => setOlder(true)} /></div>

        <div className={older ? 'grid grid-cols-1 lg:grid-cols-2 gap-8' : 'hidden'}>
          {/* Left: Form */}
          <div className="space-y-6">
            {/* Step 1: Company Description Input */}
            {!formGenerated && (
              <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-[#FF6A55]/30 rounded-2xl shadow-lg shadow-[#FF6A55]/10 p-6 space-y-4">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF6A55]/20 to-[#7B63FF]/20 flex items-center justify-center">
                    <Sparkles className="h-5 w-5 text-[#FF6A55]" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-white">
                      Company Description
                    </h2>
                    <p className="text-sm text-[#9A9A9A]">
                      Paste all company details here (name, location, services, etc.)
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-white mb-2 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#FF6A55]" />
                    Industry / Niche
                  </label>
                  <select
                    value={nicheChoice}
                    onChange={(event) => {
                      const value = event.target.value as OpsNiche | 'auto'
                      if (value === 'auto') setNicheChoice('auto')
                      else selectNiche(value)
                    }}
                    className="h-11 w-full cursor-pointer appearance-none rounded-lg border border-[#FF6A55]/30 bg-[#111111] px-4 text-sm font-semibold text-white focus:border-[#FF6A55] focus:outline-none"
                  >
                    <option value="auto">Auto-detect from description (recommended)</option>
                    {(Object.keys(OPS_NICHES) as OpsNiche[]).map((niche) => (
                      <option key={niche} value={niche}>
                        {OPS_NICHES[niche].label}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-[#9A9A9A] mt-1.5">
                    {nicheChoice === 'auto' ? (
                      companyDescription.trim().length <= 40 ? (
                        'Paste the description. The right template is picked from what the business is; override it here only if the guess is wrong.'
                      ) : detectedNiche ? (
                        <>
                          Detected <span className="font-semibold text-white">{OPS_NICHES[detectedNiche].label}</span> · uses {getTemplateById(OPS_NICHES[detectedNiche].templateId)?.name || OPS_NICHES[detectedNiche].templateId}. {OPS_NICHES[detectedNiche].hint}
                        </>
                      ) : (
                        <span className="text-amber-300">Could not tell the industry from this description. Pick the niche from the list.</span>
                      )
                    ) : (
                      OPS_NICHES[nicheChoice].hint
                    )}
                  </p>
                </div>

                <Textarea
                  value={companyDescription}
                  onChange={(e) => setCompanyDescription(e.target.value)}
                  placeholder={nicheChoice === 'auto' ? AUTO_PLACEHOLDER : OPS_NICHES[nicheChoice].placeholder}
                  rows={12}
                  className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50"
                />
                {descriptionFit && (
                  descriptionFit.issues.some((issue) => issue.fixTemplateId)
                    ? (
                      <TemplateFitPanel
                        fit={descriptionFit}
                        templateId={OPS_NICHES[selectedNiche].templateId}
                        onFixTemplate={(templateId) => {
                          const family = TEMPLATE_FAMILY[templateId]?.family
                          if (family) selectNiche(NICHE_FOR_FAMILY[family])
                        }}
                      />
                    )
                    : (
                      <p className="text-xs text-[#9A9A9A]">
                        Detected: <span className="font-semibold text-white">{descriptionFit.detectedFamily ? FAMILY_LABEL[descriptionFit.detectedFamily] : 'unclear'}</span>
                        {descriptionFit.detectedFamily && OPS_NICHES[selectedNiche].family === descriptionFit.detectedFamily && ' · matches the selected niche'}
                      </p>
                    )
                )}
                <Button
                  type="button"
                  onClick={handleGenerateFromDescription}
                  disabled={aiGenerating || !companyDescription.trim() || nicheUndecided}
                  className="w-full h-12 text-base font-semibold bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] hover:from-[#FF7A65] hover:to-[#8B73FF] text-white shadow-lg shadow-[#FF6A55]/30 hover:shadow-xl hover:shadow-[#FF6A55]/40 transition-all"
                >
                  {aiGenerating ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 className="h-5 w-5 animate-spin" />
                      AI is generating your content...
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <Sparkles className="h-5 w-5" />
                      Generate Preview Content
                    </span>
                  )}
                </Button>
                {result?.error && (
                  <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                    <p className="text-sm text-red-400">{result.error}</p>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Generated Form (editable) */}
            {formGenerated && (
              <form onSubmit={handleSubmit} className="space-y-6">
              {/* Template Selection */}
              <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-[#FF6A55]/30 rounded-2xl shadow-lg shadow-[#FF6A55]/10 p-6">
                <label className="block text-sm font-medium text-white mb-2">
                  Template *
                </label>
                <div className="relative">
                  <select
                    required
                    value={formData.templateId}
                    onChange={(e) =>
                      setFormData({ ...formData, templateId: e.target.value, niche: getTemplateById(e.target.value)?.niche || formData.niche })
                    }
                    className="appearance-none flex h-12 w-full rounded-md border border-[#FF6A55]/30 bg-[#111111] text-white px-4 py-2 pr-10 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A55]/50 focus-visible:border-[#FF6A55] disabled:cursor-not-allowed disabled:opacity-50 transition-all hover:border-[#FF6A55]/50 cursor-pointer"
                  >
                    {(Object.keys(FAMILY_LABEL) as TemplateFamily[]).map((family) => (
                      <optgroup key={family} label={FAMILY_LABEL[family]} className="bg-[#111111] text-[#9A9A9A]">
                        {TEMPLATE_REGISTRY.filter((template) => TEMPLATE_FAMILY[template.id]?.family === family).map((template) => (
                          <option key={template.id} value={template.id} className="bg-[#111111] text-white">
                            {template.id === 'universal-v1' ? 'Universal V1 (legacy, renders Cleaning V1)' : template.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <svg
                      className="h-5 w-5 text-[#FF6A55]"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                </div>
                {formFit && (
                  <div className="mt-4">
                    <TemplateFitPanel
                      fit={formFit}
                      templateId={formData.templateId}
                      onFixTemplate={fixFormTemplate}
                      onFixGbpCategory={(category) => setFormData((current) => ({ ...current, gbpCategory: category }))}
                    />
                  </div>
                )}
                {specialtyProfileFor(formData.templateId) && (
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#CFCFCF]">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={formData.mobileService} onChange={(e) => setFormData({ ...formData, mobileService: e.target.checked })} className="accent-[#FF6A55]" />
                      Offers mobile / on-site service
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={formData.insuranceHelp} onChange={(e) => setFormData({ ...formData, insuranceHelp: e.target.checked })} className="accent-[#FF6A55]" />
                      Helps with insurance claims
                    </label>
                    <p className="w-full text-xs text-[#9A9A9A]">Only tick what the business actually offers. Each one adds its own section.</p>
                  </div>
                )}
                {specialtyProfileFor(formData.templateId)?.hero.shopCta && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm text-[#CFCFCF]">
                      Online store link (optional)
                      <input
                        type="url"
                        value={formData.shopUrl}
                        onChange={(e) => setFormData({ ...formData, shopUrl: e.target.value })}
                        placeholder="https://… (e.g. their TireTutor shop)"
                        className="mt-1 w-full rounded-lg border border-[#FF6A55]/30 bg-[#0f0b0e] px-3 py-2 text-white placeholder:text-[#6b6b6b] focus:border-[#FF6A55] focus:outline-none"
                      />
                    </label>
                    <label className="block text-sm text-[#CFCFCF]">
                      Brands they carry (comma-separated)
                      <input
                        value={formData.shopBrands}
                        onChange={(e) => setFormData({ ...formData, shopBrands: e.target.value })}
                        placeholder="Michelin, Goodyear, Bridgestone"
                        className="mt-1 w-full rounded-lg border border-[#FF6A55]/30 bg-[#0f0b0e] px-3 py-2 text-white placeholder:text-[#6b6b6b] focus:border-[#FF6A55] focus:outline-none"
                      />
                    </label>
                    <p className="text-xs text-[#9A9A9A] sm:col-span-2">Adds &ldquo;{specialtyProfileFor(formData.templateId)?.hero.shopCta}&rdquo; buttons that open their existing store in a new tab. Must be an https link.</p>
                  </div>
                )}
              </div>

              {/* Business Info */}
              <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-[#FF6A55]/30 rounded-2xl shadow-lg shadow-[#FF6A55]/10 p-6 space-y-4">
                <div className="flex items-center justify-between pb-4 border-b border-[#FF6A55]/20">
                  <h2 className="text-xl font-semibold text-white">
                    Business Information
                  </h2>
                  <Button
                    type="button"
                    onClick={() => {
                      setFormGenerated(false)
                      setCompanyDescription('')
                    }}
                    variant="outline"
                    className="flex items-center gap-2 border-[#FF6A55]/30 hover:bg-[#FF6A55]/10 text-[#FF6A55]"
                  >
                    <Sparkles className="h-4 w-4" />
                    Regenerate
                  </Button>
                </div>
                <div>
                  <label className="block text-sm font-medium text-white mb-2">
                    Business Name *
                  </label>
                  <Input
                    required
                    value={formData.businessName}
                    onChange={(e) =>
                      setFormData({ ...formData, businessName: e.target.value })
                    }
                    placeholder="Elite Cleaning Services"
                    className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-white mb-2">
                      City *
                    </label>
                    <Input
                      required
                      value={formData.city}
                      onChange={(e) =>
                        setFormData({ ...formData, city: e.target.value })
                      }
                      placeholder="Los Angeles"
                      className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white mb-2">
                      State *
                    </label>
                    <Input
                      required
                      maxLength={2}
                      value={formData.state}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          state: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="CA"
                      className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-white mb-2">
                    Phone *
                  </label>
                  <Input
                    required
                    type="tel"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    placeholder="+1 555-123-4567"
                    className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white mb-2">
                    Street Address
                  </label>
                  <Input
                    value={formData.address}
                    onChange={(e) =>
                      setFormData({ ...formData, address: e.target.value })
                    }
                    placeholder="1420 W Main St, Mesa, AZ 85201"
                    className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white mb-2">
                    Google Place ID *
                  </label>
                  <Input
                    required
                    value={formData.placeId}
                    onChange={(e) =>
                      setFormData({ ...formData, placeId: e.target.value })
                    }
                    placeholder="ChIJN1t_tDeuEmsRUsoyG83frY4"
                    className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50 font-mono"
                  />
                  <p className="text-xs text-[#9A9A9A] mt-1.5">
                    Used to generate Google review button link
                  </p>
                </div>
              </div>

              {/* Offer */}
              <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-[#FF6A55]/30 rounded-2xl shadow-lg shadow-[#FF6A55]/10 p-6">
                <label className="block text-sm font-medium text-white mb-2">
                  Offer Text *
                </label>
                <Textarea
                  required
                  value={formData.offerText}
                  onChange={(e) =>
                    setFormData({ ...formData, offerText: e.target.value })
                  }
                  placeholder="First-time customers get 20% off!"
                  rows={3}
                  className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50"
                />
              </div>

              {/* Branding */}
              <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-[#FF6A55]/30 rounded-2xl shadow-lg shadow-[#FF6A55]/10 p-6 space-y-4">
                <h2 className="text-xl font-semibold text-white pb-4 border-b border-[#FF6A55]/20">
                  Branding
                </h2>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-white mb-2">
                      Primary Color
                    </label>
                    <div className="flex gap-2">
                      <Input
                        type="color"
                        value={formData.primaryColor}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            primaryColor: e.target.value,
                          })
                        }
                        className="w-16 h-12 p-1 cursor-pointer border-[#FF6A55]/30 bg-[#111111]"
                      />
                      <Input
                        value={formData.primaryColor}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            primaryColor: e.target.value,
                          })
                        }
                        placeholder="#FF6A55"
                        className="bg-[#111111] border-[#FF6A55]/30 text-white focus:border-[#FF6A55] focus:ring-[#FF6A55]/50 font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white mb-2">
                      Accent Color
                    </label>
                    <div className="flex gap-2">
                      <Input
                        type="color"
                        value={formData.accentColor}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            accentColor: e.target.value,
                          })
                        }
                        className="w-16 h-12 p-1 cursor-pointer border-[#FF6A55]/30 bg-[#111111]"
                      />
                      <Input
                        value={formData.accentColor}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            accentColor: e.target.value,
                          })
                        }
                        placeholder="#7B63FF"
                        className="bg-[#111111] border-[#FF6A55]/30 text-white focus:border-[#FF6A55] focus:ring-[#FF6A55]/50 font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-[#FF6A55]/30 rounded-2xl shadow-lg shadow-[#FF6A55]/10 p-6 space-y-4">
                <h2 className="text-xl font-semibold text-white">Classification</h2>
                {formData.niche === 'cleaning' && (<>
                <div className="grid gap-4 md:grid-cols-3">
                  <label className="text-sm text-white">Primary category
                    <select className="mt-2 w-full rounded-lg border border-[#FF6A55]/30 bg-[#111111] p-2" value={formData.primaryCategory} onChange={(e) => setFormData({ ...formData, primaryCategory: e.target.value as CleaningCategory })}>
                      {CLEANING_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                    </select>
                  </label>
                  <label className="text-sm text-white">Audience
                    <select className="mt-2 w-full rounded-lg border border-[#FF6A55]/30 bg-[#111111] p-2" value={formData.audience} onChange={(e) => setFormData({ ...formData, audience: e.target.value as CleaningAudience })}>
                      <option value="residential">residential</option>
                      <option value="commercial">commercial</option>
                      <option value="mixed">mixed</option>
                    </select>
                  </label>
                  <label className="text-sm text-white">Work type
                    <select className="mt-2 w-full rounded-lg border border-[#FF6A55]/30 bg-[#111111] p-2" value={formData.environment} onChange={(e) => setFormData({ ...formData, environment: e.target.value as CleaningEnvironment })}>
                      <option value="interior">interior</option>
                      <option value="exterior">exterior</option>
                      <option value="specialized">specialized</option>
                    </select>
                  </label>
                </div>
                <label className="block text-sm text-white">Secondary categories
                  <Input value={formData.secondaryCategories} onChange={(e) => setFormData({ ...formData, secondaryCategories: e.target.value })} placeholder="window-cleaning, exterior-cleaning" className="mt-2 bg-[#111111] border-[#FF6A55]/30 text-white" />
                </label>
                </>)}
                <div className="grid gap-4 md:grid-cols-3">
                  <Input value={formData.googleRating} onChange={(e) => setFormData({ ...formData, googleRating: e.target.value })} placeholder="Google rating" className="bg-[#111111] border-[#FF6A55]/30 text-white" />
                  <Input value={formData.googleReviewCount} onChange={(e) => setFormData({ ...formData, googleReviewCount: e.target.value })} placeholder="Google review count" className="bg-[#111111] border-[#FF6A55]/30 text-white" />
                  <Input value={formData.gbpCategory} onChange={(e) => setFormData({ ...formData, gbpCategory: e.target.value })} placeholder="Google category" list={formData.niche === 'auto-repair' ? 'auto-google-categories' : formData.niche === 'cleaning' ? 'clean-google-categories' : undefined} className="bg-[#111111] border-[#FF6A55]/30 text-white" />
                  <datalist id="auto-google-categories">
                    {Object.values(AUTO_GOOGLE_CATEGORIES).flat().map((label) => <option key={label} value={label} />)}
                  </datalist>
                  <datalist id="clean-google-categories">
                    {CLEAN_GOOGLE_CATEGORY_LABELS.map((label) => <option key={label} value={label} />)}
                  </datalist>
                </div>
                {formData.niche === 'auto-repair' && (
                  <p className="text-xs text-[#9A9A9A]">Google category picks the hero photo and headline style (e.g. Brake shop, Transmission shop, Tire shop).</p>
                )}
                {formData.niche === 'cleaning' && formData.templateId === 'cleaning-v2' && (
                  <p className="text-xs text-[#9A9A9A]">Google category picks the hero photo, quote questions, and layout (e.g. Carpet cleaning service, Chimney sweep, Laundromat).</p>
                )}
                <label className="block text-sm text-white">Supplied reviews
                  <Textarea value={formData.reviewsText} onChange={(e) => setFormData({ ...formData, reviewsText: e.target.value })} rows={4} placeholder="Name | 5 | Review text | google" className="mt-2 bg-[#111111] border-[#FF6A55]/30 text-white font-mono text-sm" />
                </label>
              </div>

              {/* Services */}
              <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-[#FF6A55]/30 rounded-2xl shadow-lg shadow-[#FF6A55]/10 p-6">
                <label className="block text-sm font-medium text-white mb-2">
                  Services * <span className="text-[#9A9A9A] font-normal">(one block per service: name, then description)</span>
                </label>
                <Textarea
                  required
                  value={formData.services}
                  onChange={(e) =>
                    setFormData({ ...formData, services: e.target.value })
                  }
                  placeholder="Residential Cleaning&#10;Thorough cleaning of homes and apartments...&#10;&#10;Commercial Cleaning&#10;Professional office and commercial space cleaning..."
                  rows={8}
                  className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50 font-mono text-sm"
                />
              </div>

              {/* Areas Served */}
              <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-[#FF6A55]/30 rounded-2xl shadow-lg shadow-[#FF6A55]/10 p-6">
                <label className="block text-sm font-medium text-white mb-2">
                  Areas Served * <span className="text-[#9A9A9A] font-normal">(5-15 areas, one per line)</span>
                </label>
                <Textarea
                  required
                  value={formData.areasServed}
                  onChange={(e) =>
                    setFormData({ ...formData, areasServed: e.target.value })
                  }
                  placeholder="Los Angeles&#10;Beverly Hills&#10;Santa Monica&#10;West Hollywood"
                  rows={6}
                  className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50 font-mono text-sm"
                />
              </div>

              {/* Optional Fields */}
              <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-[#FF6A55]/30 rounded-2xl shadow-lg shadow-[#FF6A55]/10 p-6 space-y-4">
                <h2 className="text-xl font-semibold text-white pb-4 border-b border-[#FF6A55]/20">
                  Optional
                </h2>
                <div>
                  <label className="block text-sm font-medium text-white mb-2">
                    Hours
                  </label>
                  <Input
                    value={formData.hours}
                    onChange={(e) =>
                      setFormData({ ...formData, hours: e.target.value })
                    }
                    placeholder="Mon-Fri: 8am-6pm, Sat: 9am-5pm"
                    className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50"
                  />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-white mb-2">
                      Latitude
                    </label>
                    <Input
                      type="number"
                      step="any"
                      value={formData.lat}
                      onChange={(e) =>
                        setFormData({ ...formData, lat: e.target.value })
                      }
                      placeholder="34.0522"
                      className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white mb-2">
                      Longitude
                    </label>
                    <Input
                      type="number"
                      step="any"
                      value={formData.lng}
                      onChange={(e) =>
                        setFormData({ ...formData, lng: e.target.value })
                      }
                      placeholder="-118.2437"
                      className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white mb-2">
                      Radius (miles)
                    </label>
                    <Input
                      type="number"
                      step="any"
                      value={formData.radiusMiles}
                      onChange={(e) =>
                        setFormData({ ...formData, radiusMiles: e.target.value })
                      }
                      placeholder="15"
                      className="bg-[#111111] border-[#FF6A55]/30 text-white placeholder:text-[#9A9A9A] focus:border-[#FF6A55] focus:ring-[#FF6A55]/50"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-white">
                <input type="checkbox" checked={formData.updateExisting} onChange={(e) => setFormData({ ...formData, updateExisting: e.target.checked })} />
                Update the existing preview if this business already has one
              </label>

              {/* Submit Button */}
              <Button 
                type="submit" 
                disabled={loading} 
                className="w-full h-12 text-base font-semibold bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] hover:from-[#FF7A65] hover:to-[#8B73FF] text-white shadow-lg shadow-[#FF6A55]/30 hover:shadow-xl hover:shadow-[#FF6A55]/40 transition-all"
                size="lg"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Generating Preview...
                  </span>
                ) : (
                  'Generate Preview'
                )}
              </Button>
            </form>
            )}
          </div>

          {/* Right: Preview Summary Card */}
          <div className="lg:sticky lg:top-8 h-fit">
            <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-[#FF6A55]/30 rounded-2xl shadow-lg shadow-[#FF6A55]/10 p-6 space-y-6">
              <div className="pb-4 border-b border-[#FF6A55]/20">
                <h2 className="text-xl font-semibold text-white">
                  Generated Output
                </h2>
                <p className="text-sm text-[#9A9A9A] mt-1">
                  {formGenerated ? 'Review and edit the generated content, then submit' : 'Paste company description to get started'}
                </p>
              </div>

              {result?.success ? (
                <div className="space-y-5">
                  <div className="flex items-center gap-3 p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
                    <CheckCircle2 className="h-5 w-5 text-green-400 flex-shrink-0" />
                    <span className="font-medium text-green-400">Preview generated successfully!</span>
                  </div>

                  {result.templateName && (
                    <div className="p-3 bg-[#111111] rounded-lg border border-[#FF6A55]/20">
                      <div className="text-xs text-[#9A9A9A] mb-1">Template</div>
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                        <TemplateFamilyBadge templateId={formData.templateId} />
                        {result.templateName}
                      </div>
                    </div>
                  )}
                  {submittedFit && submittedFit.issues.length > 0 && (
                    <TemplateFitPanel fit={submittedFit} templateId={formData.templateId} />
                  )}

                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-medium text-[#CFCFCF] mb-2 block uppercase tracking-wide">
                        Slug
                      </label>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 bg-[#111111] border border-[#FF6A55]/30 px-3 py-2 rounded-lg text-sm text-white font-mono">
                          {result.slug}
                        </code>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyToClipboard(result.slug!, 'slug')}
                          className="border-[#FF6A55]/30 hover:bg-[#FF6A55]/10 text-[#FF6A55]"
                        >
                          {copied === 'slug' ? (
                            <CheckCircle2 className="h-4 w-4 text-green-400" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-[#CFCFCF] mb-2 block uppercase tracking-wide">
                        Preview URL
                      </label>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 bg-[#111111] border border-[#FF6A55]/30 px-3 py-2 rounded-lg text-xs text-white break-all font-mono">
                          {result.previewUrl}
                        </code>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => confirmMismatch(submittedFit, 'Copy the link') && copyToClipboard(result.previewUrl!, 'preview')}
                          className="border-[#FF6A55]/30 hover:bg-[#FF6A55]/10 text-[#FF6A55] flex-shrink-0"
                        >
                          {copied === 'preview' ? (
                            <CheckCircle2 className="h-4 w-4 text-green-400" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-[#CFCFCF] mb-2 block uppercase tracking-wide">
                        Review URL
                      </label>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 bg-[#111111] border border-[#FF6A55]/30 px-3 py-2 rounded-lg text-xs text-white break-all font-mono">
                          {result.reviewUrl}
                        </code>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyToClipboard(result.reviewUrl!, 'review')}
                          className="border-[#FF6A55]/30 hover:bg-[#FF6A55]/10 text-[#FF6A55] flex-shrink-0"
                        >
                          {copied === 'review' ? (
                            <CheckCircle2 className="h-4 w-4 text-green-400" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-[#FF6A55]/20">
                    <Button
                      className="flex-1 bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] hover:from-[#FF7A65] hover:to-[#8B73FF] text-white shadow-md hover:shadow-lg"
                      onClick={() => window.open(result.previewUrl, '_blank')}
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Open Preview
                    </Button>
                  </div>
                </div>
              ) : result?.error ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
                    <AlertCircle className="h-5 w-5 text-red-400 flex-shrink-0" />
                    <span className="font-medium text-red-400">Error</span>
                  </div>
                  <p className="text-sm text-[#CFCFCF] bg-[#111111] p-3 rounded-lg border border-[#FF6A55]/20">
                    {result.error}
                  </p>
                  {result.conflict && (
                    <Button type="button" onClick={() => setFormData({ ...formData, updateExisting: true })}>
                      Enable update, then submit again
                    </Button>
                  )}
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#111111] mb-4 border border-[#FF6A55]/30">
                    <Sparkles className="h-8 w-8 text-[#FF6A55]" />
                  </div>
                  <p className="text-sm text-[#CFCFCF] font-medium">
                    {formGenerated ? 'Review the generated content and click "Generate Preview"' : 'Paste company description to get started'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full preview history — newest first */}
        {(loadingRecent || recentPreviews.length > 0) && (
          <div className="mt-8">
            <div className="bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] border border-[#FF6A55]/30 rounded-2xl shadow-lg shadow-[#FF6A55]/10 p-6">
              <div className="flex items-center justify-between mb-2 gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-[#FF6A55]" />
                  <h2 className="text-lg font-semibold text-white">Preview History</h2>
                  {!loadingRecent && (
                    <span className="text-xs font-medium text-[#9A9A9A]">
                      {recentPreviews.length} total · newest first
                    </span>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/preview/list?key=${key}`)}
                  className="border-[#FF6A55]/30 hover:bg-[#FF6A55]/10 text-[#FF6A55]"
                >
                  <List className="h-4 w-4 mr-1" />
                  Full list
                </Button>
              </div>
              <p className="text-xs text-[#9A9A9A] mb-4">
                Complete history. Newest previews appear at the top.
              </p>
              {loadingRecent ? (
                <div className="text-center py-4 text-[#9A9A9A]">Loading...</div>
              ) : (
                <div
                  ref={historyListRef}
                  className="space-y-2 max-h-[420px] overflow-y-auto pr-1"
                >
                  {recentPreviews.map((preview: any, index: number) => {
                    const previewUrl = `https://elevaris.app/p/${preview.slug}`
                    const date = new Date(preview.created_at).toLocaleString()
                    const businessName = preview.config?.business?.name || preview.slug
                    const city = preview.config?.business?.city || ''
                    const state = preview.config?.business?.state || ''
                    const isLatest = index === 0
                    const fit = checkPreviewFit(preview.config || {})
                    
                    return (
                      <div
                        key={preview.id}
                        className={`flex items-center justify-between p-3 bg-[#111111] rounded-lg border transition-all ${
                          isLatest
                            ? 'border-[#FF6A55]/60 shadow-[0_0_0_1px_rgba(255,106,85,0.15)]'
                            : 'border-[#FF6A55]/20 hover:border-[#FF6A55]/40'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <div className="font-medium text-white truncate">
                              {businessName}
                            </div>
                            {isLatest && (
                              <span className="shrink-0 rounded-full bg-[#FF6A55]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#FF6A55]">
                                Latest
                              </span>
                            )}
                            <TemplateFamilyBadge templateId={preview.config?.templateId} />
                            <MismatchPill fit={fit} />
                          </div>
                          <div className="text-sm text-[#9A9A9A]">
                            {city && state ? `${city}, ${state}` : preview.slug}
                            {' • '}
                            {date}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(previewUrl, '_blank')}
                            className="border-[#FF6A55]/30 hover:bg-[#FF6A55]/10 text-[#FF6A55]"
                          >
                            <ExternalLink className="h-3 w-3 mr-1" />
                            Open
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              if (confirmMismatch(fit, 'Copy the link')) copyToClipboard(previewUrl, `preview-${preview.id}`)
                            }}
                            className="border-[#FF6A55]/30 hover:bg-[#FF6A55]/10 text-[#FF6A55]"
                          >
                            {copied === `preview-${preview.id}` ? (
                              <CheckCircle2 className="h-3 w-3 text-green-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function OpsConsolePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-50">
        <div className="text-slate-600">Loading...</div>
      </div>
    }>
      <OpsConsoleContent />
    </Suspense>
  )
}


