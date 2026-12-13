"use client"

import { motion } from "framer-motion"
import Link from "next/link"
import { Container } from "@/components/site/Container"
import { SectionHeading } from "@/components/site/SectionHeading"
import { Footer } from "@/components/site/Footer"
import { PricingTiers } from "@/components/site/PricingTiers"
import { getBasePricingTiers } from "@/lib/constants/pricing"
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  MessageSquare,
  PhoneMissed,
  Shield,
  Smartphone,
  Star,
  Wrench,
  X,
} from "lucide-react"

const getTiers = () => getBasePricingTiers({
  industryName: "auto repair shop",
  launchServices: [
    "Custom auto repair website",
    "Your services, photos, hours & map",
    "Online booking requests (service + vehicle)",
    "Leads stored in your CRM",
    "Instant alerts for new booking requests",
    "Hosting + SSL included",
    "Basic local SEO structure",
    "Mobile optimized",
  ],
  growthServices: [
    "Everything in Launch",
    "Missed-call text-back (never lose a caller)",
    "Automatic follow-up by SMS + email",
    "Google review requests after each job",
    "Website live chat widget",
    "All conversations in one inbox",
    "Mobile app access",
    "Unlimited content edits (fair-use)",
  ],
  acceleratorServices: [
    "Everything in Growth",
    "Maintenance reminder campaigns",
    "Lost-customer reactivation",
    "Custom workflows by service type",
    "Priority support",
    "Monthly performance insights",
  ],
})

const comparison = {
  without: [
    "Phone rings while you are under a car",
    "Callers hang up and dial the next shop",
    "No easy way to book outside business hours",
    "Happy customers never leave a review",
  ],
  with: [
    "Missed calls get an instant text back",
    "Drivers book online with service + vehicle",
    "Every request lands on your phone",
    "Review requests go out automatically",
  ],
}

const features = [
  { icon: CalendarCheck, title: "Booking-first website", description: "Drivers pick a service, enter their vehicle, and request a time in under a minute." },
  { icon: PhoneMissed, title: "Missed-call text-back", description: "When you can't answer, the caller gets a text right away so they don't call someone else." },
  { icon: Star, title: "More Google reviews", description: "Automatic review requests after each job help you rank higher in Maps." },
  { icon: MessageSquare, title: "One inbox", description: "Calls, texts, web chat, and booking requests together in one place." },
  { icon: Smartphone, title: "Run it from your phone", description: "Reply to customers and see new requests from the mobile app." },
  { icon: Shield, title: "We handle the tech", description: "Hosting, updates, and changes are on us. You focus on the cars." },
]

const faq = [
  { q: "How fast can my site go live?", a: "Most shops are live in 3–7 business days. We use your preview as the starting point and add your logo, photos, and final details." },
  { q: "Can I change services or prices later?", a: "Yes. Send us the change and we update it for you." },
  { q: "Do I need a new domain?", a: "No. We can connect your existing domain or help you get a new one." },
  { q: "Is there a contract?", a: "No long-term contract. Cancel anytime." },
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

export default function AutoRepairPage() {
  return (
    <>
      <section className="relative overflow-hidden pb-16 pt-32">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(255,106,85,0.1),transparent_50%)]" />
        <Container>
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mx-auto max-w-3xl text-center"
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2">
              <Wrench className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-foreground-secondary">For Auto Repair Shops & Mechanics</span>
            </div>
            <h1 className="mb-6 text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
              More booked cars.{" "}
              <span className="bg-gradient-to-r from-primary via-[#ff7a59] to-[#7b63ff] bg-clip-text text-transparent">
                Fewer missed calls.
              </span>
            </h1>
            <p className="mb-8 text-lg leading-relaxed text-foreground-secondary sm:text-xl">
              A booking-first website for your shop, plus missed-call text-back, follow-up, and review requests that run on their own.
            </p>
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="#pricing"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-7 font-semibold text-white transition hover:brightness-110"
              >
                View Pricing
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/schedule-a-call"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-7 font-semibold text-foreground transition hover:bg-white/[0.06]"
              >
                Talk to us
              </Link>
            </div>
          </motion.div>
        </Container>
      </section>

      <section id="pricing" className="relative py-16">
        <Container>
          <SectionHeading
            overline="PRICING"
            title="Simple, Transparent Pricing"
            highlightWord="Pricing"
            subtitle="No setup fee. No contract. Cancel anytime."
          />
          <div className="mt-12">
            <PricingTiers tiers={getTiers()} accentColor="primary" />
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <SectionHeading overline="THE DIFFERENCE" title="Without vs. With Elevaris" highlightWord="Elevaris" />
          <div className="mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-red-500/20 bg-gradient-to-br from-red-500/5 to-transparent p-6">
              <h3 className="mb-4 text-lg font-bold">Without a system</h3>
              <ul className="space-y-3">
                {comparison.without.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-foreground-secondary">
                    <X className="mt-0.5 h-4 w-4 shrink-0 text-red-400/70" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/5 to-[#7b63ff]/5 p-6">
              <h3 className="mb-4 text-lg font-bold">With Elevaris</h3>
              <ul className="space-y-3">
                {comparison.with.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-foreground-secondary">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <SectionHeading overline="FEATURES" title="Built for busy shops" highlightWord="shops" />
          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title} className="rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] p-6">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-[#7b63ff]/20">
                  <feature.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mb-2 text-lg font-bold">{feature.title}</h3>
                <p className="text-sm leading-relaxed text-foreground-secondary">{feature.description}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <SectionHeading overline="FAQ" title="Common Questions" highlightWord="Questions" />
          <div className="mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
            {faq.map((item) => (
              <div key={item.q} className="rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#181116_0%,#0f0b0e_100%)] p-6">
                <h3 className="mb-2 text-base font-bold">{item.q}</h3>
                <p className="text-sm leading-relaxed text-foreground-secondary">{item.a}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <Footer {...footerData} />
    </>
  )
}
