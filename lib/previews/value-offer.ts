import { jobNoun, locationLabel, nicheLabel, type OfferContext } from './offer-context'

export interface ValueOfferCopy {
  eyebrow: string
  headline: string
  intro: string
  searchLabel: string
  visibilityTitle: string
  visibilityBody: string
  busyTitle: string
  busyBody: string
  missedCallExample: string
  missedCallNote: string
  inquiryExample: string
  easeTitle: string
  easeItems: string[]
  reputationTitle: string
  reputationBody: string
  reviewRequestExample: string
  reviewRequestNote: string
  inboxTitle: string
  inboxBody: string
  careTitle: string
  careBody: string
  worthTitle: string
  worthBody: string
}

function busyLead(niche: string): string {
  if (niche === 'auto-repair' || niche === 'auto-detailing') {
    return 'Working under a vehicle or unable to answer the phone?'
  }
  if (niche.includes('clean')) return 'On a job or unable to answer the phone?'
  if (niche === 'roofing' || niche === 'electrical' || niche === 'plumbing' || niche === 'hvac') {
    return 'On a ladder, in a crawlspace, or unable to answer the phone?'
  }
  return 'Busy with a customer or unable to answer the phone?'
}

export function buildValueOfferCopy(context: OfferContext): ValueOfferCopy {
  const name = context.businessName
  const place = locationLabel(context) || 'your area'
  const city = context.city || 'your area'
  const niche = context.searchPhrase || nicheLabel(context.niche)
  const job = jobNoun(context.niche)
  const services = context.services.length ? context.services : [`${niche} services`]
  const searchLabel = `${niche} in ${city}`

  return {
    eyebrow: `Elevaris × ${name}`,
    headline: 'Turn your online presence into more jobs.',
    intro: `Here's how this website can work for ${name}, even when you're busy with customers.`,
    searchLabel,
    visibilityTitle: 'Be found when customers need you.',
    visibilityBody: `When someone searches for ${searchLabel}, your website and Google Business Profile can work together to support your local visibility and help you compete for nearby searches. Local SEO is included. Search results vary, and rankings are not guaranteed.`,
    busyTitle: "Don't lose jobs because you're busy.",
    busyBody: `${busyLead(context.niche)} If a call is missed, the caller gets a text back, so they can reply instead of calling the next shop.`,
    missedCallExample: `Sorry we missed your call to ${name}. What can we help with? Reply to this text and we'll get back to you.`,
    missedCallNote: 'Example text the caller receives after a missed call.',
    inquiryExample: `Hi, this is a customer in ${city}. I'd like help with ${services[0].toLowerCase()}. Please contact me when you can.`,
    easeTitle: 'Make it easier to become your customer.',
    easeItems: [
      `Request a ${job} estimate online`,
      context.hours ? `Find your location and opening hours` : `Find your location and contact details`,
      'Call your business with one tap',
      `Discover services such as ${services.slice(0, 3).join(', ')} before contacting you`,
    ],
    reputationTitle: 'Ask for the review while the visit is still fresh.',
    reputationBody: `After a completed job, ${name} sends a review request with the Google review link. The customer gets the ask while the visit is still fresh, which helps turn finished work into Google reviews from people in ${place}.`,
    reviewRequestExample: `Thanks for choosing ${name}. If you have a minute, a Google review helps other customers in ${place} find the shop.`,
    reviewRequestNote: 'Example review request sent after the job.',
    inboxTitle: 'Keep every inquiry in one place.',
    inboxBody: `Quote and contact requests from the website arrive by email and stay in your lead list, so you can follow up without digging through missed calls or loose notes.`,
    careTitle: 'We host, maintain, and look after the website.',
    careBody: `Elevaris keeps the site online, handles hosting and SSL, and takes care of updates within the plan. You stay focused on the work.`,
    worthTitle: 'Could one extra job make it worthwhile?',
    worthBody: `If this website helps ${name} secure one additional profitable ${job} in a month, that work could cover the cost of the online presence. This is an illustration of the opportunity, not a promise of extra jobs.`,
  }
}
