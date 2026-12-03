'use client'

import { motion, useInView } from 'framer-motion'
import { useRef } from 'react'
import { Container } from '@/components/site/Container'
import { MapPin, CheckCircle2, Phone, ArrowRight } from 'lucide-react'
import { ServiceAreaMap } from './ServiceAreaMap'
import type { PreviewConfig } from '@/lib/previews/types'
import { resolveCleaningPresentation } from '@/lib/previews/cleaning-presentation'

interface AreasSectionProps {
  config: PreviewConfig
}

export function AreasSection({ config }: AreasSectionProps) {
  const primaryColor = config.branding.primaryColor || '#0EA5E9'
  const accentColor = config.branding.accentColor || '#10B981'
  const nicheLabel = resolveCleaningPresentation(config).servicePhrase
  const areasIntro = resolveCleaningPresentation(config).areasIntro
  
  const sectionRef = useRef(null)
  const isInView = useInView(sectionRef, { once: true, margin: '-100px' })

  return (
    <section 
      id="areas" 
      ref={sectionRef}
      className="py-20 md:py-28 relative overflow-hidden"
    >
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-white via-slate-50 to-white" />
      
      {/* Decorative elements */}
      <motion.div
        className="absolute top-20 right-10 w-72 h-72 rounded-full blur-3xl opacity-20"
        style={{ background: primaryColor }}
        animate={{ scale: [1, 1.2, 1] }}
        transition={{ duration: 10, repeat: Infinity }}
      />

      <Container className="relative z-10">
        {/* Section header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <motion.div
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium mb-6"
            style={{
              backgroundColor: `${primaryColor}10`,
              color: primaryColor,
            }}
          >
            <MapPin className="w-4 h-4" />
            Service Areas
          </motion.div>
          
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-6 text-slate-900">
            Proudly Serving
            <span 
              className="block mt-2"
              style={{
                background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              {config.business.city} & Beyond
            </span>
          </h2>
          
          <p className="text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            {areasIntro} Coverage includes {config.areasServed.length} locations 
            in and around {config.business.city}, {config.business.state}.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 lg:gap-10 items-start">
          {/* Quick info card */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.6 }}
            className="lg:col-span-2 order-1 lg:order-1"
          >
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/50 border border-slate-100">
              {/* Stats */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div 
                  className="text-center p-4 rounded-2xl"
                  style={{ backgroundColor: `${primaryColor}08` }}
                >
                  <div 
                    className="text-3xl font-bold mb-1"
                    style={{ color: primaryColor }}
                  >
                    {config.areasServed.length}
                  </div>
                  <div className="text-sm text-slate-600">Service Areas</div>
                </div>
                <div 
                  className="text-center p-4 rounded-2xl"
                  style={{ backgroundColor: `${accentColor}08` }}
                >
                  <div 
                    className="text-3xl font-bold mb-1"
                    style={{ color: accentColor }}
                  >
                    {config.services.length}
                  </div>
                  <div className="text-sm text-slate-600">Our cleaning services</div>
                </div>
              </div>

              {/* Features */}
              <div className="space-y-3 mb-6">
                {[
                  'Request a quote for the listed services',
                  'Service area shown for this preview',
                  'Scheduling is confirmed after you call',
                  `${nicheLabel} in ${config.business.city}`,
                ].map((feature, i) => (
                  <motion.div
                    key={i}
                    className="flex items-center gap-3"
                    initial={{ opacity: 0, x: -10 }}
                    animate={isInView ? { opacity: 1, x: 0 } : {}}
                    transition={{ delay: 0.3 + i * 0.1 }}
                  >
                    <CheckCircle2 className="w-5 h-5 flex-shrink-0" style={{ color: accentColor }} />
                    <span className="text-sm text-slate-700">{feature}</span>
                  </motion.div>
                ))}
              </div>

              {/* Areas list (stacked on mobile) */}
              <div className="mb-6">
                <div className="text-xs uppercase tracking-[0.2em] text-slate-500 mb-3 text-center">
                  Areas Served
                </div>
                <div className="hidden sm:grid sm:grid-cols-2 sm:gap-2">
                  {config.areasServed.slice(0, 10).map((area) => (
                    <span
                      key={area}
                      className="px-3 py-2 rounded-xl text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 text-center"
                    >
                      {area}
                    </span>
                  ))}
                  {config.areasServed.length > 10 && (
                    <span className="px-3 py-2 rounded-xl text-[11px] font-semibold border border-slate-200 bg-slate-50 text-slate-500 text-center">
                      +{config.areasServed.length - 10} more
                    </span>
                  )}
                </div>

                {/* Mobile stacked cards */}
                <div className="sm:hidden space-y-2">
                  {config.areasServed.slice(0, 6).map((area, index) => (
                    <motion.div
                      key={area}
                      initial={{ opacity: 0, y: 12 }}
                      animate={isInView ? { opacity: 1, y: 0 } : {}}
                      transition={{ delay: 0.15 + index * 0.08, duration: 0.4 }}
                      className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm flex items-center justify-between"
                    >
                      <span className="text-xs font-semibold text-slate-700">{area}</span>
                      <span className="text-[10px] font-semibold text-slate-500">Service Area</span>
                    </motion.div>
                  ))}
                  {config.areasServed.length > 6 && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-500 text-center">
                      +{config.areasServed.length - 6} more nearby
                    </div>
                  )}
                </div>
              </div>

              {/* CTA */}
              <div className="pt-4 border-t border-slate-100">
                <p className="text-sm text-slate-600 mb-4">
                  Don&apos;t see your area? Contact us!
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <motion.a
                    href={`tel:${config.business.phone.replace(/\s/g, '')}`}
                    className="flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-white text-sm"
                    style={{
                      background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                    }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Phone className="w-4 h-4" />
                    Call Now
                  </motion.a>
                  <motion.a
                    href="#contact"
                    className="flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm border-2"
                    style={{
                      borderColor: `${primaryColor}40`,
                      color: primaryColor,
                    }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    Get Quote
                    <ArrowRight className="w-4 h-4" />
                  </motion.a>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Map */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="lg:col-span-3 order-2 lg:order-2"
          >
            <div className="relative">
              {/* Map container */}
              <div 
                className="h-[260px] sm:h-[360px] lg:h-[480px] rounded-3xl overflow-hidden border border-slate-200 shadow-xl shadow-slate-200/50"
              >
                <ServiceAreaMap config={config} />
              </div>
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  )
}

