'use client'

import { useState } from 'react'
import { ArrowRight, BadgeCheck, Check, MapPin, Phone, Radio, ShieldAlert } from 'lucide-react'
import { pexels } from '@/lib/previews/specialty/presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { GeoField } from './GeoField'
import { LiveDot } from './Hero'
import { Icon, Kicker, Reveal, Title, brandButton, ghostButton, radius, useHeading, useSpecialty } from './shared'

const HAZARD = 'bg-[repeating-linear-gradient(135deg,#f5b400_0_14px,#111_14px_28px)]'

export function Dispatch() {
  const { config, presentation, profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.dispatch
  const [location, setLocation] = useState('')
  const [vehicle, setVehicle] = useState('')
  const [problem, setProblem] = useState('')
  const [urgency, setUrgency] = useState('')
  if (!data) return null

  const phone = config.business.phone
  const rows: Array<[string, string]> = [
    ['Location', location.trim()],
    ['Vehicle', vehicle],
    ['Problem', problem],
    ['Urgency', urgency],
  ]
  const ready = rows.filter(([, value]) => value).length
  const step = (label: string) => <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-white/45">{label}</p>
  const choice = (active: boolean) =>
    `${radius} border px-3 py-2.5 text-left text-xs font-bold transition ${active ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 bg-[var(--bg)] text-white/80 hover:border-white/40'}`
  const send = () =>
    requestQuote(data.option, undefined, undefined, {
      ...(location.trim() && { location: location.trim() }),
      ...(vehicle && { vehicle }),
      ...(problem && { problem }),
      ...(urgency && { urgency }),
    })

  return (
    <section id="dispatch" className="relative scroll-mt-20 bg-[var(--surface)] py-20 md:py-28">
      <div className={`absolute inset-x-0 top-0 h-2 opacity-80 ${HAZARD}`} />
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-10 max-w-2xl">
          <Kicker>{data.kicker}</Kicker>
          <Title parts={data.title} />
          <p className="mt-4 text-white/60">{data.intro}</p>
        </Reveal>
        <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:gap-8">
          <div className="space-y-8">
            <div>
              {step('1 · Where are you?')}
              <GeoField
                id="dispatch-location"
                value={location}
                onChange={setLocation}
                placeholder="Highway, exit, mile marker or address"
                inputClassName={`${radius} h-12 border border-white/15 bg-black/40 px-4 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[var(--brand)]`}
              />
            </div>
            <div>
              {step('2 · What are you driving?')}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {data.vehicles.map((item) => {
                  const selected = vehicle === item.label
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setVehicle(selected ? '' : item.label)}
                      aria-pressed={selected}
                      className={`${radius} group relative h-32 overflow-hidden border text-left transition md:h-40 ${selected ? 'border-[var(--brand)] ring-2 ring-[var(--brand)]' : 'border-white/10 hover:border-white/40'}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={pexels(item.image, 600)} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${selected ? '' : 'opacity-70 grayscale-[40%]'}`} />
                      <span className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--on-brand)]">
                          <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 p-3">
                        <Icon name={item.icon} className="h-5 w-5 text-[var(--mark)]" />
                        <span className={`${heading} mt-1 block text-sm text-white md:text-base`}>{item.label}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              {step('3 · What’s happening?')}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {data.problems.map((item) => (
                  <button key={item.label} type="button" onClick={() => setProblem(problem === item.label ? '' : item.label)} aria-pressed={problem === item.label} className={`${choice(problem === item.label)} flex items-center gap-2.5`}>
                    <Icon name={item.icon} className={`h-4 w-4 shrink-0 ${problem === item.label ? '' : 'text-[var(--mark)]'}`} />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              {step('4 · How urgent?')}
              <div className="flex flex-wrap gap-2">
                {data.urgency.map((item) => (
                  <button key={item} type="button" onClick={() => setUrgency(urgency === item ? '' : item)} aria-pressed={urgency === item} className={choice(urgency === item)}>
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Reveal className="lg:sticky lg:top-28">
            <div className={`${radius} relative overflow-hidden border border-white/15 bg-[var(--bg)] shadow-2xl shadow-black/60`}>
              <div className="flex items-center justify-between gap-3 bg-[var(--brand)] px-5 py-3 text-[var(--on-brand)]">
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em]">
                  <Radio className="h-4 w-4" />
                  {data.ticketTitle || 'Roadside request'}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-80">{ready}/4 ready</span>
              </div>
              {presentation.open24 && (
                <p className="flex items-center gap-2 border-b border-white/10 px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                  <LiveDot />
                  {data.openLabel || 'Crew on call 24/7'}
                </p>
              )}
              <dl className="px-5 pt-2">
                {rows.map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-4 border-b border-dashed border-white/15 py-3 text-sm">
                    <dt className="shrink-0 text-white/50">{label}</dt>
                    <dd className={`min-w-0 break-words text-right font-bold ${value ? 'text-white' : 'text-white/30'}`}>{value || 'Not set'}</dd>
                  </div>
                ))}
              </dl>
              <div className="px-5 pb-5 pt-4">
                <button type="button" data-tool-send onClick={send} className={`${brandButton} h-12 w-full px-5 text-xs`}>
                  {data.submitLabel || 'Send to the crew'}
                  <ArrowRight className="h-4 w-4" strokeWidth={3} />
                </button>
                {phone && (
                  <a href={`tel:${formatPhoneLink(phone)}`} className={`${ghostButton} mt-2 h-12 w-full px-5 text-xs`}>
                    <Phone className="h-4 w-4 text-[var(--mark)]" />
                    Faster? Call {formatPhoneDisplay(phone)}
                  </a>
                )}
                <div className={`${radius} mt-5 border border-amber-400/30 bg-amber-400/[0.06] p-4`}>
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-amber-200">
                    <ShieldAlert className="h-4 w-4" />
                    While you wait
                  </p>
                  <ul className="mt-3 space-y-2">
                    {data.safety.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs leading-relaxed text-white/70">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" strokeWidth={3} />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function Fleet() {
  const { config, profile, requestQuote } = useSpecialty()
  const heading = useHeading()
  const data = profile.fleet
  if (!data) return null
  const credentials = config.about?.certifications || []
  const phone = config.business.phone

  return (
    <section id="fleet" className="scroll-mt-20 bg-[var(--surface)] py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 md:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
        <Reveal className={`${radius} relative overflow-hidden border border-white/10`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pexels(data.image, 1400)} alt="" loading="lazy" className="h-[360px] w-full object-cover md:h-[560px]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
          <div className={`absolute inset-x-0 top-0 h-1.5 ${HAZARD}`} />
          {credentials.length > 0 && (
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap gap-2 p-5">
              {credentials.map((item) => (
                <span key={item} className={`${radius} inline-flex items-center gap-1.5 border border-white/20 bg-black/70 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur`}>
                  <BadgeCheck className="h-3.5 w-3.5 text-[var(--mark)]" />
                  {item}
                </span>
              ))}
            </div>
          )}
        </Reveal>
        <div>
          <Reveal>
            <Kicker>{data.kicker}</Kicker>
            <Title parts={data.title} />
            <p className="mt-4 text-white/60">{data.intro}</p>
          </Reveal>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {data.points.map((point, index) => (
              <Reveal key={point.title} delay={index * 0.05}>
                <div className={`${radius} flex h-full gap-4 border border-white/10 bg-[var(--bg)] p-5`}>
                  <span className={`${radius} flex h-11 w-11 shrink-0 items-center justify-center bg-[rgba(var(--brand-rgb),0.14)] text-[var(--mark)]`}>
                    <Icon name={point.icon} className="h-5 w-5" />
                  </span>
                  <span>
                    <span className={`${heading} block text-base text-white`}>{point.title}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-white/60">{point.text}</span>
                  </span>
                </div>
              </Reveal>
            ))}
          </div>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={() => requestQuote(data.option)} className={`${brandButton} h-12 px-6 text-xs`}>
              {data.cta}
              <ArrowRight className="h-4 w-4" strokeWidth={3} />
            </button>
            {phone && (
              <a href={`tel:${formatPhoneLink(phone)}`} className={`${ghostButton} h-12 px-6 text-xs`}>
                <Phone className="h-4 w-4" />
                Talk to us about your fleet
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export function Coverage() {
  const { config, presentation, profile } = useSpecialty()
  const heading = useHeading()
  const data = profile.coverage
  const [hovered, setHovered] = useState<string | null>(null)
  if (!data || !presentation.areas.length) return null
  const base = `/p/${config.slug}`
  const areas = presentation.areas
  const phone = config.business.phone

  return (
    <section id="coverage" className="scroll-mt-20 overflow-hidden bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 md:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <Reveal>
            <Kicker>{data.kicker}</Kicker>
            <Title parts={data.title} />
            <p className="mt-4 text-white/60">{data.intro}</p>
          </Reveal>
          <div className="mt-7 flex flex-wrap gap-2">
            {areas.map((area) => (
              <a
                key={area.slug}
                href={`${base}/${area.slug}`}
                onMouseEnter={() => setHovered(area.slug)}
                onMouseLeave={() => setHovered(null)}
                className={`${radius} inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold transition ${hovered === area.slug ? 'border-[var(--brand)] text-white' : 'border-white/10 bg-white/[0.03] text-white/75'}`}
              >
                <MapPin className="h-3 w-3 text-[var(--mark)]" />
                {area.name}
              </a>
            ))}
          </div>
          {phone && (
            <p className="mt-6 text-sm text-white/55">
              Somewhere else?{' '}
              <a href={`tel:${formatPhoneLink(phone)}`} className="font-bold text-white underline decoration-[var(--brand)] underline-offset-4">
                Call {formatPhoneDisplay(phone)}
              </a>{' '}
              {profile.coverage?.elsewhere || 'and tell us where you are.'}
            </p>
          )}
        </div>

        <Reveal>
          <div className="relative mx-auto aspect-square w-full max-w-[560px]">
            {[1, 0.74, 0.48].map((scale) => (
              <div key={scale} className="absolute rounded-full border border-white/10" style={{ inset: `${((1 - scale) / 2) * 100}%` }} />
            ))}
            <div className="absolute inset-[24%] rounded-full bg-[radial-gradient(circle,rgba(var(--brand-rgb),0.18),transparent_70%)]" />
            <div className="absolute inset-0 animate-spin rounded-full bg-[conic-gradient(from_0deg,rgba(var(--brand-rgb),0.35),transparent_22%)] [animation-duration:6s]" />
            <div className="absolute left-1/2 top-0 h-full w-px bg-white/5" />
            <div className="absolute left-0 top-1/2 h-px w-full bg-white/5" />
            <div className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 text-center">
              <span className="relative mx-auto flex h-5 w-5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--brand)] opacity-60" />
                <span className="relative inline-flex h-5 w-5 rounded-full border-2 border-white bg-[var(--brand)]" />
              </span>
              <span className={`${heading} mt-2 block whitespace-nowrap text-sm text-white`}>{config.business.city}</span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">Home base</span>
            </div>
            {areas.map((area, index) => {
              const angle = (index / areas.length) * Math.PI * 2 - Math.PI / 2
              const distance = index % 2 ? 30 : 42
              return (
                <a
                  key={area.slug}
                  href={`${base}/${area.slug}`}
                  onMouseEnter={() => setHovered(area.slug)}
                  onMouseLeave={() => setHovered(null)}
                  className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${50 + Math.cos(angle) * distance}%`, top: `${50 + Math.sin(angle) * distance}%` }}
                >
                  <span className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold backdrop-blur transition sm:text-[11px] ${hovered === area.slug ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 bg-black/70 text-white/80'}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${hovered === area.slug ? 'bg-[var(--on-brand)]' : 'bg-[var(--brand)]'}`} />
                    {area.name}
                  </span>
                </a>
              )
            })}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
