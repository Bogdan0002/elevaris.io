import type { FenceSettings } from '../settings'

/** Every live transport needs this switch. Without it a request is saved and waits, and nothing leaves the server. */
export const deliveryOn = () => process.env.FENCE_DELIVERY === 'on'
export const emailReady = () => Boolean(process.env.FENCE_EMAIL_KEY && process.env.FENCE_EMAIL_FROM)
/** Where people reach the public pages. Ops itself may run on another address. */
export const siteAddress = () => (process.env.FENCE_SITE_URL || 'https://www.elevaris.app').replace(/\/$/, '')
export const MAP_KEY = 'FENCE_GOOGLE_MAPS_KEY'

export interface Setting { name: string; ready: boolean; purpose: string; needed: boolean }

/** Which settings the server has. Only the name and yes or no, so this may be shown in Ops. */
export function readiness({ site, office }: FenceSettings): Setting[] {
  const set = (name: string) => Boolean(process.env[name])
  const live = site.mode === 'live', { crm, crmSecretName, emails } = office.delivery
  return [
    { name: 'FENCE_DELIVERY', ready: deliveryOn(), purpose: 'Set to "on" to let requests leave the server. Until then they are saved and held.', needed: live },
    ...(crmSecretName ? [{ name: crmSecretName, ready: set(crmSecretName), purpose: crm === 'webhook' ? 'The https address the CRM listens on.' : 'The private integration token of the CRM.', needed: live && crm !== 'none' }] : []),
    { name: 'FENCE_EMAIL_KEY', ready: set('FENCE_EMAIL_KEY'), purpose: 'Key of the email service. Resend works as it is. FENCE_EMAIL_URL points to another one with the same format.', needed: live && (emails.length > 0 || site.pricing === 'email-range') },
    { name: 'FENCE_EMAIL_FROM', ready: set('FENCE_EMAIL_FROM'), purpose: 'The sender, on a domain the email service has verified.', needed: live && (emails.length > 0 || site.pricing === 'email-range') },
    { name: 'CRON_SECRET', ready: set('CRON_SECRET'), purpose: 'Lets a timer call /api/fence/deliver to try again and to delete old requests. Without it only the button in the inbox does.', needed: live },
    { name: MAP_KEY, ready: set(MAP_KEY), purpose: 'Browser key for Google Maps, limited to our websites. Without it the address field offers the sample yard.', needed: site.features.addressSearch },
  ]
}
