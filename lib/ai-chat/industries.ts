// Everything that differs from one kind of business to the next. A new industry is one more entry here.

export interface LeadFieldSpec {
  key: string
  /** What the owner reads. */
  label: string
  /** What the AI has to put there. */
  hint: string
  /** A lead counts as qualified when all of these are known. */
  needed?: boolean
}

export interface Industry {
  label: string
  /** Who the assistant talks to, in one line. */
  about: string
  /** Pages worth reading besides prices, services, questions and contact. */
  pages: RegExp
  /** Extra guidance for reading the website. */
  reading: string
  /** What a good receptionist asks here, in this order. */
  asks: string
  fields: LeadFieldSpec[]
  /** Where "this Saturday" is worked out. */
  timeZone: string
}

export const INDUSTRIES = {
  'auto-detailing': {
    label: 'Detailing, coating, film, tint and wraps',
    about: 'car owners asking about detailing, ceramic coating, paint protection film (PPF), window tint or vinyl wraps',
    pages: /detail|ceramic|coating|ppf|paint|protection|film|tint|wrap|correction|interior|exterior|marine|boat|\brv\b/i,
    reading: 'Prices usually depend on vehicle size (sedan, SUV, truck). Keep every size with its own price. Film, tint and wraps often have levels or coverage options: treat each as its own offer.',
    asks: 'which service, then the vehicle (make, model and year), then its condition (swirls, stains, pet hair, new car, old tint to remove) when it matters for that service, then the day they would like',
    fields: [
      { key: 'intent', label: 'What they want', hint: 'why they are writing, in 2 to 6 words, like "Price for a full detail"' },
      { key: 'service', label: 'Service', hint: 'the service or package they are interested in, named the way the business names it. Only something the business lists. If they want something it does not list, leave this empty and put it into question', needed: true },
      { key: 'vehicle', label: 'Vehicle', hint: 'make and model only, like "Chevrolet Tahoe"', needed: true },
      { key: 'year', label: 'Year', hint: 'the model year, four digits' },
      { key: 'condition', label: 'Condition', hint: 'what the customer said about the state of the vehicle' },
      { key: 'date', label: 'Preferred day', hint: 'the day or time they asked for. Add the date when it is clear, without the year, like "Saturday, Jan 9"', needed: true },
      { key: 'extras', label: 'Also mentioned', hint: 'anything else the team should know: budget, place, add-ons, special wishes. Nothing that already stands in another field, and not that they want a call' },
    ],
    timeZone: 'America/New_York',
  },
} satisfies Record<string, Industry>

export type IndustryKey = keyof typeof INDUSTRIES
export const INDUSTRY_KEYS = Object.keys(INDUSTRIES) as [IndustryKey, ...IndustryKey[]]
export const industryOf = (key: string): Industry => INDUSTRIES[key as IndustryKey] || INDUSTRIES['auto-detailing']
