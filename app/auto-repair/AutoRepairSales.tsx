"use client"

import { AnimatePresence, motion } from "framer-motion"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import {
  ArrowRight,
  BellRing,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Inbox,
  Monitor,
  PhoneMissed,
  Rocket,
  Shield,
  Smartphone,
  Sparkles,
  Star,
  ThumbsUp,
  Wrench,
  X,
} from "lucide-react"
import { Container } from "@/components/site/Container"
import { SectionHeading } from "@/components/site/SectionHeading"
import { Footer } from "@/components/site/Footer"
import { PricingTiers } from "@/components/site/PricingTiers"
import { GlowingEffect } from "@/components/ui/glowing-effect"
import { getBasePricingTiers } from "@/lib/constants/pricing"
import { AUTO_DEMO_SHOPS } from "@/lib/previews/auto-demo"
import type { PreviewSummary } from "@/lib/previews/repo"

const getTiers = () => getBasePricingTiers({
  industryName: "auto repair shop",
  launchServices: [
    "Custom website for your shop",
    "Your services, photos, hours & map",
    "Online booking requests (repair + vehicle)",
    "Requests saved in your CRM",
    "Instant alerts for every new request",
    "Hosting + SSL included",
    "Local SEO structure",
    "Mobile optimized",
  ],
  growthServices: [
    "Everything in Launch",
    "Missed-call text-back",
    "Automatic follow-up by SMS + email",
    "Google review requests after pickup",
    "Website live chat",
    "Calls, texts & chats in one inbox",
    "Mobile app to reply from the bay",
    "Unlimited content edits (fair-use)",
  ],
  acceleratorServices: [
    "Everything in Growth",
    "Service reminder campaigns (oil, brakes, tires)",
    "Win-back campaigns for past customers",
    "Custom workflows by repair type",
    "Priority support",
    "Monthly performance insights",
  ],
})

const comparison = {
  without: [
    "The phone rings while you're under a car",
    "Callers hang up and dial the next shop on Google",
    "No way to book after hours or on weekends",
    "Happy customers drive off and never leave a review",
    "Past customers forget you when the next repair comes up",
  ],
  with: [
    "Missed callers get a text back within seconds",
    "Drivers request a time with their repair and vehicle",
    "Every request lands on your phone and in one inbox",
    "Review requests go out automatically after pickup",
    "Reminders bring customers back for the next service",
  ],
}

const features = [
  { icon: CalendarCheck, title: "Booking-first website", description: "Drivers pick the repair, enter year, make and model, and request a time in under a minute." },
  { icon: PhoneMissed, title: "Missed-call text-back", description: "Can't pick up? The caller gets a text right away, so they wait for you instead of calling the next shop." },
  { icon: Star, title: "More Google reviews", description: "A review request goes out after each job. More reviews means a higher spot in Google Maps." },
  { icon: Inbox, title: "One inbox", description: "Calls, texts, web chat and booking requests together, with the full history of every customer." },
  { icon: Smartphone, title: "Run it from your phone", description: "Reply to customers and confirm appointments from the mobile app, right from the bay." },
  { icon: Shield, title: "We handle the tech", description: "Hosting, security, updates and changes are on us. You focus on the cars." },
]

const journey = [
  { icon: PhoneMissed, title: "A driver calls. You're under a car.", text: "The call goes unanswered. In a busy shop, that happens all day." },
  { icon: BellRing, title: "They get a text in seconds", text: "\u201CSorry we missed you, what's going on with the car?\u201D They reply instead of calling the next shop." },
  { icon: CalendarCheck, title: "They book on your website", text: "Repair, vehicle and preferred time arrive on your phone, ready to confirm." },
  { icon: ThumbsUp, title: "After pickup, a review request", text: "Happy customers leave Google reviews, which brings in the next driver." },
]

const faq = [
  { q: "How fast can my site go live?", a: "Most shops are live in 3–7 business days. If you already have a preview from us, that's the starting point: we add your logo, real photos and final details." },
  { q: "Does it work for my kind of shop?", a: "Yes. General repair, brakes, transmission, diesel, A/C, electrical, body and collision, radiators, mufflers, tires, alignment, oil change and tune-up shops each get services, photos and wording that fit the work they actually do." },
  { q: "Do I have to replace my shop management software?", a: "No. Booking requests arrive by text, email and in your CRM inbox, so you can enter the job the way you do today." },
  { q: "Can I change services, prices or hours later?", a: "Yes. Send us the change and we update it for you. Edits are included." },
  { q: "Do I need a new domain?", a: "No. We connect the domain you already own, or help you get one." },
  { q: "Is there a contract?", a: "No. No setup fee, no long-term contract. Cancel anytime." },
]

