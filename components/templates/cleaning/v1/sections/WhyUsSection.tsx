'use client'

import { motion, useInView } from 'framer-motion'
import { useRef, useState } from 'react'
import { Container } from '@/components/site/Container'
import { 
  CheckCircle2, 
  Phone,
  ArrowRight,
  Star,
  Quote,
} from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import { resolveCleaningPresentation } from '@/lib/previews/cleaning-presentation'

interface WhyUsSectionProps {
  config: PreviewConfig
}

export function WhyUsSection({ config }: WhyUsSectionProps) {
  const primaryColor = config.branding.primaryColor || '#0EA5E9'
  const accentColor = config.branding.accentColor || '#10B981'
  const presentation = resolveCleaningPresentation(config)
  
  const sectionRef = useRef(null)
  const isInView = useInView(sectionRef, { once: true, margin: '-100px' })
  const [activeReview, setActiveReview] = useState(0)

  const reasons = presentation.whyUs
  const reviews = presentation.reviews.slice(0, 3)
  const featured = reviews[activeReview] || reviews[0]

  return (
    <section 
      ref={sectionRef}
      className="py-20 md:py-28 relative overflow-hidden"
    >
      <div 
        className="absolute inset-0"
        style={{
          background: `
            linear-gradient(180deg, white 0%, ${primaryColor}04 40%, white 100%),
            radial-gradient(ellipse 70% 50% at 0% 50%, ${primaryColor}08 0%, transparent 55%),
            radial-gradient(ellipse 60% 40% at 100% 20%, ${accentColor}06 0%, transparent 50%)
          `,
        }}
      />

      <Container className="relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.55 }}
          className="mb-12 md:mb-16 max-w-3xl"
        >
          <div
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold mb-5"
            style={{
              backgroundColor: `${accentColor}12`,
              color: accentColor,
            }}
          >
            <Star className="w-3.5 h-3.5 fill-current" />
            Why homeowners choose us
          </div>
          
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-slate-900 leading-tight">
            Real results from{' '}
            <span 
              style={{
                background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              {config.business.name}
            </span>
          </h2>
          
          <p className="mt-4 text-base md:text-lg text-slate-600 leading-relaxed">
            Reviews, clear quotes, and {presentation.servicePhrase} focused on {config.business.city || 'your area'}.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-8 lg:gap-12 items-start">
          {/* Featured testimonials */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="relative"
          >
            <div className="rounded-[28px] border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_24px_60px_-36px_rgba(15,23,42,0.35)]">
              <div className="flex items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center"
                    style={{ background: `linear-gradient(135deg, ${primaryColor}18, ${accentColor}14)` }}
                  >
                    <Quote className="w-5 h-5" style={{ color: primaryColor }} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Customer stories</div>
                    <div className="text-xs text-slate-500">
                      {presentation.reviewsAreGenuine ? 'Supplied reviews' : 'Example testimonials for this preview'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
              </div>

              {featured && (
                <div>
                  <p className="text-lg sm:text-xl text-slate-800 leading-relaxed font-medium">
                    &ldquo;{featured.text}&rdquo;
                  </p>
                  <div className="mt-6 flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold"
                      style={{ background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})` }}
                    >
                      {featured.name.charAt(0)}
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">{featured.name}</div>
                      <div className="text-xs text-slate-500">
                        {featured.service || presentation.servicePhrase}
                        {!presentation.reviewsAreGenuine && ' · Example'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {reviews.length > 1 && (
                <div className="mt-6 flex gap-2">
                  {reviews.map((review, index) => (
                    <button
                      key={`${review.name}-${index}`}
                      type="button"
                      onClick={() => setActiveReview(index)}
                      className="h-2.5 rounded-full transition-all"
                      style={{
                        width: activeReview === index ? 28 : 10,
                        background: activeReview === index
                          ? `linear-gradient(135deg, ${primaryColor}, ${accentColor})`
                          : '#e2e8f0',
                      }}
                      aria-label={`Show review from ${review.name}`}
                    />
                  ))}
                </div>
              )}
            </div>

            {presentation.showRating && (
              <div className="mt-4 flex flex-wrap gap-3">
                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                  <div className="text-2xl font-bold text-slate-900">{presentation.rating?.toFixed(1)}</div>
                  <div className="text-xs text-slate-500">Google rating</div>
                </div>
                {presentation.reviewCount ? (
                  <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    <div className="text-2xl font-bold text-slate-900">{presentation.reviewCount}</div>
                    <div className="text-xs text-slate-500">Reviews</div>
                  </div>
                ) : null}
              </div>
            )}
          </motion.div>

          {/* Reasons — list, not card grid */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.55, delay: 0.18 }}
            className="space-y-3"
          >
            {reasons.map((reason, index) => (
              <motion.div
                key={reason.title}
                initial={{ opacity: 0, x: 16 }}
                animate={isInView ? { opacity: 1, x: 0 } : {}}
                transition={{ duration: 0.4, delay: 0.2 + index * 0.06 }}
                className="group flex gap-4 rounded-2xl border border-slate-200/70 bg-white/80 px-4 py-4 sm:px-5 sm:py-5 transition-shadow hover:shadow-lg hover:shadow-slate-200/60"
              >
                <div
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                  style={{ background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})` }}
                >
                  {String(index + 1).padStart(2, '0')}
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">{reason.title}</h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">{reason.description}</p>
                </div>
              </motion.div>
            ))}

            <div className="pt-3 flex flex-col sm:flex-row gap-3">
              <motion.a
                href={`tel:${config.business.phone.replace(/\s/g, '')}`}
                className="inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold text-white shadow-lg"
                style={{
                  background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                  boxShadow: `0 12px 30px ${primaryColor}30`,
                }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
              >
                <Phone className="w-4 h-4" />
                Call {config.business.phone}
              </motion.a>
              <motion.a
                href="#contact"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 px-5 py-3.5 text-sm font-bold bg-white"
                style={{ borderColor: `${primaryColor}35`, color: primaryColor }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
              >
                <CheckCircle2 className="w-4 h-4" />
                Get a free quote
                <ArrowRight className="w-4 h-4" />
              </motion.a>
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  )
}
