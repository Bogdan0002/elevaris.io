import Link from 'next/link'
import { GROWTH_CONTACT } from '@/lib/growth/contact'
import { GROWTH_INDUSTRIES } from '@/lib/growth/industries'

const groups = [
  {
    title: 'Elevaris',
    links: [
      { label: 'How it works', href: '/#how-it-works' },
      { label: 'Examples', href: '/#examples' },
      { label: 'Pricing', href: '/#pricing' },
    ],
  },
  {
    title: 'Industries',
    links: GROWTH_INDUSTRIES.map((industry) => ({ label: industry.navLabel, href: `/${industry.slug}` })),
  },
  {
    title: 'Services',
    links: [
      { label: 'Design', href: '/ux-ui-design' },
      { label: 'Development', href: '/web-development' },
      { label: 'Local SEO', href: '/seo-strategies' },
      { label: 'Ongoing support', href: '/ongoing-support' },
      { label: 'Advertising', href: '/advertising' },
    ],
  },
  {
    title: 'Contact',
    links: [
      { label: 'Contact', href: '/contact-us' },
      { label: 'Schedule a call', href: '/schedule-a-call' },
      { label: 'Privacy', href: '/privacy-policy' },
      { label: 'Terms', href: '/terms-and-conditions' },
    ],
  },
]

export function GrowthFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#0B0B0B] px-5 py-12 text-white">
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-2 lg:grid-cols-5">
        <div>
          <p className="text-lg font-semibold">Elevaris</p>
          <p className="mt-3 text-sm leading-relaxed text-white/65">We help local service businesses bring in inquiries, follow up and win repeat work.</p>
          <p className="mt-4 text-sm text-white/65">
            <a href={GROWTH_CONTACT.phoneHref} className="hover:text-white">{GROWTH_CONTACT.phoneLabel}</a>
            <br />
            <a href={GROWTH_CONTACT.emailHref} className="hover:text-white">{GROWTH_CONTACT.email}</a>
          </p>
        </div>
        {groups.map((group) => (
          <div key={group.title}>
            <p className="text-sm font-semibold">{group.title}</p>
            <ul className="mt-3 space-y-2">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-white/65 hover:text-white">{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mx-auto mt-10 max-w-6xl text-sm text-white/45">© {new Date().getFullYear()} Elevaris</p>
    </footer>
  )
}
