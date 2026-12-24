'use client'

import { FormEvent, useMemo, useState } from 'react'
import Script from 'next/script'
import { Menu, Phone, X } from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { PreviewAnalytics } from '../../cleaning/v1/PreviewAnalytics'
import { PreviewSalesCta } from '../../cleaning/v1/PreviewSalesCta'
import { FAQS, PHOTOS, PROBLEMS, SERVICES, areaSlug, photo, type ProblemId } from './content'

const NAV = [
  { href: '#problem', label: 'The problem' },
  { href: '#services', label: 'Services' },
  { href: '#area', label: 'Where you are' },
  { href: '#faq', label: 'Questions' },
  { href: '#contact', label: 'Contact' },
]

export function Site({ config, embedded = false, area }: { config: PreviewConfig; embedded?: boolean; area?: string }) {
  const isPreview = config.mode !== 'production'
  const showChat = !embedded && (isPreview || Boolean(config.features?.enableChat))
  const phone = config.business.phone
  const phoneDisplay = formatPhoneDisplay(phone)
  const tel = `tel:${formatPhoneLink(phone)}`
  const placeId = config.placeId || config.googleBusinessProfile?.placeId
  const reviewUrl = placeId ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}` : undefined
  const profileUrl = placeId ? `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}` : undefined
  const mapQuery = placeId ? `place_id:${placeId}` : [config.business.address, config.business.city, config.business.state].filter(Boolean).join(' ')
  const areas = config.areasServed || []
  const areaName = areas.find((name) => areaSlug(name, config.business.state) === area)
  const [menuOpen, setMenuOpen] = useState(false)
  const [problem, setProblem] = useState<ProblemId | null>(null)
  const [details, setDetails] = useState<Record<string, string>>({})
  const [areaQuery, setAreaQuery] = useState('')
  const [areaResult, setAreaResult] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const selected = PROBLEMS.find((item) => item.id === problem)

  const headline = areaName
    ? `Mobile mechanic service for drivers in ${areaName}.`
    : config.hero?.headline || 'No Runaround. Just Straightforward Auto Repair.'
  const subheadline = areaName
    ? `Straightshooters Mobile Mechanic is based in ${config.business.city}, Oklahoma. Ask whether the mechanic can come to ${areaName}.`
    : config.hero?.subheadline || 'Professional mobile mechanic services that come to you.'

  const nearby = useMemo(
    () => areas.filter((name) => name.toLowerCase() !== config.business.city.toLowerCase()),
    [areas, config.business.city],
  )

  function chooseProblem(id: ProblemId) {
    setProblem(id)
    setSent(false)
    document.getElementById('request')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function checkArea(event: FormEvent) {
    event.preventDefault()
    const query = areaQuery.trim()
    if (!query) {
      setAreaResult('Enter a town or address. Coverage is confirmed when you call or send the location.')
      return
    }
    const match = areas.find((name) => query.toLowerCase().includes(name.toLowerCase()))
    setDetails((current) => ({ ...current, location: query }))
    setAreaResult(
      match
        ? `${match} is a nearby town people ask about. Send the exact address with the request so the mechanic can confirm whether that stop is available. This check is not a guarantee.`
        : `Send ${query} with the request, or call. The mechanic confirms whether that location can be reached. This check does not promise coverage.`,
    )
  }

  function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') || '').trim()
    const caller = String(data.get('phone') || '').replace(/\D/g, '')
    if (!problem || !name || caller.length < 7) return
    setSent(true)
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F3EEE4] font-[family-name:var(--font-ss-sans)] text-[#1A211C] antialiased">
      <style>{`
        .ss-display { font-family: var(--font-ss-display), Georgia, serif; }
        .ss-topo {
          background-image:
            radial-gradient(circle at 20% 20%, rgba(28,58,46,0.05), transparent 28%),
            repeating-radial-gradient(circle at 80% 0%, transparent 0 18px, rgba(140,106,61,0.09) 19px 20px);
        }
      `}</style>

      <header className="fixed inset-x-0 top-10 z-30 border-b border-[#1C3A2E]/10 bg-[#F7F3EB]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
          <a href="#top" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center bg-[#1C3A2E] text-sm font-semibold tracking-wide text-[#F3EEE4]">SS</span>
            <span>
              <span className="ss-display block text-lg leading-none text-[#1C3A2E]">Straightshooters</span>
              <span className="text-[11px] uppercase tracking-[0.16em] text-[#8C6A3D]">Mobile Mechanic</span>
            </span>
          </a>
          <nav className="hidden items-center gap-5 text-sm text-[#1C3A2E] lg:flex">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} className="hover:text-[#8C6A3D]">{item.label}</a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <a href={tel} className="inline-flex h-11 items-center gap-2 bg-[#1C3A2E] px-4 text-sm font-semibold text-[#F7F3EB]">
              <Phone className="h-4 w-4" />
              <span className="hidden sm:inline">Call Your Mechanic</span>
              <span className="sm:hidden">Call</span>
            </a>
            <button type="button" className="inline-flex h-11 w-11 items-center justify-center border border-[#1C3A2E]/20 lg:hidden" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen((open) => !open)}>
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className="border-t border-[#1C3A2E]/10 px-4 py-3 lg:hidden">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} className="block py-2 text-[#1C3A2E]" onClick={() => setMenuOpen(false)}>{item.label}</a>
            ))}
          </div>
        )}
      </header>

      <div className="h-[69px]" aria-hidden />

      <main id="top">
        <section className="relative">
          <div className="relative min-h-[78vh] overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo(PHOTOS.hero, 2000)} alt="Example photo of a mechanic working on a vehicle outside a home, not a completed job for this business." className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#F3EEE4] via-[#F3EEE4]/88 to-[#F3EEE4]/10" />
            <div className="relative mx-auto flex min-h-[78vh] max-w-6xl items-end px-4 py-16 md:items-center md:px-6">
              <div className="max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#8C6A3D]">Mobile mechanic · {config.business.city}, Oklahoma</p>
                <h1 className="ss-display mt-4 text-4xl leading-[1.05] text-[#1C3A2E] md:text-6xl">{headline}</h1>
                <p className="mt-5 max-w-md text-lg leading-relaxed text-[#314038]">{subheadline}</p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <a href="#problem" className="inline-flex h-12 items-center justify-center bg-[#1C3A2E] px-6 text-sm font-semibold text-[#F7F3EB]">Request Mobile Service</a>
                  <a href={tel} className="inline-flex h-12 items-center justify-center border border-[#1C3A2E] px-6 text-sm font-semibold text-[#1C3A2E]">Call Your Mechanic</a>
                </div>
                <p className="mt-5 text-sm text-[#5C675F]">{phoneDisplay} · Based in {config.business.city}, Oklahoma</p>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-[#6D766F]">Example photograph. It is not a completed job from this business.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="problem" className="ss-topo scroll-mt-28 border-y border-[#1C3A2E]/10 py-16 md:py-24">
          <div className="mx-auto max-w-6xl px-4 md:px-6">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#8C6A3D]">Start with the vehicle</p>
            <h2 className="ss-display mt-3 max-w-2xl text-3xl text-[#1C3A2E] md:text-5xl">What&apos;s Going On With Your Vehicle?</h2>
            <p className="mt-4 max-w-2xl text-[#314038]">Pick the closest match. The request form asks for the details that problem usually needs. The answer is a next step, not a diagnosis.</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {PROBLEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => chooseProblem(item.id)}
                  className={`border px-4 py-5 text-left transition ${problem === item.id ? 'border-[#1C3A2E] bg-[#1C3A2E] text-[#F7F3EB]' : 'border-[#1C3A2E]/15 bg-[#FBF7F0] text-[#1C3A2E] hover:border-[#8C6A3D]'}`}
                >
                  <span className="ss-display text-xl">{item.label}</span>
                </button>
              ))}
            </div>
            {selected && (
              <p className="mt-6 max-w-3xl border-l-2 border-[#8C6A3D] pl-4 text-[#314038]">{selected.next}</p>
            )}
          </div>
        </section>

        <section className="bg-[#1C3A2E] py-16 text-[#F3EEE4] md:py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 md:grid-cols-[0.8fr_1.2fr] md:px-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C4B49A]">How it works</p>
              <h2 className="ss-display mt-3 text-3xl md:text-4xl">The shop comes to the driveway.</h2>
            </div>
            <ol className="space-y-6">
              {[
                ['01', 'Say what the vehicle is doing', 'Use the problem selector or call. Include where the car or pickup is parked.'],
                ['02', 'Confirm the stop', 'The mechanic reviews the location and the symptoms, then says whether the visit can happen there.'],
                ['03', 'The work is discussed on site', 'You hear what was found before repair details are settled. This preview does not book a live appointment.'],
              ].map(([num, title, text]) => (
                <li key={num} className="grid grid-cols-[auto_1fr] gap-4 border-t border-white/15 pt-5">
                  <span className="ss-display text-2xl text-[#C4B49A]">{num}</span>
                  <span>
                    <span className="ss-display block text-2xl">{title}</span>
                    <span className="mt-2 block text-sm leading-relaxed text-[#E4DDD0]">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="services" className="scroll-mt-28 py-16 md:py-24">
          <div className="mx-auto max-w-6xl px-4 md:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#8C6A3D]">Mobile repair services</p>
              <h2 className="ss-display mt-3 text-3xl text-[#1C3A2E] md:text-5xl">Ask about the work. Skip the waiting room.</h2>
              <p className="mt-4 text-[#314038]">These are service inquiries to confirm with the owner. Specific capabilities are confirmed when the mechanic reviews the vehicle.</p>
            </div>
            <div className="mt-10 divide-y divide-[#1C3A2E]/10 border-y border-[#1C3A2E]/10">
              {SERVICES.map((service, index) => (
                <article key={service.name} className="grid gap-4 py-6 md:grid-cols-[7rem_1fr_12rem] md:items-center">
                  <p className="ss-display text-2xl text-[#8C6A3D]">{String(index + 1).padStart(2, '0')}</p>
                  <div>
                    <h3 className="ss-display text-2xl text-[#1C3A2E]">{service.name}</h3>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#314038]">{service.text}</p>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo(service.image, 600)} alt="" className="h-28 w-full object-cover md:h-24" />
                </article>
              ))}
            </div>
            <p className="mt-4 text-xs text-[#6D766F]">Photographs are examples of this kind of work. They are not completed jobs from Straightshooters Mobile Mechanic.</p>
          </div>
        </section>

        <section id="area" className="scroll-mt-28 bg-[#E7E0D2] py-16 md:py-24">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 md:grid-cols-2 md:px-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#8C6A3D]">Service area</p>
              <h2 className="ss-display mt-3 text-3xl text-[#1C3A2E] md:text-4xl">Tell us where the vehicle is.</h2>
              <p className="mt-4 text-[#314038]">Straightshooters is based in {config.business.city}, Oklahoma. Nearby towns below are places drivers ask about. The mechanic confirms each stop.</p>
              <ul className="mt-6 flex flex-wrap gap-2">
                {areas.map((name) => (
                  <li key={name}>
                    <a href={`/p/${config.slug}/${areaSlug(name, config.business.state)}`} className="inline-flex border border-[#1C3A2E]/20 bg-[#FBF7F0] px-3 py-2 text-sm text-[#1C3A2E]">{name}</a>
                  </li>
                ))}
              </ul>
              {nearby.length > 0 && <p className="mt-4 text-xs text-[#6D766F]">Town links open a local page for that area. They do not confirm coverage.</p>}
            </div>
            <form onSubmit={checkArea} className="bg-[#FBF7F0] p-6 shadow-[0_20px_50px_rgba(28,58,46,0.08)]">
              <label htmlFor="area-query" className="text-sm font-semibold text-[#1C3A2E]">Town or address</label>
              <input id="area-query" value={areaQuery} onChange={(event) => setAreaQuery(event.target.value)} placeholder="Tuttle, or the street where it is parked" className="mt-2 h-12 w-full border border-[#1C3A2E]/20 bg-white px-3 text-[#1A211C] outline-none focus:border-[#1C3A2E]" />
              <button type="submit" className="mt-4 h-12 w-full bg-[#1C3A2E] text-sm font-semibold text-[#F7F3EB]">Check this location</button>
              {areaResult && <p className="mt-4 text-sm leading-relaxed text-[#314038]">{areaResult}</p>}
            </form>
          </div>
        </section>

        <section id="request" className="scroll-mt-28 py-16 md:py-24">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 md:grid-cols-[0.85fr_1.15fr] md:px-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#8C6A3D]">Vehicle repair request</p>
              <h2 className="ss-display mt-3 text-3xl text-[#1C3A2E] md:text-4xl">Send the vehicle, the symptom and the location.</h2>
              <p className="mt-4 text-[#314038]">The form follows the problem you selected. If you have not picked one yet, start with the selector above.</p>
              {selected && <p className="mt-4 border-l-2 border-[#8C6A3D] pl-4 text-sm text-[#314038]">{selected.next}</p>}
            </div>
            <div className="bg-[#FBF7F0] p-6 md:p-8">
              {sent ? (
                <div>
                  <p className="ss-display text-3xl text-[#1C3A2E]">Request received</p>
                  <p className="mt-3 text-sm leading-relaxed text-[#314038]">
                    {isPreview
                      ? 'Preview demo. Nothing was sent. On the live site, this request would go to the mechanic with the vehicle details.'
                      : 'Thanks. The mechanic will follow up about the request.'}
                  </p>
                  <a href={tel} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#1C3A2E]"><Phone className="h-4 w-4" /> Call {phoneDisplay}</a>
                  <button type="button" className="mt-4 block text-sm text-[#6D766F]" onClick={() => setSent(false)}>Start another request</button>
                </div>
              ) : (
                <form onSubmit={submitRequest} className="space-y-4">
                  <p className="text-sm font-semibold text-[#1C3A2E]">{selected ? selected.label : 'Choose a problem above so the form can ask the right questions.'}</p>
                  {selected?.prompts.map((prompt) => (
                    <fieldset key={prompt.key}>
                      <legend className="text-sm text-[#314038]">{prompt.label}</legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {prompt.options.map((option) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setDetails((current) => ({ ...current, [prompt.key]: option }))}
                            className={`border px-3 py-2 text-xs font-semibold ${details[prompt.key] === option ? 'border-[#1C3A2E] bg-[#1C3A2E] text-[#F7F3EB]' : 'border-[#1C3A2E]/20 text-[#1C3A2E]'}`}
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input name="year" aria-label="Year" placeholder="Year" className="h-12 border border-[#1C3A2E]/20 bg-white px-3 outline-none focus:border-[#1C3A2E]" />
                    <input name="make" aria-label="Make" placeholder="Make" className="h-12 border border-[#1C3A2E]/20 bg-white px-3 outline-none focus:border-[#1C3A2E]" />
                    <input name="model" aria-label="Model" placeholder="Model" className="h-12 border border-[#1C3A2E]/20 bg-white px-3 outline-none focus:border-[#1C3A2E]" />
                  </div>
                  <input name="location" aria-label="Vehicle location" value={details.location || ''} onChange={(event) => setDetails((current) => ({ ...current, location: event.target.value }))} placeholder="Where is the vehicle parked?" className="h-12 w-full border border-[#1C3A2E]/20 bg-white px-3 outline-none focus:border-[#1C3A2E]" required />
                  <textarea name="symptoms" aria-label="Symptoms" placeholder="What is the vehicle doing?" rows={4} className="w-full border border-[#1C3A2E]/20 bg-white px-3 py-3 outline-none focus:border-[#1C3A2E]" required />
                  <input name="name" aria-label="Your name" placeholder="Your name" autoComplete="name" className="h-12 w-full border border-[#1C3A2E]/20 bg-white px-3 outline-none focus:border-[#1C3A2E]" required />
                  <input name="phone" aria-label="Phone number" placeholder="Phone number" type="tel" autoComplete="tel" className="h-12 w-full border border-[#1C3A2E]/20 bg-white px-3 outline-none focus:border-[#1C3A2E]" required />
                  <fieldset>
                    <legend className="text-sm text-[#314038]">Preferred contact</legend>
                    <div className="mt-2 flex gap-2">
                      {['Call me', 'Text me'].map((option) => (
                        <button key={option} type="button" onClick={() => setDetails((current) => ({ ...current, contact: option }))} className={`border px-3 py-2 text-xs font-semibold ${ (details.contact || 'Call me') === option ? 'border-[#1C3A2E] bg-[#1C3A2E] text-[#F7F3EB]' : 'border-[#1C3A2E]/20'}`}>{option}</button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-[#6D766F]">Texting is only used if you choose it.</p>
                  </fieldset>
                  <button type="submit" className="h-12 w-full bg-[#1C3A2E] text-sm font-semibold text-[#F7F3EB]" disabled={!problem}>Send mobile service request</button>
                  <p className="text-center text-xs text-[#6D766F]">{isPreview ? 'Preview demo. Nothing is sent.' : 'The mechanic replies with next steps.'}</p>
                </form>
              )}
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-28 bg-[#FBF7F0] py-16 md:py-20">
          <div className="mx-auto max-w-3xl px-4 md:px-6">
            <h2 className="ss-display text-3xl text-[#1C3A2E] md:text-4xl">Questions drivers ask first</h2>
            <div className="mt-8 divide-y divide-[#1C3A2E]/10">
              {FAQS.map((item) => (
                <details key={item.q} className="py-4">
                  <summary className="cursor-pointer text-lg font-semibold text-[#1C3A2E]">{item.q}</summary>
                  <p className="mt-2 text-sm leading-relaxed text-[#314038]">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {config.features?.showReviews !== false && (
          <section className="py-16">
            <div className="mx-auto max-w-6xl px-4 md:px-6">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#8C6A3D]">Google reviews</p>
              <h2 className="ss-display mt-3 text-3xl text-[#1C3A2E]">See the listing on Google.</h2>
              <p className="mt-3 max-w-xl text-[#314038]">Read what customers have posted, or leave a review of your own. This preview does not invent review quotes.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                {profileUrl && <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center border border-[#1C3A2E] px-5 text-sm font-semibold text-[#1C3A2E]">Read reviews on Google</a>}
                {reviewUrl && <a href={reviewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center bg-[#1C3A2E] px-5 text-sm font-semibold text-[#F7F3EB]">Leave a review</a>}
              </div>
            </div>
          </section>
        )}

        <section id="contact" className="scroll-mt-28 bg-[#1C3A2E] py-16 text-[#F3EEE4] md:py-20">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-2 md:px-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C4B49A]">Contact</p>
              <h2 className="ss-display mt-3 text-3xl md:text-5xl">Call, or send the vehicle details.</h2>
              <p className="mt-4 text-[#E4DDD0]">Straightshooters Mobile Mechanic · {config.business.city}, Oklahoma</p>
              <a href={tel} className="mt-6 inline-flex items-center gap-2 text-2xl font-semibold text-[#F3EEE4]"><Phone className="h-5 w-5" /> {phoneDisplay}</a>
              {config.business.address && <p className="mt-4 text-sm text-[#C4B49A]">{config.business.address}</p>}
              <p className="mt-3 max-w-md text-sm text-[#E4DDD0]">Mobile service means the visit is confirmed for the place the vehicle is parked. A street address on the listing is the business location on file, not a promise that customers should drive there.</p>
            </div>
            <div className="min-h-72 overflow-hidden bg-[#12261E]">
              <iframe title="Map of the Straightshooters Mobile Mechanic listing" src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`} className="h-72 w-full border-0 md:h-full" loading="lazy" />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1C3A2E]/10 bg-[#F7F3EB] px-4 py-8 text-sm text-[#5C675F] md:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <p>Straightshooters Mobile Mechanic · {config.business.city}, OK</p>
          <a href={tel} className="font-semibold text-[#1C3A2E]">{phoneDisplay}</a>
        </div>
      </footer>

      {isPreview && !embedded && config.attributionId && <PreviewAnalytics attributionId={config.attributionId} />}
      {isPreview && !embedded && <PreviewSalesCta attributionId={config.attributionId} salesPath="/auto-repair" />}
      {showChat && (
        <Script
          src="https://widgets.leadconnectorhq.com/loader.js"
          data-resources-url="https://widgets.leadconnectorhq.com/chat-widget/loader.js"
          data-widget-id="6968f420d66fc3d0a314aa9e"
          strategy="lazyOnload"
        />
      )}
    </div>
  )
}
