import { jobNoun, locationLabel, type OfferContext } from './offer-context'

export interface OfferSlide {
  category: string
  title: string
  body: string
  bottom: string
  cta: string
}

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
  cardTitle: string
  cardBody: string
  cardCta: string
  engagedTitle: string
  engagedBody: string
  engagedCta: string
  slides: OfferSlide[]
  pricingTitle: string
  pricingSubtitle: string
  pricingFeatures: string[]
  storyNote: string
  exampleCustomer: string
  exampleVehicle: string
  exampleRequest: string
  missedReply: string
}

export function buildValueOfferCopy(context: OfferContext): ValueOfferCopy {
  const name = context.businessName
  const place = locationLabel(context) || 'your area'
  const city = context.city || 'your area'
  const niche = context.searchPhrase || 'local'
  const job = jobNoun(context.niche)
  const searchLabel = `${niche} near me`
  const serviceLine = context.services.slice(0, 3).join(' · ') || niche

  return {
    eyebrow: `Elevaris × ${name}`,
    headline: 'Elevaris Growth for this business.',
    intro: `${name} does not need another brochure page. Nearby customers already search, call, and choose a shop. Elevaris Growth helps ${name} get found, follow up when the shop is busy, and keep each request in one place.`,
    searchLabel,
    seoTitle: `Show up when someone searches for ${niche} in ${city}.`,
    seoBody: `Right now, a customer looking for ${niche} in ${city} may never see ${name}. The website gives Google a real page for the business, with the services, area, and contact details people use to choose a shop.`,
    seoNote: 'Illustrative search result. Rankings vary, and rankings are not guaranteed.',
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
    closeBody: `A shop without a website is easy to skip. Elevaris Growth helps ${name} get found, follow up on a missed call, collect a review request, and keep the next customer moving.`,
    cardTitle: 'What happens if you miss a call?',
    cardBody: `See how ${name} can still get the job details.`,
    cardCta: 'See how it works',
    engagedTitle: 'What happens if you miss a call?',
    engagedBody: 'A text can give the caller another way to reach the shop.',
    engagedCta: 'See how it works',
    slides: [
      {
        category: 'The opportunity',
        title: `Someone in ${city} is looking for ${niche}.`,
        body: `They search, compare the shops that show up, and choose who to call. ${name} needs a place in that moment.`,
        bottom: `What makes them choose ${name}?`,
        cta: 'Show me',
      },
      {
        category: 'Get found',
        title: 'Help local customers discover the business.',
        body: `The website gives ${name} a real page for the services offered and the area served, so a nearby search has somewhere to land.`,
        bottom: 'Give potential customers another way to find you.',
        cta: 'What happens next?',
      },
      {
        category: 'Win their trust',
        title: 'They can see what the business offers.',
        body: `On this website, a customer can look through the services, read the Google reviews, and request a ${job} with photographs.`,
        bottom: 'They can reach the business even when nobody can pick up.',
        cta: 'See the request',
      },
      {
        category: 'Capture the opportunity',
        title: 'A new request, ready to review.',
        body: `${name} gets the contact details, the job notes, and any photographs in one place.`,
        bottom: 'Less back-and-forth. More information before the follow-up.',
        cta: 'What if I miss their call?',
      },
      {
        category: 'Recover missed calls',
        title: 'The shop is busy. The follow-up still goes out.',
        body: `When a call through the connected number is missed, an automatic text gives the customer a way to continue.`,
        bottom: 'Another chance to keep the job.',
        cta: 'And after the work?',
      },
      {
        category: 'Build reputation',
        title: 'One finished job can help win the next.',
        body: `After the work, the system can invite the customer to leave a Google review while the visit is still fresh.`,
        bottom: 'Good work helps the next customer in the area choose the business.',
        cta: 'See everything I get',
      },
    ],
    pricingTitle: 'Elevaris Growth.',
    pricingSubtitle: 'From the first search to the follow-up after the job.',
    pricingFeatures: [
      `Custom website for ${name}`,
      'Hosting, maintenance and updates',
      'Local search optimization',
      'Online requests with photo uploads',
      'Automatic missed-call text-back',
      'Customer management and mobile app',
      'Automatic Google review requests',
      'Ongoing support from Elevaris',
    ],
    storyNote: 'Interactive mockup. Example customer and search data.',
    exampleCustomer: 'Alex R.',
    exampleVehicle: serviceLine,
    exampleRequest: `I need help with ${niche}. Can I send photographs and get a time this week?`,
    missedReply: `I found ${name} while looking for ${niche} in ${city}. Could someone get back to me?`,
  }
}
