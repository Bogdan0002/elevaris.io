import { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://elevaris.app'
  const lastModified = new Date()

  const routes = [
    '',
    '/web-development',
    '/seo-strategies',
    '/ux-ui-design',
    '/advertising',
    '/ongoing-support',
    '/cleaning',
    '/auto-repair',
    '/pool-cleaning',
    '/car-detailing',
    '/construction',
    '/hvac',
    '/landscaping',
    '/pmu-artists',
    '/roofing',
    '/contact-us',
    '/schedule-a-call',
    '/privacy-policy',
    '/terms-and-conditions',
  ]

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified,
    changeFrequency: route === '' ? 'daily' : 'weekly',
    priority: route === '' ? 1.0 : 0.8,
  }))
}
