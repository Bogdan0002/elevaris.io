import { GROWTH_CONTACT } from './contact'

export const GROWTH_FAQ = [
  {
    q: 'Is the preview free?',
    a: 'Yes. You can look it over and ask questions before you decide whether to subscribe.',
  },
  {
    q: 'Why is there a monthly fee?',
    a: 'We maintain your website and keep your connected line, inbox, customer records and follow-ups running. You can ask us for help or changes as your business evolves.',
  },
  {
    q: 'What if I already have a Google listing?',
    a: 'Your listing can link to a page where customers see your work, check your services and request a quote.',
  },
  {
    q: 'What happens when I miss a call?',
    a: 'Once your phone setup is connected, eligible missed calls can trigger a text asking how you can help. You can read the reply and follow up from your inbox.',
  },
  {
    q: 'Can I keep my number?',
    a: "We'll check your current phone setup and explain your options before making changes.",
  },
  {
    q: 'Do I need to buy ads?',
    a: 'No. Advertising is optional and priced separately.',
  },
  {
    q: 'Who do I contact for help?',
    a: `Call ${GROWTH_CONTACT.phoneLabel} or email ${GROWTH_CONTACT.email}. ${GROWTH_CONTACT.supportNote}`,
  },
  {
    q: 'What happens if I cancel?',
    a: "We'll confirm cancellation, billing cutoff, domain access, contact export and phone-number options with you before you subscribe. Those terms are not published here yet.",
  },
  {
    q: 'How soon can we launch?',
    a: "We'll confirm a launch date once we've reviewed your details and domain access.",
  },
] as const
