'use client'

import { motion, useScroll, useTransform, useMotionValue, useSpring, animate } from 'framer-motion'
import { useRef, useEffect, useState } from 'react'
import { Container } from '@/components/site/Container'
import { getGoogleReviewUrl } from '@/lib/previews/helpers'
import { 
  Star, 
  Phone, 
  MessageSquare, 
  Sparkles, 
  CheckCircle2, 
  Shield, 
  Clock, 
  Award,
  Play,
  ArrowRight,
  Zap,
  Users,
  Calendar
} from 'lucide-react'
import type { PreviewConfig } from '@/lib/previews/types'
import { resolveCleaningPresentation } from '@/lib/previews/cleaning-presentation'

interface HeroSectionProps {
  config: PreviewConfig
}

// Animated number counter
function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [displayValue, setDisplayValue] = useState(0)
  const ref = useRef(null)
  
  useEffect(() => {
    const controls = animate(0, value, {
      duration: 2,
      ease: 'easeOut',
      onUpdate: (v) => setDisplayValue(Math.round(v)),
    })
    return () => controls.stop()
  }, [value])
  
  return <span ref={ref}>{displayValue}{suffix}</span>
}

// Floating badge component — kept clear of mockup text/CTAs
function FloatingBadge({ 
  children, 
  delay = 0,
  className = '',
  style = {},
}: { 
  children: React.ReactNode
  delay?: number
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <motion.div
      className={`absolute hidden lg:flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white shadow-xl shadow-slate-200/50 border border-slate-100 z-20 pointer-events-none ${className}`}
      style={style}
      initial={{ opacity: 0, y: 20, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.6, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}

export function HeroSection({ config }: HeroSectionProps) {
  const reviewUrl = getGoogleReviewUrl(config.placeId)
  const primaryColor = config.branding.primaryColor || '#0EA5E9'
  const accentColor = config.branding.accentColor || '#10B981'
  const presentation = resolveCleaningPresentation(config)
  const trustItems = presentation.benefits.map((benefit) => ({
    icon: '✓',
    label: benefit.title,
    description: benefit.description,
  }))
  const headline = presentation.headline
  const subheadline = presentation.subheadline

  const mockupRef = useRef<HTMLAnchorElement>(null)
  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [8, -8]), {
    stiffness: 120,
    damping: 20,
  })
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-8, 8]), {
    stiffness: 120,
    damping: 20,
  })
  const glowX = useSpring(useTransform(mouseX, [-0.5, 0.5], [20, 80]), {
    stiffness: 120,
    damping: 20,
  })
  const glowY = useSpring(useTransform(mouseY, [-0.5, 0.5], [20, 80]), {
    stiffness: 120,
    damping: 20,
  })

  const handleMockupMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!mockupRef.current) return
    const rect = mockupRef.current.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    mouseX.set(x)
    mouseY.set(y)
  }

  const handleMockupLeave = () => {
    mouseX.set(0)
    mouseY.set(0)
  }

  const sectionRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start']
  })
  
  const y = useTransform(scrollYProgress, [0, 1], [0, 150])
  // Much more gradual fade - content stays visible much longer while scrolling
  // This ensures users can read all the content before it fades
  const opacity = useTransform(scrollYProgress, [0, 0.7, 0.98], [1, 1, 0])
  const scale = useTransform(scrollYProgress, [0, 0.98], [1, 0.98])

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        ease: [0.25, 0.4, 0.25, 1],
      },
    },
  }

  return (
    <section 
      ref={sectionRef}
      className="relative flex items-center justify-center overflow-hidden pt-24 pb-16 md:pt-28 md:pb-20"
    >
      {/* Premium gradient background */}
      <div className="absolute inset-0">
        {/* Base gradient */}
        <div 
          className="absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse 80% 50% at 50% -20%, ${primaryColor}15 0%, transparent 50%),
              radial-gradient(ellipse 60% 40% at 100% 50%, ${accentColor}10 0%, transparent 50%),
              radial-gradient(ellipse 60% 40% at 0% 80%, ${primaryColor}08 0%, transparent 50%),
              linear-gradient(180deg, white 0%, #fafafa 100%)
            `,
          }}
        />
        
        {/* Animated gradient orbs */}
        <motion.div
          className="absolute -top-40 -right-40 w-[700px] h-[700px] rounded-full"
          style={{
            background: `radial-gradient(circle, ${primaryColor}12 0%, transparent 70%)`,
            filter: 'blur(60px)',
          }}
          animate={{
            scale: [1, 1.15, 1],
            opacity: [0.6, 0.8, 0.6],
            x: [0, 30, 0],
            y: [0, -20, 0],
          }}
          transition={{
            duration: 12,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
        <motion.div
          className="absolute -bottom-60 -left-40 w-[600px] h-[600px] rounded-full"
          style={{
            background: `radial-gradient(circle, ${accentColor}10 0%, transparent 70%)`,
            filter: 'blur(60px)',
          }}
          animate={{
            scale: [1.1, 1, 1.1],
            opacity: [0.5, 0.7, 0.5],
            x: [0, -20, 0],
            y: [0, 30, 0],
          }}
          transition={{
            duration: 15,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />

        {/* Geometric decorations */}
        <motion.div
          className="absolute top-1/4 right-[12%] w-24 h-24 border-2 rounded-3xl opacity-20 hidden lg:block"
          style={{ borderColor: primaryColor }}
          animate={{ rotate: 360 }}
          transition={{ duration: 25, repeat: Infinity, ease: 'linear' }}
        />
        <motion.div
          className="absolute bottom-1/3 left-[8%] w-16 h-16 rounded-full opacity-20 hidden lg:block"
          style={{ backgroundColor: accentColor }}
          animate={{ 
            y: [0, -20, 0],
            scale: [1, 1.1, 1],
          }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute top-1/2 right-[5%] w-3 h-3 rounded-full hidden lg:block"
          style={{ backgroundColor: primaryColor }}
          animate={{ 
            y: [0, -30, 0],
            opacity: [0.4, 1, 0.4],
          }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        />
        
        {/* Sparkle particles */}
        {[...Array(8)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1.5 h-1.5 rounded-full hidden md:block"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
              left: `${15 + (i * 10)}%`,
              top: `${25 + (i * 6) % 50}%`,
            }}
            animate={{
              opacity: [0.3, 1, 0.3],
              scale: [1, 1.5, 1],
              y: [0, -10, 0],
            }}
            transition={{
              duration: 2 + i * 0.3,
              repeat: Infinity,
              delay: i * 0.2,
            }}
          />
        ))}
      </div>

      <Container className="relative z-10">
        <motion.div style={{ y, opacity, scale }}>
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="text-center max-w-5xl mx-auto flex flex-col"
          >
            {/* Offer Badge */}
            <motion.div variants={itemVariants} className="mb-8">
              <motion.div
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold backdrop-blur-sm border shadow-lg"
                style={{
                  backgroundColor: `${primaryColor}10`,
                  borderColor: `${primaryColor}25`,
                  color: primaryColor,
                  boxShadow: `0 4px 20px ${primaryColor}15`,
                }}
                whileHover={{ scale: 1.05, y: -2 }}
                animate={{ 
                  boxShadow: [
                    `0 4px 20px ${primaryColor}15`,
                    `0 4px 30px ${primaryColor}25`,
                    `0 4px 20px ${primaryColor}15`,
                  ]
                }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <motion.span
                  animate={{ rotate: [0, 15, -15, 0] }}
                  transition={{ duration: 2, repeat: Infinity, delay: 1 }}
                >
                  <Sparkles className="w-4 h-4" />
                </motion.span>
                <span>{config.offer.shortText}</span>
                <motion.span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: accentColor }}
                  animate={{ scale: [1, 1.3, 1] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
              </motion.div>
            </motion.div>

            {/* Main headline */}
            <motion.h1 
              variants={itemVariants}
              className="order-2 text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight mb-6 leading-[1.1]"
            >
              <span className="text-slate-900">{headline}</span>
              {!headline.toLowerCase().includes((config.business.city || '').toLowerCase()) && <><br />
              <span className="text-slate-900">Serving </span>
              <span 
                className="relative inline-block"
                style={{
                  background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                }}
              >
                {config.business.city}
                <motion.svg
                  className="absolute -bottom-2 left-0 w-full h-1 pointer-events-none"
                  viewBox="0 0 200 4"
                  preserveAspectRatio="none"
                >
                  <motion.path
                    d="M0 2 Q 50 0, 100 2 T 200 2"
                    fill="none"
                    stroke={`url(#gradient-${config.business.city})`}
                    strokeWidth="2"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ delay: 1.2, duration: 0.8, ease: 'easeOut' }}
                  />
                  <defs>
                    <linearGradient id={`gradient-${config.business.city}`} x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor={primaryColor} />
                      <stop offset="100%" stopColor={accentColor} />
                    </linearGradient>
                  </defs>
                </motion.svg>
              </span></>}
            </motion.h1>

            {/* Subheadline */}
            <motion.p 
              variants={itemVariants}
              className="order-3 text-lg sm:text-xl text-slate-600 mt-4 mb-6 max-w-2xl mx-auto leading-relaxed"
            >
              {subheadline}
            </motion.p>

            {/* Hero mockup (image-free, interactive) */}
            <motion.div
              variants={itemVariants}
              className="order-6 relative mx-auto mb-14 mt-8 w-full max-w-5xl lg:px-20 xl:px-28"
            >
              {/* Spread floating badges outside the mockup so they never cover tags/CTA */}
              <FloatingBadge
                delay={2}
                className="top-20 -left-3 xl:-left-10"
                style={{ transform: 'rotate(-5deg)' }}
              >
                <div 
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: `linear-gradient(135deg, ${accentColor}20, ${accentColor}10)` }}
                >
                  <Calendar className="w-4 h-4" style={{ color: accentColor }} />
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">Book Today</div>
                  <div className="text-xs text-slate-500">Request a visit</div>
                </div>
              </FloatingBadge>

              <FloatingBadge
                delay={2.2}
                className="top-36 -right-3 xl:-right-10"
                style={{ transform: 'rotate(5deg)' }}
              >
                <div 
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: `linear-gradient(135deg, ${primaryColor}20, ${primaryColor}10)` }}
                >
                  <Users className="w-4 h-4" style={{ color: primaryColor }} />
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">
                    {presentation.bookingOptions.length}
                  </div>
                  <div className="text-xs text-slate-500">Services listed</div>
                </div>
              </FloatingBadge>

              <FloatingBadge
                delay={2.4}
                className="-bottom-6 left-2 md:left-6"
                style={{ transform: 'rotate(-2deg)' }}
              >
                <div className="flex items-center gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="text-xs text-slate-600 font-medium">{presentation.showRating ? 'Google rating' : 'Quote demo'}</span>
              </FloatingBadge>

              <motion.a
                ref={mockupRef}
                href="#contact"
                aria-label="Jump to booking"
                onMouseMove={handleMockupMove}
                onMouseLeave={handleMockupLeave}
                style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
                className="group relative rounded-[32px] bg-white/90 border border-slate-200/70 shadow-[0_40px_80px_-30px_rgba(15,23,42,0.25)] transition-transform hover:-translate-y-2 cursor-pointer"
              >
                <motion.div
                  className="pointer-events-none absolute inset-0 rounded-[32px]"
                  style={{
                    boxShadow: `0 0 0 2px ${primaryColor}40, 0 30px 80px -60px ${primaryColor}90`,
                  }}
                  initial={{ opacity: 0 }}
                  whileHover={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                />
                <motion.div
                  className="absolute -inset-8 rounded-[40px] opacity-70 pointer-events-none blur-xl"
                  style={{
                    background: `radial-gradient(600px circle at ${glowX}% ${glowY}%, ${primaryColor}30, ${accentColor}20, transparent 60%)`,
                  }}
                  animate={{
                    opacity: [0.5, 0.8, 0.5],
                  }}
                  transition={{
                    duration: 3,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                />
                <div className="relative overflow-hidden rounded-[32px]">
                  <div
                    className="absolute inset-0"
                    style={{
                      background: `linear-gradient(135deg, ${primaryColor}08, ${accentColor}08)`,
                    }}
                  />
                  <div className="relative p-6 md:p-8 grid gap-6 md:grid-cols-[1.3fr_1fr]">
                    <div className="flex flex-col gap-5">
                      <div className="flex items-center justify-between rounded-2xl border border-slate-200/70 bg-white/70 px-4 py-3 text-xs font-semibold text-slate-600">
                        <span className="inline-flex items-center gap-2">
                          <motion.span 
                            className="h-2 w-2 rounded-full bg-emerald-500"
                            animate={{ scale: [1, 1.3, 1], opacity: [1, 0.7, 1] }}
                            transition={{ duration: 2, repeat: Infinity }}
                          />
                          Quote preview
                        </span>
                        <span className="whitespace-nowrap text-slate-900">Local service</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div
                          className="h-10 w-10 rounded-xl"
                          style={{ background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})` }}
                        />
                        <div className="text-left">
                          <div className="text-xs text-slate-500">{presentation.bookingSubtitle}</div>
                          <div className="text-sm font-semibold text-slate-900">{presentation.bookingTitle}</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        {presentation.bookingOptions.map((label) => (
                          <div
                            key={label}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                          >
                            {label}
                          </div>
                        ))}
                      </div>
                      <div className="rounded-2xl border border-slate-100 bg-white/90 p-4 shadow-sm">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>Today’s availability</span>
                          <span className="font-semibold text-slate-900">3 slots</span>
                        </div>
                        <div className="mt-4 grid grid-cols-3 gap-3">
                          {['9:00', '11:30', '3:15'].map((slot, index) => (
                            <motion.div
                              key={slot}
                              className="rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                              whileHover={{ 
                                scale: 1.05,
                                backgroundColor: `${primaryColor}15`,
                                borderColor: primaryColor,
                              }}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 1.5 + index * 0.1 }}
                            >
                              {slot}
                            </motion.div>
                          ))}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 flex items-center justify-between mb-28 md:mb-14">
                        <span>Send the job details</span>
                        <span className="text-emerald-600">Preview form</span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-4">
                      <div className="rounded-2xl border border-slate-100 bg-white/90 p-4 shadow-sm">
                        <div className="text-xs text-slate-500">{presentation.showRating ? 'Google rating' : 'Our cleaning services'}</div>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="text-2xl font-bold text-slate-900">{presentation.showRating ? presentation.rating?.toFixed(1) : presentation.bookingOptions.length}</div>
                          <div className="text-xs text-slate-500">{presentation.showRating ? `/ ${presentation.reviewCount || 0} reviews` : 'options'}</div>
                        </div>
                        <div className="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden">
                          <motion.div
                            className="h-2 rounded-full"
                            style={{ background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})` }}
                            initial={{ width: '0%' }}
                            animate={{ width: '92%' }}
                            transition={{ delay: 1.8, duration: 1, ease: 'easeOut' }}
                          />
                        </div>
                      </div>
                      <motion.div 
                        className="rounded-2xl border border-slate-100 bg-white/90 p-4 shadow-sm"
                        animate={{ 
                          boxShadow: [
                            '0 1px 3px rgba(0,0,0,0.1)', 
                            `0 4px 12px ${primaryColor}20`,
                            '0 1px 3px rgba(0,0,0,0.1)'
                          ]
                        }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        <div className="text-xs text-slate-500">Next step</div>
                        <div className="mt-2 text-lg font-bold text-slate-900">{presentation.dispatchLabel}</div>
                        <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
                          <motion.span 
                            className="h-2 w-2 rounded-full bg-emerald-500"
                            animate={{ scale: [1, 1.3, 1] }}
                            transition={{ duration: 1.5, repeat: Infinity }}
                          />
                          Demonstration only
                        </div>
                      </motion.div>
                      <div className="rounded-2xl border border-slate-100 bg-white/90 p-4 shadow-sm mb-24 md:mb-0">
                        <div className="text-xs text-slate-500">Quote Confidence</div>
                        <div className="mt-2 text-lg font-bold text-slate-900">No surprises</div>
                        <div className="mt-3 text-xs text-slate-600">Transparent pricing & service checklist</div>
                      </div>
                    </div>
                  </div>
                </div>
                <motion.div 
                  className="absolute bottom-6 right-4 md:bottom-4 md:right-6 rounded-full px-5 py-2.5 text-xs md:text-sm font-bold shadow-xl transition-all"
                  style={{
                    background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                    color: 'white',
                    boxShadow: `0 10px 30px ${primaryColor}40`,
                  }}
                  whileHover={{ scale: 1.05, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <span className="whitespace-nowrap">Request a quote</span>
                </motion.div>
              </motion.a>

              {/* Mobile: same signals, stacked under the mockup (no overlap) */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 lg:hidden">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-100 bg-white px-3 py-2 shadow-sm">
                  <Calendar className="w-3.5 h-3.5" style={{ color: accentColor }} />
                  <span className="text-xs font-semibold text-slate-800">Book Today</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-100 bg-white px-3 py-2 shadow-sm">
                  <Users className="w-3.5 h-3.5" style={{ color: primaryColor }} />
                  <span className="text-xs font-semibold text-slate-800">{presentation.bookingOptions.length} services</span>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-100 bg-white px-3 py-2 shadow-sm">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                  ))}
                  <span className="text-xs font-semibold text-slate-800 ml-1">{presentation.showRating ? 'Google' : 'Quote demo'}</span>
                </div>
              </div>
            </motion.div>

            {/* Trust indicators row */}
            <motion.div 
              variants={itemVariants}
              className="order-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 mb-10 text-sm"
            >
              {trustItems.slice(0, 3).map((item, i) => (
                <motion.div 
                  key={i}
                  className="flex items-center gap-2 text-slate-600"
                  whileHover={{ scale: 1.05 }}
                >
                  <CheckCircle2 className="w-5 h-5" style={{ color: accentColor }} />
                  <span className="font-medium">{item.label}</span>
                </motion.div>
              ))}
            </motion.div>

            {/* CTA Buttons */}
            <motion.div
              variants={itemVariants}
              className="order-4 flex flex-col sm:flex-row items-center justify-center gap-4 mb-8"
            >
              <motion.a
                href={`tel:${config.business.phone.replace(/\s/g, '')}`}
                className="group relative w-full sm:w-auto px-8 py-4 rounded-2xl font-bold text-white text-base flex items-center justify-center gap-3 overflow-hidden shadow-xl"
                style={{
                  background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                  boxShadow: `0 10px 40px ${primaryColor}30`,
                }}
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
              >
                <motion.div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(135deg, ${accentColor}, ${primaryColor})`,
                  }}
                  initial={{ opacity: 0 }}
                  whileHover={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                />
                <Phone className="w-5 h-5 relative z-10" />
                <span className="relative z-10">Call {config.business.phone}</span>
                <motion.div
                  className="absolute inset-0 bg-white/20"
                  initial={{ x: '-100%', skewX: '-15deg' }}
                  whileHover={{ x: '100%' }}
                  transition={{ duration: 0.5 }}
                />
              </motion.a>
              
              <motion.a
                href="#contact"
                className="group w-full sm:w-auto px-8 py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-3 border-2 bg-white transition-all"
                style={{
                  borderColor: `${primaryColor}30`,
                  color: primaryColor,
                }}
                whileHover={{ 
                  scale: 1.02,
                  y: -2,
                  borderColor: primaryColor,
                  backgroundColor: `${primaryColor}05`,
                }}
                whileTap={{ scale: 0.98 }}
              >
                <MessageSquare className="w-5 h-5" />
                <span>{presentation.primaryCta}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </motion.a>
            </motion.div>

            {/* Social proof + featured review */}
            <motion.div
              variants={itemVariants}
              className="order-7 inline-block w-full max-w-4xl"
            >
              <motion.div
                className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-2xl shadow-slate-200/60 border border-slate-100/80 text-left"
                whileHover={{ y: -5 }}
                transition={{ duration: 0.3 }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-6 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, scale: 0, rotate: -180 }}
                          animate={{ opacity: 1, scale: 1, rotate: 0 }}
                          transition={{ delay: 1.4 + i * 0.1, duration: 0.4, type: 'spring' }}
                        >
                          <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                        </motion.div>
                      ))}
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">
                        {presentation.showRating
                          ? `${presentation.rating?.toFixed(1)} Google rating`
                          : `Trusted in ${config.business.city}`}
                      </div>
                      <div className="text-sm text-slate-500">
                        {presentation.showRating && presentation.reviewCount
                          ? `${presentation.reviewCount} reviews`
                          : presentation.servicePhrase}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="sm:text-right">
                      <div className="font-bold text-slate-900">{config.business.name}</div>
                      <div className="text-sm text-slate-500">{config.business.city}</div>
                    </div>
                    <motion.a
                      href={reviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition-all"
                      style={{ 
                        backgroundColor: `${primaryColor}10`,
                        color: primaryColor,
                      }}
                      whileHover={{ 
                        backgroundColor: primaryColor,
                        color: 'white',
                        scale: 1.02,
                      }}
                    >
                      <Star className="w-4 h-4" />
                      Reviews
                    </motion.a>
                  </div>
                </div>

                {presentation.reviewsAreGenuine && presentation.reviews[0] && (
                  <div className="mb-6 rounded-2xl bg-slate-50/80 border border-slate-100 px-5 py-4">
                    <div className="flex items-center gap-1 mb-2">
                      {[...Array(presentation.reviews[0].stars || 5)].map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <p className="text-slate-700 text-sm sm:text-base leading-relaxed">
                      &ldquo;{presentation.reviews[0].text}&rdquo;
                    </p>
                    <p className="mt-2 text-xs font-semibold text-slate-500">
                      — {presentation.reviews[0].name}
                      {!presentation.reviewsAreGenuine && ' · Example review'}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {trustItems.slice(0, 4).map((item, i) => (
                    <motion.div
                      key={i}
                      className="flex items-start gap-3"
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 1.8 + i * 0.08, duration: 0.4 }}
                    >
                      <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" style={{ color: accentColor }} />
                      <div>
                        <div className="font-semibold text-slate-900 text-sm">{item.label}</div>
                        <div className="text-xs text-slate-500 mt-0.5 leading-relaxed">{item.description}</div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>
      </Container>

      {/* Scroll indicator */}
      <motion.div
        className="absolute bottom-8 left-1/2 -translate-x-1/2 hidden md:flex flex-col items-center gap-2"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2.5, duration: 0.5 }}
      >
        <span className="text-xs text-slate-400 font-medium tracking-wide">Scroll to explore</span>
        <motion.div
          className="w-6 h-10 rounded-full border-2 border-slate-300 flex justify-center pt-2"
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <motion.div
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: primaryColor }}
            animate={{ y: [0, 12, 0], opacity: [1, 0.3, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        </motion.div>
      </motion.div>
    </section>
  )
}

