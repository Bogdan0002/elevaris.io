import { applyPreviewDefaults } from '@/lib/previews/helpers'
import type { PreviewConfig } from '@/lib/previews/types'

// Local fallback for the long-standing Mako Bros URL when the database row is missing.
export const MAKO_BROS_PREVIEW: PreviewConfig = applyPreviewDefaults({
  slug: 'mako-bros-window-cleaning',
  niche: 'cleaning',
  templateId: 'cleaning-v1',
  mode: 'preview',
  business: {
    name: 'Mako Bros Window Cleaning',
    city: 'Orlando',
    state: 'FL',
    phone: '+1 407-883-2877',
  },
  offer: {
    shortText: 'Crystal Clear. Shark Sharp.',
  },
  branding: {
    primaryColor: '#1B8CA8',
    accentColor: '#0D3B52',
  },
  services: [
    'Residential Window Cleaning',
    'Pressure Washing',
    'Soft Washing',
    'Exterior Window Cleaning',
  ],
  areasServed: [
    'Orlando',
    'Winter Park',
    'Maitland',
    'Altamonte Springs',
    'Lake Mary',
    'Apopka',
    'Oviedo',
    'Windermere',
    'Dr. Phillips',
    'College Park',
  ],
  hours: 'Mon-Sat: 8am-7pm',
  hero: {
    headline: 'Clearer Windows Across Orlando',
    subheadline: 'Residential and commercial window cleaning for properties in Orlando.',
  },
})