const footerData = {
  aboutText:
    "Elevaris Web Solutions helps local businesses grow online with modern websites and simple automation that brings in more booked jobs.",
  quickLinks: [
    { label: "Home", href: "/home" },
    { label: "Contact Us", href: "/contact-us" },
    { label: "Schedule a Call", href: "/schedule-a-call" },
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Terms and Conditions", href: "/terms-and-conditions" },
  ],
  contactTitle: "Contact US",
  email: "info@elevaris.app",
  phone: "+1 855-532-7511",
  copyright: "Copyright, Elevaris Web Solutions, 2025. All rights reserved.",
  credit: "Developed by ELEVARIS",
}

const cardClass = "relative h-full rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)]"
const primaryButton = "inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-7 font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.1)] transition-all duration-200 hover:brightness-110 hover:shadow-[0_4px_12px_rgba(255,106,85,0.4),inset_0_1px_0_rgba(255,255,255,0.1)] active:scale-[0.98]"
const secondaryButton = "inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-7 font-semibold text-foreground transition-all duration-200 hover:border-white/[0.15] hover:bg-white/[0.06] active:scale-[0.98]"

function Glow({ className = "rounded-2xl" }: { className?: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <GlowingEffect spread={30} glow disabled={false} proximity={50} inactiveZone={0.01} borderWidth={1} className={className} />
    </div>
  )
}

function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

type Message = { from: "system" | "shop" | "driver"; text: string }

function TextBackPhone({ shopName }: { shopName: string }) {
  const messages: Message[] = useMemo(() => [
    { from: "system", text: "Missed call · 7:42 AM" },
    { from: "shop", text: `Hi, it's ${shopName}. Sorry we missed you, we're with a customer. What's going on with the car? You can also book online anytime.` },
    { from: "driver", text: "Brakes are grinding pretty bad. Any chance you can look at it today?" },
    { from: "shop", text: "We can fit you in at 2:30 today. Want us to hold that spot?" },
    { from: "driver", text: "Yes please, see you then!" },
    { from: "system", text: "Booked · Brake inspection · 2:30 PM" },
  ], [shopName])
  const [shown, setShown] = useState(3)

  useEffect(() => {
    const done = shown >= messages.length
    const timer = setTimeout(() => setShown(done ? 1 : shown + 1), done ? 4200 : 1500)
    return () => clearTimeout(timer)
  }, [shown, messages.length])

  return (
    <div className="relative mx-auto w-full max-w-[330px]">
      <div className="pointer-events-none absolute -inset-10 rounded-full bg-[radial-gradient(circle,rgba(255,106,85,0.18),transparent_65%)]" />
      <div className="relative rounded-[2.6rem] border border-white/15 bg-zinc-900 p-2.5 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.7)]">
        <div className="overflow-hidden rounded-[2.1rem] bg-[#0f0b0e]">
          <div className="flex items-center gap-3 border-b border-white/10 px-5 pb-3 pt-6">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/20">
              <Wrench className="h-4 w-4 text-primary" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{shopName}</p>
              <p className="text-[11px] text-emerald-400">Text-back on · replies in seconds</p>
            </div>
          </div>
          <div className="flex h-[400px] flex-col justify-end gap-2.5 overflow-hidden px-4 py-4">
            <AnimatePresence initial={false}>
              {messages.slice(0, shown).map((message, index) => (
                <motion.div
                  key={`${index}-${message.text}`}
                  layout
                  initial={{ opacity: 0, y: 14, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className={
                    message.from === "system"
                      ? "mx-auto rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-white/60"
                      : message.from === "shop"
                        ? "ml-auto max-w-[82%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-[13px] leading-snug text-white"
                        : "mr-auto max-w-[82%] rounded-2xl rounded-bl-md bg-white/10 px-3.5 py-2 text-[13px] leading-snug text-white/90"
                  }
                >
                  {message.from === "system" && index === messages.length - 1 && <CheckCircle2 className="mr-1 inline h-3 w-3 text-emerald-400" />}
                  {message.text}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  )
}

function LiveDemo({ preview }: { preview: PreviewSummary | null }) {
  const options = useMemo(() => [
    ...(preview ? [{ key: "mine", label: "Your website", src: `/p/${preview.slug}?embed=1`, host: preview.name }] : []),
    ...AUTO_DEMO_SHOPS.map((shop) => ({
      key: shop.category,
      label: shop.label,
      src: `/demo/auto-repair?c=${shop.category}`,
      host: shop.name,
    })),
  ], [preview])
  const [active, setActive] = useState(options[0].key)
  const [device, setDevice] = useState<"desktop" | "phone">("desktop")
  const current = options.find((option) => option.key === active) || options[0]
  const host = `${current.host.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "")}.com`

  return (
    <div>
      <div className="mx-auto mb-6 flex max-w-5xl flex-wrap justify-center gap-2">
        {options.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => setActive(option.key)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
              option.key === active
                ? "border-primary/60 bg-primary/15 text-white"
                : "border-white/10 bg-white/[0.03] text-foreground-secondary hover:border-white/25 hover:text-white"
            } ${option.key === "mine" ? "font-semibold" : ""}`}
          >
            {option.key === "mine" && <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-primary" />}
            {option.label}
          </button>
        ))}
      </div>

      <div className="mx-auto mb-5 hidden w-fit items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 md:flex">
        {(["desktop", "phone"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setDevice(value)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              device === value ? "bg-white/10 text-white" : "text-foreground-secondary hover:text-white"
            }`}
          >
            {value === "desktop" ? <Monitor className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
            {value === "desktop" ? "Desktop" : "Phone"}
          </button>
        ))}
      </div>

      <div className={`relative mx-auto transition-all duration-500 ${device === "desktop" ? "md:max-w-6xl" : "md:max-w-[400px]"} max-w-[400px]`}>
        <div className="pointer-events-none absolute -inset-6 rounded-[3rem] bg-[radial-gradient(ellipse_at_center,rgba(255,106,85,0.12),transparent_65%)]" />
        <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-zinc-900 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]">
          <div className="flex items-center gap-3 border-b border-white/10 bg-zinc-900 px-4 py-2.5">
            <div className="flex gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-green-500/70" />
            </div>
            <div className="min-w-0 flex-1 truncate rounded-md bg-white/[0.06] px-3 py-1 text-center text-xs text-white/50">{host}</div>
            <a
              href={current.src.replace("?embed=1", "")}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open in a new tab"
              className="text-white/40 transition hover:text-white"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
          <iframe
            key={current.src}
            src={current.src}
            title={`${current.host} website demo`}
            loading="lazy"
            className={`block w-full bg-white ${device === "desktop" ? "h-[640px] md:h-[680px]" : "h-[640px] md:h-[720px]"}`}
          />
        </div>
      </div>
      <p className="mt-5 text-center text-sm text-foreground-secondary">
        {active === "mine"
          ? "This is your preview, live. Scroll it, tap the services, try the booking form."
          : "A real, working site. Scroll it, tap the services, try the booking form. Demo shops are fictional."}
      </p>
    </div>
  )
}

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })

