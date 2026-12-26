'use client'

import { useState } from 'react'
import type { GrowthIndustry } from '@/lib/growth/industries'

export interface GrowthStory {
  heading: string
  searchQuery: string
  serviceTitle: string
  serviceDetail: string
  missedText: string
  customerLine: string
  ownerReply: string
  customerConfirm: string
  reviewText: string
  steps: Array<{ title: string; body: string; detail: string }>
}

const AUTO_STORY: GrowthStory = {
  heading: 'From a local search to a Thursday appointment',
  searchQuery: 'brake repair nearby',
  serviceTitle: 'Brake repair',
  serviceDetail: 'Services, service area and a way to call or request a quote.',
  missedText: 'Sorry we missed you. What can we help with?',
  customerLine: 'Can you check the brakes on my 2018 Civic this week?',
  ownerReply: 'Could you bring it in Thursday at 9?',
  customerConfirm: 'That works.',
  reviewText: 'Thanks for coming in. Would you share your experience?',
  steps: [
    {
      title: 'A driver searches for brake repair nearby.',
      body: 'Your site shows the services you offer, where you work and how to reach you.',
      detail: 'We set up service and location content and can help connect the website to an authorized Google Business Profile.',
    },
    {
      title: "You're under a car when they call.",
      body: 'When you miss a call on your connected line, a text gives the caller another way to reach you.',
      detail: 'Sorry we missed you. What can we help with?',
    },
    {
      title: 'You know what they need before you call back.',
      body: "The message and phone number are together in your inbox. You can reply when you're free.",
      detail: 'Customer: Can you check the brakes on my 2018 Civic this week? Owner: Could you bring it in Thursday at 9? Customer: That works. Visit confirmed.',
    },
    {
      title: 'After the repair, ask for a review.',
      body: 'Mark the job complete and send a quick request for honest feedback.',
      detail: 'Thanks for coming in. Would you share your experience?',
    },
  ],
}

export function storyFromIndustry(industry?: GrowthIndustry): GrowthStory {
  if (!industry || industry.slug === 'auto-repair') return AUTO_STORY
  return {
    heading: `From a local search to a booked ${industry.trade} job`,
    searchQuery: `${industry.trade} nearby`,
    serviceTitle: industry.trade.replace(/^\w/, (letter) => letter.toUpperCase()),
    serviceDetail: industry.formFields.join(' · '),
    missedText: 'Sorry we missed you. What can we help with?',
    customerLine: industry.customerLine,
    ownerReply: 'Thanks. I can follow up with the next available time.',
    customerConfirm: 'That works.',
    reviewText: 'Thanks for choosing us. Would you share your experience?',
    steps: [
      {
        title: `A customer searches for ${industry.trade} nearby.`,
        body: 'Your site shows the services you offer, where you work and how to reach you.',
        detail: 'We set up service and location content and can help connect the website to an authorized Google Business Profile.',
      },
      {
        title: "You're on a job when they call.",
        body: 'When you miss a call on your connected line, a text gives the caller another way to reach you.',
        detail: 'Sorry we missed you. What can we help with?',
      },
      {
        title: 'You know what they need before you call back.',
        body: "The message and phone number are together in your inbox. You can reply when you're free.",
        detail: `Customer: ${industry.customerLine} Owner: Thanks. I can follow up with the next available time. Customer: That works.`,
      },
      {
        title: 'After the job, ask for a review.',
        body: 'Mark the job complete and send a quick request for honest feedback.',
        detail: 'Thanks for choosing us. Would you share your experience?',
      },
    ],
  }
}

export function HowItWorks({ industry }: { industry?: GrowthIndustry }) {
  const story = storyFromIndustry(industry)
  const [active, setActive] = useState(0)
  const step = story.steps[active]
  return (
    <section id="how-it-works" className="px-5 py-16">
      <div className="mx-auto max-w-5xl">
        <h2 className="text-3xl font-bold text-white">{story.heading}</h2>
        <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
          {story.steps.map((item, index) => (
            <button
              key={item.title}
              type="button"
              onClick={() => setActive(index)}
              className={`min-w-[220px] rounded-2xl border px-4 py-3 text-left ${index === active ? 'border-[#FF6A55]/50 bg-white/[0.06]' : 'border-white/10'}`}
            >
              <span className="text-xs font-semibold text-[#FF6A55]">Step {index + 1}</span>
              <span className="mt-1 block text-sm font-semibold text-white">{item.title}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-lg font-semibold text-white">{step.title}</p>
            <p className="mt-2 text-white/75">{step.body}</p>
            <p className="mt-3 text-sm text-white/60">{step.detail}</p>
          </div>
          <div className="rounded-[1.6rem] border border-white/10 bg-[#111114] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">Example only</p>
            {active === 0 && (
              <div className="mt-3 space-y-3">
                <label className="block text-sm text-white/55" htmlFor="growth-search-example">Search</label>
                <input id="growth-search-example" readOnly value={story.searchQuery} className="h-11 w-full rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-white" />
                <div className="rounded-xl border border-white/10 p-3">
                  <p className="text-sm font-semibold text-white">{story.serviceTitle}</p>
                  <p className="mt-1 text-sm text-white/65">{story.serviceDetail}</p>
                  <p className="mt-2 text-xs text-white/45">Call or request a quote</p>
                </div>
              </div>
            )}
            {active === 1 && (
              <div className="mt-3 rounded-2xl bg-black/40 p-3">
                <p className="text-xs text-white/45">Missed call</p>
                <p className="mt-2 rounded-xl bg-white/10 px-3 py-2 text-sm text-white">{story.missedText}</p>
              </div>
            )}
            {active === 2 && (
              <div className="mt-3 space-y-2 rounded-2xl bg-black/40 p-3 text-sm">
                <p className="text-xs text-white/45">Shop inbox</p>
                <p className="rounded-xl bg-white/10 px-3 py-2">Customer: {story.customerLine}</p>
                <p className="rounded-xl bg-[#FF6A55]/20 px-3 py-2">Owner: {story.ownerReply}</p>
                <p className="rounded-xl bg-white/10 px-3 py-2">Customer: {story.customerConfirm}</p>
                <p className="pt-1 text-xs font-semibold text-emerald-300">Visit confirmed after the owner and customer agree.</p>
              </div>
            )}
            {active === 3 && (
              <div className="mt-3 rounded-2xl bg-black/40 p-3">
                <p className="text-xs text-white/45">After the job</p>
                <p className="mt-2 rounded-xl bg-white/10 px-3 py-2 text-sm text-white">{story.reviewText}</p>
                <p className="mt-2 text-xs text-white/45">No rating is preselected.</p>
              </div>
            )}
          </div>
        </div>
        <p className="mt-4 text-sm text-white/60">Prefer a quote form? A customer can send the job details from your website without calling.</p>
      </div>
    </section>
  )
}
