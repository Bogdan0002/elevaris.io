import { contrast } from '@/lib/previews/site/theme'
import type { PartsVehicle } from '@/lib/previews/specialty/parts-map'

export const colors = [
  { name: 'Midnight Black', hex: '#171821' },
  { name: 'Pearl White', hex: '#EEEFF5' },
  { name: 'Metallic Purple', hex: '#7838D6' },
  { name: 'Candy Apple Red', hex: '#C51121' },
  { name: 'Electric Blue', hex: '#0864EE' },
  { name: 'British Racing Green', hex: '#005B41' },
  { name: 'Burnt Orange', hex: '#EF5A14' },
  { name: 'Gunmetal Gray', hex: '#525969' },
]
export type PaintColor = typeof colors[number]
/** The big pictures in public/paint-studio/pickup, one per color plus primer. */
export const pickupImage = (name: string) => '/paint-studio/pickup/' + name.toLowerCase().replace(/ /g, '-') + '.webp'

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const lighter = (hex: string, amount: number) => '#' + channels(hex).map(c => Math.round(c + (255 - c) * amount).toString(16).padStart(2, '0')).join('')
/** Brighter without washing it out: only the lightness goes up. */
function raise(hex: string, amount: number) {
  const [r, g, b] = channels(hex).map(c => c / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), span = max - min, l = (max + min) / 2
  const hue = !span ? 0 : max === r ? ((g - b) / span + 6) % 6 : max === g ? (b - r) / span + 2 : (r - g) / span + 4
  const next = Math.min(1, l + amount), a = (span ? span / (1 - Math.abs(2 * l - 1)) : 0) * Math.min(next, 1 - next)
  const part = (n: number) => { const k = (n + hue * 2) % 12; return Math.round((next - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0') }
  return '#' + part(0) + part(8) + part(4)
}
/** Page colors from a paint: `solid` for buttons, `on` for the words on them, `light` for words on black. */
export function shades(hex: string) {
  const solid = contrast(hex, '#060607') < 1.4 ? '#3A3D4B' : hex
  let light = hex
  for (let step = 1; contrast(light, '#131316') < 4.6 && step < 50; step++) light = raise(hex, step * 0.02)
  return { solid, light, pale: lighter(light, 0.5), on: contrast('#FFFFFF', solid) >= 4 ? '#FFFFFF' : '#0B0B0F', rgb: channels(solid).join(', ') }
}
export const finishes = ['Gloss', 'Matte', 'Metallic'] as const
export type Finish = typeof finishes[number]
export type PaintView = 'driver' | 'front' | 'rear'

// Map the pearl bodywork's light levels to the new pigment. Keep panel seams
// dark and let bright booth reflections approach white through the clear coat.
export function tones(hex: string, finish: Finish) {
  const pigment = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  const matte = finish === 'Matte'
  const metallic = finish === 'Metallic'
  return Array.from({ length: 256 }, (_, luma) => {
    const level = Math.max(0, luma - 60) / 158
    const light = Math.min(1.05, Math.pow(level, matte ? 1.4 : metallic ? 4.1 : 3.1))
    const reflect = matte ? 0.06 * level : metallic
      ? 0.075 * level ** 3 + 0.64 * Math.max(0, (luma - 239) / 16) ** 2
      : 0.05 * level + 0.85 * Math.max(0, (luma - 230) / 25) ** 2
    return pigment.map(channel => Math.min(255, (6 + light * channel * (matte ? 0.85 : 1)) * (1 - reflect) + 255 * reflect))
  })
}

// In the original parts explorer image coordinates. Inner contours cut out
// glass, trim, handles, lights and grilles with the even-odd fill rule.
export const bodywork: Record<PartsVehicle, Record<PaintView, string>> = {
  car: {
    driver: `
      M60 478L64 470L61 442L62 414Q63 389 91 359Q117 318 336 298L357 298
      L520 221Q604 180 863 200Q878 192 895 194L894 205Q940 218 1085 274L1182 286L1190 307
      Q1143 306 1120 311Q1107 318 1176 351L1196 352Q1197 367 1213 383L1218 431Q1214 461 1176 474L1074 487
      C1096 332 870 326 886 498L368 498C379 328 151 325 174 499Q74 494 60 478Z
      M386 315Q497 233 557 219Q611 201 796 205Q886 208 969 278Q959 286 910 289Z
      M432 298Q423 276 460 270Q476 266 474 294Z
      M72 388Q79 374 86 366Q118 349 170 347Q199 349 134 378L105 389L95 385Z
      M76 468L80 443L114 437L106 466Z M128 427L132 417L164 414L157 426Z
      M608 335Q629 326 667 328Q680 337 627 340Q605 341 608 335Z
      M884 317Q914 308 945 312Q952 322 902 323Q882 323 884 317Z`,
    front: `
      M201 645Q181 574 187 462Q187 400 221 375L262 328Q338 168 379 168Q567 146 777 168Q818 168 896 328L934 371
      Q970 405 970 455Q974 587 955 646Q948 655 833 652L330 652Q212 654 201 645Z
      M280 314Q310 240 357 187Q560 165 799 187Q845 234 878 314Q578 310 280 314Z
      M222 396L330 425L362 474L277 465L259 472Q211 469 210 442Q210 405 222 396Z
      M935 396L825 425L795 474L876 465L896 472Q945 469 946 442Q947 405 935 396Z
      M188 514L201 520V536L189 532Z M968 514L956 520V536L967 532Z
      M217 558L304 571L279 616L226 607Z M939 558L854 571L879 616L928 607Z
      M335 614Q351 580 369 581Q569 588 788 581Q805 581 822 614Q826 628 798 628Q585 636 358 628Q328 628 335 614Z
      M189 309Q184 281 246 276Q261 274 256 315Z M901 315Q895 274 910 276Q975 279 973 310Z`,
    rear: `
      M237 630Q204 577 212 438L234 358Q237 344 269 313Q334 172 372 175Q563 155 778 175Q817 173 880 313Q904 337 914 358L936 429Q947 570 910 631L881 619Q880 568 835 568H307Q267 568 267 619Z
      M311 291Q321 250 351 198Q576 173 797 198Q823 240 837 291Q574 282 311 291Z
      M251 420Q235 374 246 354Q252 340 285 344L396 352Q411 353 434 379Q406 413 392 413Z
      M897 420Q913 374 902 354Q896 340 863 344L752 352Q737 353 714 379Q742 413 756 413Z`,
  },
  truck: {
    driver: `
      M66 404L67 396L86 380V371L108 369L128 357L130 319H85L88 304Q105 284 306 273L311 281L344 280
      L460 199Q495 173 782 175Q807 175 811 191Q834 283 819 469L374 474L370 458L342 449Q328 373 311 365
      Q296 353 190 361Q157 364 148 403Z
      M376 294Q371 275 395 263Q471 198 527 196Q605 189 748 191Q772 191 775 209L779 276Q766 284 683 285Z
      M535 316Q552 310 588 314L589 322L536 324Z M747 311Q766 306 800 309V318L747 320Z
      M827 283L1194 277L1195 297Q1161 301 1162 312V369Q1169 374 1196 374L1194 398H1170Q1161 400 1157 453L1103 459V441L1083 442Q1078 360 1051 355Q1024 349 953 353Q916 354 908 377Q894 411 891 444H886L882 465L834 466L833 453H825Z`,
    front: `
      M220 487Q213 388 247 349Q275 304 291 296Q350 142 384 146Q552 130 709 141L707 153L727 154L725 142L761 146Q796 142 854 296Q873 305 899 349Q932 390 925 487L801 497L778 518Q570 525 366 518L343 497Z
      M308 295L367 166Q570 152 779 166L837 295L809 296L789 285Q575 277 355 285L332 295Z
      M248 350L339 355Q342 341 360 334Q574 328 785 334Q801 341 808 355L899 350L906 436L802 448Q791 492 767 500Q565 505 377 500Q355 494 343 448L240 436Z`,
    rear: `
      M298 301Q344 140 376 143Q568 125 773 143Q809 139 856 301Z
      M326 296Q356 171 378 169Q578 159 777 169Q800 171 828 296Z
      M514 161Q515 141 526 141H630Q639 141 641 161Z
      M246 308H910Q951 397 934 538L871 540V528H284V540L220 536Q204 395 246 308Z
      M280 342H249Q224 344 224 372L223 478Q224 492 243 492H282Z
      M874 342H905Q930 344 930 372L931 478Q930 492 911 492H872Z
      M529 361Q529 352 538 352H616Q625 352 625 361V390Q625 400 616 400H538Q529 400 529 390Z
      M215 547L454 554L467 596Q470 608 481 608H673Q685 608 688 596L699 554L939 547V564L874 565L860 629L660 638L655 630H498L493 638L293 629L280 565L215 564Z`,
  },
}
