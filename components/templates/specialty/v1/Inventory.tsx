'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Phone } from 'lucide-react'
import { pexels } from '@/lib/previews/specialty/presentation'
import { formatPhoneDisplay, formatPhoneLink } from '@/lib/previews/helpers'
import { Icon, Kicker, Reveal, Title, brandButton, ghostButton, radius, useHeading, useSpecialty } from './shared'

export function Inventory() {
  const { config, profile, requestQuote, isPreview } = useSpecialty()
  const heading = useHeading()
  const data = profile.inventory
  const [filter, setFilter] = useState('All')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [photoIndex, setPhotoIndex] = useState(0)
  const items = isPreview ? data?.items || [] : []
  const visible = useMemo(() => (filter === 'All' ? items : items.filter((item) => item.category === filter)), [filter, items])
  const selected = visible.find((item) => item.id === selectedId) || visible[0] || null
  const photos = selected?.photos.length ? selected.photos : selected ? [selected.image] : []
  const phone = config.business.phone
  useEffect(() => {
    if (!visible.length) {
      setSelectedId(null)
      return
    }
    if (!visible.some((item) => item.id === selectedId)) {
      setSelectedId(visible[0].id)
      setPhotoIndex(0)
    }
  }, [selectedId, visible])
  if (!data) return null

  const open = (id: string) => {
    setSelectedId(id)
    setPhotoIndex(0)
  }
  const inquire = (item: (typeof items)[number]) =>
    requestQuote(item.option, item.title, undefined, {
      interest: item.category === 'Commercial trucks' ? 'Commercial truck' : item.category === 'Pickups' ? 'Pickup' : 'Used car or SUV',
      vehicle: item.title,
      notes: item.summary,
    })

  return (
    <section id="inventory" className="scroll-mt-20 bg-[var(--bg)] py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <Reveal className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <Kicker>{data.kicker}</Kicker>
            <Title parts={data.title} />
            <p className="mt-4 text-white/60">{data.intro}</p>
          </div>
          {items.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {data.filters.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  aria-pressed={filter === item}
                  className={`${radius} border px-4 py-2 text-xs font-bold transition ${filter === item ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-white/15 text-white/75 hover:border-white/40'}`}
                >
                  {item}
                </button>
              ))}
            </div>
          )}
        </Reveal>

        {items.length === 0 ? (
          <div className={`${radius} border border-white/10 bg-[var(--surface)] p-8 md:p-10`}>
            <p className={`${heading} text-2xl text-white`}>Ask about current vehicles</p>
            <p className="mt-3 max-w-2xl text-white/65">{data.empty}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => requestQuote('vehicle')} className={`${brandButton} h-12 px-6 text-xs`}>
                Ask about a vehicle
                <ArrowRight className="h-4 w-4" strokeWidth={3} />
              </button>
              {phone && (
                <a href={`tel:${formatPhoneLink(phone)}`} className={`${ghostButton} h-12 px-6 text-xs`}>
                  <Phone className="h-4 w-4" />
                  Call {formatPhoneDisplay(phone)}
                </a>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="grid gap-4 sm:grid-cols-2">
              {visible.map((item) => {
                const active = item.id === selected?.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => open(item.id)}
                    aria-pressed={active}
                    className={`${radius} overflow-hidden border text-left transition ${active ? 'border-[var(--brand)] ring-2 ring-[var(--brand)]' : 'border-white/10 hover:border-white/35'}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={pexels(item.image, 900)} alt="" loading="lazy" className="h-44 w-full object-cover" />
                    <span className="block bg-[var(--surface)] p-4">
                      <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--brand)]">{item.category}</span>
                      <span className={`${heading} mt-1 block text-xl text-white`}>{item.title}</span>
                      <span className="mt-3 grid grid-cols-2 gap-2 text-xs text-white/65">
                        <span>{item.mileage}</span>
                        <span className="text-right font-semibold text-white">{item.price}</span>
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>

            <div className={`${radius} border border-white/10 bg-[var(--surface)] p-5 md:p-6`}>
              {selected ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pexels(photos[photoIndex] || selected.image, 1200)} alt="" className={`${radius} h-56 w-full object-cover md:h-64`} />
                  {photos.length > 1 && (
                    <div className="mt-3 flex gap-2 overflow-x-auto">
                      {photos.map((photo, index) => (
                        <button key={photo} type="button" onClick={() => setPhotoIndex(index)} aria-pressed={photoIndex === index} className={`${radius} h-14 w-20 shrink-0 overflow-hidden border ${photoIndex === index ? 'border-[var(--brand)]' : 'border-white/10'}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={pexels(photo, 240)} alt="" className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                  <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--brand)]">{selected.category}</p>
                  <h3 className={`${heading} mt-1 text-2xl text-white`}>{selected.title}</h3>
                  <p className="mt-2 text-sm text-white/60">{selected.summary}</p>
                  <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                    <div className={`${radius} border border-white/10 bg-[var(--bg)] p-3`}>
                      <dt className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">Year</dt>
                      <dd className="mt-1 font-semibold text-white">{selected.year}</dd>
                    </div>
                    <div className={`${radius} border border-white/10 bg-[var(--bg)] p-3`}>
                      <dt className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">Mileage</dt>
                      <dd className="mt-1 font-semibold text-white">{selected.mileage}</dd>
                    </div>
                    <div className={`${radius} col-span-2 border border-white/10 bg-[var(--bg)] p-3`}>
                      <dt className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">Price</dt>
                      <dd className="mt-1 font-semibold text-white">{selected.price}</dd>
                    </div>
                  </dl>
                  <ul className="mt-4 grid gap-2">
                    {selected.specs.map((spec) => (
                      <li key={spec.label} className="flex items-start justify-between gap-3 border-t border-white/10 pt-2 text-sm">
                        <span className="text-white/45">{spec.label}</span>
                        <span className="text-right font-semibold text-white/85">{spec.value}</span>
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => inquire(selected)} className={`${brandButton} mt-6 h-12 w-full px-6 text-xs`}>
                    {data.cta}
                    <ArrowRight className="h-4 w-4" strokeWidth={3} />
                  </button>
                  {phone && (
                    <a href={`tel:${formatPhoneLink(phone)}`} className="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-white/75 transition hover:text-white">
                      <Phone className="h-4 w-4 text-[var(--brand)]" />
                      Or call {formatPhoneDisplay(phone)}
                    </a>
                  )}
                </>
              ) : (
                <div className="flex h-full min-h-[280px] flex-col justify-center">
                  <Icon name="Car" className="h-8 w-8 text-[var(--brand)]" />
                  <p className={`${heading} mt-4 text-2xl text-white`}>Select a vehicle</p>
                  <p className="mt-2 text-sm text-white/60">Open a listing to see photographs, mileage, specifications and pricing.</p>
                </div>
              )}
            </div>
          </div>
        )}
        {isPreview && items.length > 0 && <p className="mt-4 text-xs text-white/45">{data.note}</p>}
      </div>
    </section>
  )
}
