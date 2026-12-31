import type { FenceSettings } from '../settings'

export type Channel = 'email' | 'webhook' | 'leadconnector' | 'estimate-email'

/** The main switch. Without it a request is saved and waits, and nothing leaves the server. */
export const deliveryOn = () => process.env.FENCE_DELIVERY === 'on'
/**
 * Behind the main switch every channel has its own. Only the email to the company comes with it. A CRM, a web address or
 * an email to the homeowner has to be named in FENCE_CHANNELS, so switching email on can't start anything else.
 */
const channels = () => (process.env.FENCE_CHANNELS ?? 'email').split(',').map((word) => word.trim())
export const channelOn = (channel: Channel) => deliveryOn() && channels().includes(channel)
export const emailReady = () => Boolean(process.env.FENCE_EMAIL_KEY && process.env.FENCE_EMAIL_FROM)

/** Why a job of this channel can't go out right now. It then waits in Ops, and nobody has to find out by a failure. */
export function waitsFor(channel: Channel, { office }: Pick<FenceSettings, 'office'>, verified: readonly string[]): 'delivery-off' | 'channel-off' | 'recipient-open' | 'setup-missing' | null {
  if (!deliveryOn()) return 'delivery-off'
  if (!channelOn(channel)) return 'channel-off'
  if (channel === 'email' && !verified.length) return 'recipient-open'
  if (channel === 'email' || channel === 'estimate-email') return emailReady() ? null : 'setup-missing'
  return office.delivery.crmSecretName && process.env[office.delivery.crmSecretName] ? null : 'setup-missing'
}

/**
 * Before a company takes its first real request, someone has to be able to receive it and to notice when it gets stuck.
 * Only asked for the first launch, so a company that already runs can always be corrected.
 */
export function launchProblems(settings: FenceSettings, verified: readonly string[]): string[] {
  const { emails, crm } = settings.office.delivery
  const ready = [...(emails.length ? ['email' as const] : []), ...(crm !== 'none' ? [crm] : [])].some((channel) => !waitsFor(channel, settings, verified))
  const problems: string[] = []
  if (!ready) {
    if (!deliveryOn()) problems.push('Sending is switched off on this server (FENCE_DELIVERY), so nobody would hear about a request.')
    else if (emails.length && !verified.length) problems.push('No email address has been confirmed with a code yet.')
    else problems.push('No way to send a request is ready yet. Look at “Settings on the server”.')
  }
  if (!process.env.CRON_SECRET) problems.push('The timer for retries is not set up (CRON_SECRET).')
  if (emails.length && !process.env.FENCE_EMAIL_WEBHOOK_SECRET) problems.push('Bounced emails would go unnoticed. Set FENCE_EMAIL_WEBHOOK_SECRET.')
  return problems
}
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
    { name: 'FENCE_CHANNELS', ready: channelOn('email') || crm !== 'none' && channelOn(crm), purpose: 'What may be sent. Without it only the email to the company. Add webhook, leadconnector or estimate-email with commas, like "email,webhook".', needed: live && (crm !== 'none' || site.pricing === 'email-range') },
    ...(crmSecretName ? [{ name: crmSecretName, ready: set(crmSecretName), purpose: crm === 'webhook' ? 'The https address the CRM listens on.' : 'The private integration token of the CRM.', needed: live && crm !== 'none' }] : []),
    { name: 'FENCE_EMAIL_KEY', ready: set('FENCE_EMAIL_KEY'), purpose: 'Key of the email service. Resend works as it is. FENCE_EMAIL_URL points to another one with the same format.', needed: live && (emails.length > 0 || site.pricing === 'email-range') },
    { name: 'FENCE_EMAIL_FROM', ready: set('FENCE_EMAIL_FROM'), purpose: 'The sender, on a domain the email service has verified.', needed: live && (emails.length > 0 || site.pricing === 'email-range') },
    { name: 'FENCE_EMAIL_WEBHOOK_SECRET', ready: set('FENCE_EMAIL_WEBHOOK_SECRET'), purpose: 'The signing secret of the webhook at /api/fence/mail-events. With it Ops knows if an email arrived or bounced.', needed: live && emails.length > 0 },
    { name: 'CRON_SECRET', ready: set('CRON_SECRET'), purpose: 'Lets a timer call /api/fence/deliver to try again and to delete old requests. Without it only the button in the inbox does.', needed: live },
    { name: MAP_KEY, ready: set(MAP_KEY), purpose: 'Browser key for Google Maps, limited to our websites. Without it the address field offers the sample yard.', needed: site.features.addressSearch },
    { name: 'FENCE_GOOGLE_DRAW', ready: process.env.FENCE_GOOGLE_DRAW === 'on', purpose: 'Set to "on" to draw the fence right on the satellite picture. Only after Google agreed in writing. Without it the picture is for looking and the line is drawn on the plan.', needed: false },
    { name: 'FENCE_GOOGLE_3D', ready: process.env.FENCE_GOOGLE_3D === 'on', purpose: 'Set to "on" for the extra view of the real surroundings in 3D. An experiment, paid per view, and the company has to switch it on too.', needed: false },
    { name: 'FENCE_COUNTY_ADDRESS', ready: process.env.FENCE_COUNTY_ADDRESS === 'on', purpose: 'Set to "on" for address suggestions from Hillsborough County. Free, with a credit line.', needed: site.features.addressSearch },
    { name: 'FENCE_LOTS', ready: process.env.FENCE_LOTS === 'hillsborough' || (process.env.FENCE_LOTS === 'regrid' && set('FENCE_REGRID_TOKEN')), purpose: 'Where lot outlines come from: "hillsborough" after the Property Appraiser agreed in writing, or "regrid" with FENCE_REGRID_TOKEN. Without it people draw on a plain grid.', needed: site.features.addressSearch },
    { name: 'FENCE_TERRAIN', ready: process.env.FENCE_TERRAIN === 'usgs', purpose: 'Set to "usgs" for ground heights. Free. Without it the ground is flat and says so.', needed: false },
    { name: 'FENCE_BUILDINGS', ready: process.env.FENCE_BUILDINGS === 'file' && set('FENCE_BUILDINGS_FILE'), purpose: 'Set to "file", with FENCE_BUILDINGS_FILE, for house outlines from Overture. Without it the homeowner can place a simple house.', needed: false },
  ]
}