function Slider({ label, value, min, max, step, display, onChange }: {
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  onChange: (value: number) => void
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-baseline justify-between gap-3 text-sm">
        <span className="text-foreground-secondary">{label}</span>
        <span className="font-bold text-white">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full cursor-pointer accent-[#ff6a55]"
      />
    </label>
  )
}

function MissedCallCalculator() {
  const [calls, setCalls] = useState(8)
  const [bookRate, setBookRate] = useState(40)
  const [ticket, setTicket] = useState(400)
  const monthly = Math.round(calls * (52 / 12) * (bookRate / 100) * ticket)
  const jobsToCover = Math.max(1, Math.ceil(149 / ticket))

  return (
    <div className="relative mx-auto max-w-5xl">
      <Glow className="rounded-3xl" />
      <div className="relative grid gap-8 rounded-3xl border border-white/10 bg-[radial-gradient(circle_at_15%_20%,rgba(255,106,85,0.1),transparent_40%),linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] p-6 sm:p-10 md:grid-cols-[1.1fr_1fr] md:gap-12">
        <div className="space-y-7">
          <Slider label="Calls you miss per week" value={calls} min={1} max={40} step={1} display={`${calls}`} onChange={setCalls} />
          <Slider label="Of those, how many would have booked" value={bookRate} min={10} max={80} step={5} display={`${bookRate}%`} onChange={setBookRate} />
          <Slider label="Average repair ticket" value={ticket} min={100} max={2000} step={50} display={money.format(ticket)} onChange={setTicket} />
          <p className="text-xs leading-relaxed text-foreground-secondary/70">
            Your numbers, your assumptions. This is an estimate to size the problem, not a promise of results.
          </p>
        </div>
        <div className="flex flex-col justify-center rounded-2xl border border-white/10 bg-black/30 p-6 text-center sm:p-8">
          <p className="text-sm font-medium text-foreground-secondary">Work that may be calling another shop</p>
          <motion.p
            key={monthly}
            initial={{ opacity: 0.4, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-2 bg-gradient-to-r from-primary via-[#ff7a59] to-[#7b63ff] bg-clip-text text-5xl font-bold text-transparent sm:text-6xl"
          >
            {money.format(monthly)}
          </motion.p>
          <p className="mt-1 text-sm text-foreground-secondary">per month</p>
          <div className="my-6 h-px bg-white/10" />
          <p className="text-sm leading-relaxed text-foreground-secondary">
            Saving just <span className="font-bold text-white">{jobsToCover} {jobsToCover === 1 ? "job" : "jobs"} a month</span> covers the Growth plan with missed-call text-back.
          </p>
        </div>
      </div>
    </div>
  )
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 p-5 text-left"
      >
        <span className="text-base font-semibold text-foreground">{q}</span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-primary transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <p className="px-5 pb-5 text-sm leading-relaxed text-foreground-secondary">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function AutoRepairSales({ preview }: { preview: PreviewSummary | null }) {
  const shopName = preview?.name || "Main Street Auto"

  return (
    <>
      <section className="relative overflow-hidden pb-20 pt-32">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(255,106,85,0.1),transparent_50%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(123,99,255,0.08),transparent_50%)]" />
        <Container>
          <div className="grid items-center gap-14 lg:grid-cols-[1.15fr_1fr] lg:gap-10">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="text-center lg:text-left"
            >
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2">
                {preview ? <Sparkles className="h-4 w-4 text-primary" /> : <Wrench className="h-4 w-4 text-primary" />}
                <span className="text-sm font-medium text-foreground-secondary">
                  {preview ? `Built for ${preview.name}${preview.city ? ` · ${preview.city}` : ""}` : "For auto repair shops & mechanics"}
                </span>
              </div>
              <h1 className="mb-6 text-4xl font-bold leading-[1.08] sm:text-5xl lg:text-6xl">
                {preview ? (
                  <>
                    Your new website{" "}
                    <span className="bg-gradient-to-r from-primary via-[#ff7a59] to-[#7b63ff] bg-clip-text text-transparent">is ready.</span>
                  </>
                ) : (
                  <>
                    The website that books cars{" "}
                    <span className="bg-gradient-to-r from-primary via-[#ff7a59] to-[#7b63ff] bg-clip-text text-transparent">while you&apos;re under one.</span>
                  </>
                )}
              </h1>
              <p className="mb-8 text-lg leading-relaxed text-foreground-secondary sm:text-xl">
                {preview
                  ? "Make it yours: we add your logo and photos, connect your domain and turn on missed-call text-back and review requests. Live in 3–7 days."
                  : "A booking-first website for your shop, plus missed-call text-back, follow-up and Google review requests that run on their own."}
              </p>
              <div className="flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
                <Link href="#pricing" className={primaryButton}>
                  {preview ? "Claim my website" : "See pricing"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="#demo" className={secondaryButton}>
                  <Monitor className="h-4 w-4" />
                  {preview ? "View my website" : "Try the live demo"}
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-foreground-secondary lg:justify-start">
                {["No setup fee", "Cancel anytime", "Live in 3–7 days"].map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    {item}
                  </span>
                ))}
              </div>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }}>
              <TextBackPhone shopName={shopName} />
            </motion.div>
          </div>
        </Container>
      </section>

      <section id="demo" className="scroll-mt-24 border-t border-white/[0.06] py-20">
        <Container>
          <SectionHeading
            overline={preview ? "YOUR WEBSITE" : "LIVE DEMO"}
            title={preview ? "Here it is, ready to launch" : "See it for your kind of shop"}
            highlightWord={preview ? "launch" : "shop"}
            subtitle={preview
              ? "Your preview runs right here. Switch shop types to see how the same site adapts to different work."
              : "Pick a shop type. Services, photos and wording change to match the work, just like they will for yours."}
          />
          <LiveDemo preview={preview} />
        </Container>
      </section>

      <section id="calculator" className="relative py-20">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(123,99,255,0.05),transparent_60%)]" />
        <Container>
          <SectionHeading
            overline="MISSED CALLS"
            title="What are missed calls costing you?"
            highlightWord="costing"
            subtitle="A driver who reaches voicemail can call the next shop on Google in seconds. Move the sliders to match your shop."
          />
          <MissedCallCalculator />
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <SectionHeading overline="HOW IT WORKS" title="From missed call to booked car" highlightWord="booked car" />
          <div className="mx-auto grid max-w-6xl gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {journey.map((step, index) => (
              <Reveal key={step.title} delay={index * 0.1} className="relative">
                <Glow />
                <div className={`${cardClass} p-6`}>
                  <div className="mb-4 flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-[#7b63ff]/20">
                      <step.icon className="h-5 w-5 text-primary" />
                    </span>
                    <span className="bg-gradient-to-br from-primary/50 to-[#7b63ff]/50 bg-clip-text text-2xl font-bold text-transparent">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mb-2 text-base font-bold text-foreground">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-foreground-secondary">{step.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <SectionHeading overline="THE DIFFERENCE" title="Without vs. with Elevaris" highlightWord="Elevaris" />
          <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
            <Reveal>
              <div className="h-full rounded-2xl border border-red-500/20 bg-gradient-to-br from-red-500/5 to-transparent p-6">
                <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/10"><X className="h-4 w-4 text-red-400" /></span>
                  Without a system
                </h3>
                <ul className="space-y-3">
                  {comparison.without.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm text-foreground-secondary">
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-red-400/70" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
            <Reveal delay={0.1} className="relative">
              <Glow />
              <div className="relative h-full rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/5 to-[#7b63ff]/5 p-6">
                <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10"><CheckCircle2 className="h-4 w-4 text-primary" /></span>
                  With Elevaris
                </h3>
                <ul className="space-y-3">
                  {comparison.with.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm text-foreground-secondary">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>
        </Container>
      </section>

      <section className="relative py-20">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,106,85,0.05),transparent_60%)]" />
        <Container>
          <SectionHeading
            overline="FEATURES"
            title="Built for busy shops"
            highlightWord="shops"
            subtitle="One system for the website, the phone follow-up and the reviews, so nothing slips while you're in the bay."
          />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <Reveal key={feature.title} delay={index * 0.08} className="group relative">
                <Glow />
                <div className={`${cardClass} p-6 transition-all duration-300 hover:border-white/20`}>
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-[#7b63ff]/20 transition-transform duration-300 group-hover:scale-110">
                    <feature.icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="mb-2 text-lg font-bold">{feature.title}</h3>
                  <p className="text-sm leading-relaxed text-foreground-secondary">{feature.description}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section id="pricing" className="scroll-mt-24 py-20">
        <Container>
          <SectionHeading
            overline="PRICING"
            title="Simple, transparent pricing"
            highlightWord="pricing"
            subtitle="No setup fee. No contract. Cancel anytime."
          />
          <PricingTiers tiers={getTiers()} accentColor="primary" />
          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-sm text-foreground-secondary">
            <span className="flex items-center gap-2"><Shield className="h-4 w-4 text-primary" />Cancel anytime</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-primary" />No long-term contracts</span>
            <span className="flex items-center gap-2"><Rocket className="h-4 w-4 text-primary" />Live in 3–7 business days</span>
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <SectionHeading overline="FAQ" title="Common questions" highlightWord="questions" />
          <div className="mx-auto grid max-w-4xl gap-4 md:grid-cols-2 md:items-start">
            {faq.map((item) => (
              <FaqItem key={item.q} q={item.q} a={item.a} />
            ))}
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <Reveal className="relative">
            <Glow className="rounded-3xl" />
            <div className="relative rounded-3xl border border-white/10 bg-[radial-gradient(circle_at_20%_20%,rgba(255,106,85,0.12),transparent_38%),radial-gradient(circle_at_80%_80%,rgba(123,99,255,0.12),transparent_40%),linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] p-8 text-center sm:p-12">
              <h2 className="mb-4 text-2xl font-bold sm:text-3xl lg:text-4xl">
                {preview ? "Ready to put your website " : "Ready to stop losing calls "}
                <span className="bg-gradient-to-r from-primary to-[#7b63ff] bg-clip-text text-transparent">
                  {preview ? "to work?" : "to the shop down the street?"}
                </span>
              </h2>
              <p className="mx-auto mb-8 max-w-2xl leading-relaxed text-foreground-secondary">
                Pick a plan and we start today, or book a free 15-minute call and we&apos;ll walk you through it.
              </p>
              <div className="flex flex-col justify-center gap-3 sm:flex-row">
                <Link href="#pricing" className={primaryButton}>
                  {preview ? "Claim my website" : "See pricing"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/schedule-a-call" className={secondaryButton}>
                  Schedule a free call
                </Link>
              </div>
            </div>
          </Reveal>
        </Container>
      </section>

      <Footer {...footerData} />
    </>
  )
}
