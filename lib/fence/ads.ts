/**
 * Tells Google Ads and Meta that an ad led to a saved request. Off unless the server switch, the company's setting and the
 * visitor all say yes. A demo, a preview and our own browsers never get this far: the server decides that per request.
 * Nothing about the person or the project is sent. Written after the public documentation, see docs/fence-ads.md.
 */

export interface AdsConfig {
  /** "AW-123456789" and the label of one conversion action. */
  google?: { id: string; label: string }
  /** The number of the pixel. */
  meta?: { pixel: string }
}
export type Consent = 'yes' | 'no' | null

/** The only way out. Tests put a list in its place. */
export interface AdsOut {
  load: (src: string) => void
  gtag: (...args: unknown[]) => void
  fbq: (...args: unknown[]) => void
}

export interface Ads {
  /** Loads the tags, so they can read the click id from the address. Reports nothing. */
  start: () => void
  /** `id` is random and the same for every try of one request. Both services use it to drop a second one. */
  saved: (id: string) => void
}

export function createAds(config: AdsConfig, consent: () => Consent, out: AdsOut, sent: { has: (id: string) => boolean; add: (id: string) => void }): Ads {
  let started = false
  function start() {
    if (started || consent() !== 'yes') return
    started = true
    const { google, meta } = config
    if (google) {
      out.gtag('consent', 'default', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'denied', analytics_storage: 'denied' })
      out.gtag('js', new Date())
      // Without this Google may look for an email address or a phone number on the page by itself.
      out.gtag('config', google.id, { send_page_view: false, allow_enhanced_conversions: false, allow_ad_personalization_signals: false })
      out.load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(google.id)}`)
    }
    if (meta) {
      // Otherwise the pixel reports every button and the names of the form fields.
      out.fbq('set', 'autoConfig', false, meta.pixel)
      out.fbq('init', meta.pixel)
      out.load('https://connect.facebook.net/en_US/fbevents.js')
    }
  }
  return {
    start,
    saved(id) {
      if (consent() !== 'yes' || sent.has(id)) return
      start()
      sent.add(id)
      if (config.google) out.gtag('event', 'conversion', { send_to: `${config.google.id}/${config.google.label}`, transaction_id: id })
      if (config.meta) out.fbq('track', 'Lead', {}, { eventID: id })
    },
  }
}

// ---- In the browser ----------------------------------------------------------------------------

const KEY = (slug: string) => `fence-ads:${slug}`
/** A browser that asks not to be tracked has answered already, so nobody is asked again. */
export const refusedByBrowser = () => { const wish = navigator as Navigator & { globalPrivacyControl?: boolean }; return Boolean(wish.globalPrivacyControl) || wish.doNotTrack === '1' }
export function readConsent(slug: string): Consent {
  if (refusedByBrowser()) return 'no'
  try { const kept = localStorage.getItem(KEY(slug)); return kept === 'yes' || kept === 'no' ? kept : null } catch { return 'no' }
}
export function keepConsent(slug: string, answer: 'yes' | 'no') { try { localStorage.setItem(KEY(slug), answer) } catch { /* Then nothing is measured. */ } }

export function browserAds(slug: string, config: AdsConfig): Ads {
  const page = window as unknown as { dataLayer?: unknown[]; fbq?: ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...args: unknown[]) => void; push?: unknown }; _fbq?: unknown }
  const seen = (id: string) => `fence-ads-sent:${id}`
  return createAds(config, () => readConsent(slug), {
    load(src) { const script = document.createElement('script'); script.async = true; script.src = src; document.head.append(script) },
    // Google's tag reads the arguments object itself, an array is ignored.
    gtag() { (page.dataLayer ??= []).push(arguments) }, // eslint-disable-line prefer-rest-params
    fbq(...args) {
      if (!page.fbq) { const queue: unknown[] = []; const fbq = Object.assign((...more: unknown[]) => { if (page.fbq?.callMethod) page.fbq.callMethod(...more); else queue.push(more) }, { queue, loaded: true, version: '2.0' }); page.fbq = Object.assign(fbq, { push: fbq }); page._fbq = page.fbq }
      page.fbq(...args)
    },
  }, {
    has: (id) => { try { return sessionStorage.getItem(seen(id)) === '1' } catch { return true } },
    add: (id) => { try { sessionStorage.setItem(seen(id), '1') } catch { /* `has` said yes already. */ } },
  })
}
