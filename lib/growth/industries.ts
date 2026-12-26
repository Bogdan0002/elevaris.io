export interface GrowthIndustry {
  slug: string
  title: string
  navLabel: string
  trade: string
  h1: string
  subhead: string
  exampleCaption: string
  customerLine: string
  formFields: string[]
  faqQ: string
  faqA: string
  previewCta: string
  exampleCta: string
}

export const GROWTH_INDUSTRIES: GrowthIndustry[] = [
  {
    slug: 'auto-repair',
    title: 'Elevaris Growth for Auto Repair Shops',
    navLabel: 'Auto repair',
    trade: 'auto repair',
    h1: "Give drivers a way to reach you while you're under the hood.",
    subhead: 'Show the repairs you handle, collect vehicle details and follow up on missed calls from one inbox.',
    exampleCaption: "Auto repair · Tell the shop what's wrong.",
    customerLine: 'Can you check the brakes on my 2018 Civic this week?',
    formFields: ['Year, make and model', 'Symptoms', 'Callback number'],
    faqQ: 'Can I focus on diesel or collision work?',
    faqA: "Yes. We'll feature the jobs you want and tailor the questions to those repairs.",
    previewCta: 'Get my free preview',
    exampleCta: 'See an auto repair example',
  },
  {
    slug: 'cleaning',
    title: 'Elevaris Growth for Cleaning Businesses',
    navLabel: 'Cleaning',
    trade: 'cleaning',
    h1: 'Get the details you need to quote a cleaning job.',
    subhead: "Let homeowners tell you the size of their home, what needs cleaning and how often they'd like you back.",
    exampleCaption: 'Cleaning · Request a quote by home size.',
    customerLine: 'Three bedrooms, two baths. Can you come every other Friday?',
    formFields: ['ZIP', 'Cleaning type', 'Home size', 'Frequency'],
    faqQ: 'Can I separate one-time cleans from recurring work?',
    faqA: 'Yes. Customers can choose a first clean, repeat visits or a move-out clean based on what you offer.',
    previewCta: 'Get my free preview',
    exampleCta: 'See a cleaning example',
  },
  {
    slug: 'pool-cleaning',
    title: 'Elevaris Growth for Pool Service Companies',
    navLabel: 'Pool cleaning',
    trade: 'pool service',
    h1: 'Find out if a new pool fits your route.',
    subhead: "Show where you work and let homeowners request weekly service or a one-time cleanup while you're out on the route.",
    exampleCaption: 'Pool service · Ask about weekly care or a cleanup.',
    customerLine: 'Green pool in 85204. Can you take a look this week?',
    formFields: ['ZIP', 'Pool type', 'Condition', 'Frequency'],
    faqQ: 'Can customers see which neighborhoods we cover?',
    faqA: "Yes. We'll list your service areas and ask for the pool's location before you call back.",
    previewCta: 'Get my free preview',
    exampleCta: 'See a pool service example',
  },
  {
    slug: 'car-detailing',
    title: 'Elevaris Growth for Auto Detailers',
    navLabel: 'Car detailing',
    trade: 'detailing',
    h1: 'Show the finish. Get the vehicle details.',
    subhead: 'Put your best before-and-after photos next to your packages so drivers can ask for the right detail.',
    exampleCaption: 'Detailing · Ask for the right package.',
    customerLine: 'My SUV has dog hair in the back. Do you offer interior detailing?',
    formFields: ['Vehicle size', 'Package', 'Condition'],
    faqQ: 'Can I show mobile and in-shop options?',
    faqA: "Yes. We'll show where each service is available and ask which option the customer prefers.",
    previewCta: 'Get my free preview',
    exampleCta: 'See a detailing example',
  },
  {
    slug: 'construction',
    title: 'Elevaris Growth for Contractors',
    navLabel: 'Construction',
    trade: 'construction',
    h1: 'Know what the homeowner wants before the site visit.',
    subhead: 'Show past projects and ask about scope, location and timing before you drive out for an estimate.',
    exampleCaption: 'Construction · Ask about the project before the visit.',
    customerLine: "We're remodeling a kitchen this spring. Do you work in our area?",
    formFields: ['Project type', 'ZIP', 'Timeline', 'Optional budget range'],
    faqQ: "Can we feature just the projects we're looking for?",
    faqA: "Yes. We'll organize the site around the work you want to take on.",
    previewCta: 'Get my free preview',
    exampleCta: 'See a construction example',
  },
  {
    slug: 'hvac',
    title: 'Elevaris Growth for HVAC Companies',
    navLabel: 'Heating & cooling',
    trade: 'HVAC',
    h1: "Keep service calls coming in while you're on a job.",
    subhead: 'Give customers a quick way to describe a breakdown, request maintenance or ask about replacing a system.',
    exampleCaption: 'HVAC · Describe the problem and the ZIP.',
    customerLine: 'AC is running but blowing warm air. Do you serve our ZIP?',
    formFields: ['Issue', 'Equipment type', 'ZIP', 'Callback number'],
    faqQ: 'Can we separate repairs from installations?',
    faqA: 'Yes. Each request can tell you which service the customer needs. This is a request form, not emergency dispatch.',
    previewCta: 'Get my free preview',
    exampleCta: 'See an HVAC example',
  },
  {
    slug: 'landscaping',
    title: 'Elevaris Growth for Lawn Care & Landscaping',
    navLabel: 'Lawn care & landscaping',
    trade: 'lawn care',
    h1: 'See which lawn care requests fit your schedule.',
    subhead: 'Let property owners ask for routine mowing, a seasonal cleanup or a landscaping estimate with the details you need.',
    exampleCaption: 'Lawn care · Ask for mowing, cleanup or an estimate.',
    customerLine: 'Looking for weekly mowing on a quarter acre.',
    formFields: ['Property location', 'Approximate size', 'Frequency'],
    faqQ: 'Can I focus on recurring work?',
    faqA: "Yes. We'll feature your maintenance services and ask how often the customer needs a visit.",
    previewCta: 'Get my free preview',
    exampleCta: 'See a lawn care example',
  },
  {
    slug: 'pmu-artists',
    title: 'Elevaris Growth for Permanent Makeup Artists',
    navLabel: 'Permanent makeup',
    trade: 'permanent makeup',
    h1: 'Help clients choose a treatment and ask for a consultation.',
    subhead: 'Show your healed results, explain your services and give clients a private way to ask about their next appointment.',
    exampleCaption: 'Permanent makeup · Ask about a consultation.',
    customerLine: "I'm interested in powder brows. How do I book a consultation?",
    formFields: ['Treatment', 'Availability', 'Preferred contact'],
    faqQ: 'Can I keep my booking link?',
    faqA: 'We can link to your existing booking page and give undecided clients a way to ask questions first.',
    previewCta: 'Get my free preview',
    exampleCta: 'See a permanent makeup example',
  },
  {
    slug: 'roofing',
    title: 'Elevaris Growth for Roofing Companies',
    navLabel: 'Roofing',
    trade: 'roofing',
    h1: 'Give homeowners a clear way to request a roof inspection.',
    subhead: 'Show the roofs you work on and collect the property location and problem while your crew is on site.',
    exampleCaption: 'Roofing · Ask for an inspection.',
    customerLine: 'We noticed a leak after the rain. Can someone inspect it?',
    formFields: ['ZIP', 'Roof type if known', 'Issue', 'Callback number'],
    faqQ: 'Can I separate repairs from replacement requests?',
    faqA: "Yes. Homeowners can choose either or tell you they're unsure. The shop reviews the request before any visit is confirmed.",
    previewCta: 'Get my free preview',
    exampleCta: 'See a roofing example',
  },
]

export function industryBySlug(slug: string): GrowthIndustry | undefined {
  return GROWTH_INDUSTRIES.find((industry) => industry.slug === slug)
}
