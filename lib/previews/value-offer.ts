import { jobNoun, locationLabel, type OfferContext } from './offer-context'

export interface ValueOfferCopy {
  eyebrow: string
  headline: string
  intro: string
  searchLabel: string
  seoTitle: string
  seoBody: string
  seoNote: string
  websiteTitle: string
  websiteBody: string
  busyTitle: string
  busyBody: string
  missedCallExample: string
  missedCallNote: string
  reputationTitle: string
  reputationBody: string
  reviewRequestExample: string
  reviewRequestNote: string
  appTitle: string
  appBody: string
  appItems: string[]
  closeTitle: string
  closeBody: string
}

export function buildValueOfferCopy(context: OfferContext): ValueOfferCopy {
  const name = context.businessName
  const place = locationLabel(context) || 'your area'
  const city = context.city || 'your area'
  const niche = context.searchPhrase || 'local'
  const job = jobNoun(context.niche)
  const searchLabel = `${niche} in ${city}`

  return {
    eyebrow: `Elevaris × ${name}`,
    headline: 'A Smart Website that works for you.',
    intro: `${name} does not need another brochure page. Nearby customers already search, call, and choose a shop. This system is built to help ${name} get found, answer faster, and turn finished work into the next job.`,
    searchLabel,
    seoTitle: `Show up when someone searches for ${searchLabel}.`,
    seoBody: `Right now, a customer looking for ${searchLabel} may never see ${name}. The Smart Website gives Google a real page for the business, with the services, area, and contact details people use to choose a shop.`,
    seoNote: 'Local SEO is included. Search results vary, and rankings are not guaranteed.',
    websiteTitle: 'Give them a place to call, text, or request the job.',
    websiteBody: `The preview is the website for ${name}. A visitor can tap to call, send a text, or request a ${job} estimate with the details and photographs.`,
    busyTitle: 'A missed call still gets a text back.',
    busyBody: `If ${name} cannot answer, the caller gets a text and can reply instead of calling the next shop.`,
    missedCallExample: `Sorry we missed your call to ${name}. What can we help with? Reply to this text and we'll get back to you.`,
    missedCallNote: 'Example text the caller receives after a missed call.',
    reputationTitle: 'After the job, ask for the Google review.',
    reputationBody: `When the work is done, ${name} sends a review request with the Google review link while the visit is still fresh. Reviews help the next customer in ${place} choose the shop.`,
    reviewRequestExample: `Thanks for choosing ${name}. If you have a minute, a Google review helps other customers in ${place} find the shop.`,
    reviewRequestNote: 'Example review request sent after the job.',
    appTitle: 'Run it from your phone.',
    appBody: `New requests, missed-call texts, and follow-ups land in one place. ${name} can check them from the mobile app, even when the shop is busy.`,
    appItems: ['New estimate request', 'Missed-call text', 'Review request sent'],
    closeTitle: 'This is built to bring in more jobs.',
    closeBody: `A shop without a website is easy to skip. The Smart Website helps ${name} get found, catch the call, collect the review, and keep the next customer moving. That is how extra inquiries turn into extra work over time.`,
  }
}
