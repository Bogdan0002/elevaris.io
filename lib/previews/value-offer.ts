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
  inquiryExample: string
  easeTitle: string
  easeItems: string[]
  reputationTitle: string
  reputationBody: string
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
  const niche = nicheLabel(context.niche)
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
    busyBody: `${busyLead(context.niche)} Customers can still send a request from your website. You get an email alert, so the inquiry is waiting when you can respond.`,
    inquiryExample: `Hi, this is a customer in ${city}. I'd like help with ${services[0].toLowerCase()}. Please contact me when you can.`,
    easeTitle: 'Make it easier to become your customer.',
    easeItems: [
      `Request a ${job} estimate online`,
      context.hours ? `Find your location and opening hours` : `Find your location and contact details`,
      'Call your business with one tap',
      `Discover services such as ${services.slice(0, 3).join(', ')} before contacting you`,
    ],
    reputationTitle: 'Build a reputation that brings in more business.',
    reputationBody: `Your website can point satisfied customers to your Google review link, so it is easier for them to share their experience and for new customers in ${place} to learn about ${name}.`,
    inboxTitle: 'Keep every inquiry in one place.',
    inboxBody: `Quote and contact requests from the website arrive by email and stay in your lead list, so you can follow up without digging through missed calls or loose notes.`,
    careTitle: 'We host, maintain, and look after the website.',
    careBody: `Elevaris keeps the site online, handles hosting and SSL, and takes care of updates within the plan. You stay focused on the work.`,
    worthTitle: 'Could one extra job make it worthwhile?',
    worthBody: `If this website helps ${name} secure one additional profitable ${job} in a month, that work could cover the cost of the online presence. This is an illustration of the opportunity, not a promise of extra jobs.`,
  }
}
