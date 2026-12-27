import localFont from 'next/font/local'

// The files are in ./fonts (all under the SIL Open Font License), so a build doesn't depend on Google answering.
// Each face is only downloaded by profiles whose theme asks for it.
const heading = localFont({ src: [{ path: './fonts/barlow-condensed-700.woff2', weight: '700' }, { path: './fonts/barlow-condensed-800.woff2', weight: '800' }], variable: '--font-industrial', preload: false, display: 'swap' })
const body = localFont({ src: './fonts/manrope.woff2', weight: '200 800', variable: '--font-industrial-body', preload: false, display: 'swap' })
const sport = localFont({ src: [{ path: './fonts/saira-condensed-700.woff2', weight: '700' }, { path: './fonts/saira-condensed-800.woff2', weight: '800' }], variable: '--font-sport', preload: false, display: 'swap' })
const slab = localFont({ src: './fonts/roboto-slab.woff2', weight: '100 900', variable: '--font-slab', preload: false, display: 'swap', adjustFontFallback: 'Times New Roman' })
const fresh = localFont({ src: './fonts/bricolage-grotesque.woff2', weight: '200 800', variable: '--font-fresh', preload: false, display: 'swap' })
const soft = localFont({ src: './fonts/fraunces.woff2', weight: '100 900', variable: '--font-soft', preload: false, display: 'swap', adjustFontFallback: 'Times New Roman' })
const bold = localFont({ src: './fonts/archivo.woff2', weight: '100 900', variable: '--font-bold', preload: false, display: 'swap', declarations: [{ prop: 'font-stretch', value: '62% 125%' }] })
const round = localFont({ src: './fonts/gabarito.woff2', weight: '400 900', variable: '--font-round', preload: false, display: 'swap' })
const classic = localFont({ src: './fonts/young-serif.woff2', weight: '400', variable: '--font-classic', preload: false, display: 'swap', adjustFontFallback: 'Times New Roman' })

const text = `${body.variable} [font-family:var(--font-industrial-body),sans-serif]`

/** Classes for the page wrapper; headings opt in with `sign-heading`. */
export const FONT_CLASSES = {
  industrial: `${heading.variable} ${text} [&_.sign-heading]:[font-family:var(--font-industrial),sans-serif]`,
  sport: `${sport.variable} ${text} [&_.sign-heading]:[font-family:var(--font-sport),sans-serif]`,
  heritage: `${slab.variable} ${text} [&_.sign-heading]:[font-family:var(--font-slab),serif]`,
  fresh: `${fresh.variable} ${text} [&_.sign-heading]:[font-family:var(--font-fresh),sans-serif]`,
  bold: `${bold.variable} ${text} [&_.sign-heading]:[font-family:var(--font-bold),sans-serif]`,
  round: `${round.variable} ${text} [&_.sign-heading]:[font-family:var(--font-round),sans-serif]`,
  classic: `${classic.variable} ${text} [&_.sign-heading]:[font-family:var(--font-classic),serif]`,
  soft: `${soft.variable} ${text} [&_.sign-heading]:[font-family:var(--font-soft),serif]`,
}
