// Clickable part outlines for the vehicle parts explorer, traced over the renders in public/parts-explorer.
// Every view is drawn in a 1024-wide coordinate space. The passenger side is the driver side mirrored.

export type PartsVehicle = 'truck' | 'car'
export type PartsView = 'driver' | 'front' | 'passenger' | 'rear' | 'hood'

export interface PartShape {
  key: string
  label: string
  /** What helps identify the right replacement. Never a diagnosis, price or stock claim. */
  tip: string
  d: string
  center: [number, number]
  /** Direction the part travels when the vehicle is pulled apart. */
  explode: [number, number]
  /** Extra tap radius for parts that are small on a phone. */
  hit?: number
}

export interface PartsScene {
  image: string
  lit: string
  size: [number, number]
  /** Visible crop, [x, y, width, height]. */
  frame: [number, number, number, number]
  mirrored?: boolean
  parts: PartShape[]
}

type Point = [number, number]
type Side = 'l' | 'r'

const round = (value: number) => Math.round(value * 10) / 10

/** Closed outline through the points. Gentle turns are curved, real corners stay sharp. */
export function outline(points: Point[]): string {
  const count = points.length
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const at = (index: number) => points[(index + count) % count]
  const start = mid(at(-1), at(0))
  let d = `M${round(start[0])} ${round(start[1])}`
  for (let index = 0; index < count; index += 1) {
    const [before, here, after] = [at(index - 1), at(index), at(index + 1)]
    const turn = Math.abs(Math.atan2(after[1] - here[1], after[0] - here[0]) - Math.atan2(here[1] - before[1], here[0] - before[0]))
    const angle = Math.min(turn, Math.PI * 2 - turn)
    const next = mid(here, after)
    d += angle < 0.75
      ? `Q${round(here[0])} ${round(here[1])} ${round(next[0])} ${round(next[1])}`
      : `L${round(here[0])} ${round(here[1])}L${round(next[0])} ${round(next[1])}`
  }
  return `${d}Z`
}

const ellipse = (cx: number, cy: number, rx: number, ry = rx) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`

const flip = (points: Point[], sum: number): Point[] => points.map(([x, y]) => [round(sum - x), y])
/** Left half of a symmetric part, completed on the right. */
const whole = (half: Point[], sum: number): Point[] => [...half, ...flip(half, sum).reverse()]

function middle(points: Point[]): Point {
  const xs = points.map((point) => point[0])
  const ys = points.map((point) => point[1])
  return [round((Math.min(...xs) + Math.max(...xs)) / 2), round((Math.min(...ys) + Math.max(...ys)) / 2)]
}

const SIDE_NAME: Record<Side, string> = { l: 'Driver-side', r: 'Passenger-side' }

const TIPS = {
  hood: 'Tell us the year and trim. Hood scoops, vents and a change in body style can all make a hood different.',
  fender: 'Fenders can change with wheel flares, trim holes and antenna openings. A photo of yours helps.',
  'front-bumper': 'Let us know about fog lights, tow hooks and parking sensors, and whether you need the brackets too.',
  'rear-bumper': 'Mention parking sensors, a hitch cutout or a step. Tell us if you need the bumper only or the brackets as well.',
  grille: 'Grilles often change by trim level. A photo of the front of your vehicle is the fastest way to match it.',
  headlight: 'Halogen, HID and LED assemblies can differ. A photo of your existing headlight can help identify the correct version.',
  taillight: 'Bulb and LED taillights use different connectors. Send a photo of the lens and the plug if you can.',
  'brake-light': 'Some include a bed or cargo light. A photo of the lens and the plug helps match it.',
  mirror: 'Mirrors can have different connections and features. Let us know if yours is heated, powered, folding or equipped with a turn signal.',
  'front-door': 'Include your vehicle’s cab or body style, model year and whether you need the complete door or just the shell.',
  'rear-door': 'Tell us the cab or body style, and whether you need the glass, regulator and trim or just the shell.',
  windshield: 'Rain sensors, cameras and antennas can change the glass. Tell us what is mounted near your rearview mirror.',
  'rear-glass': 'Let us know if yours slides open, is heated or has an antenna in the glass.',
  wheel: 'Count the lug nuts and read the size on the tire sidewall. Tell us if you need one wheel or a full set.',
  bed: 'Bed length and dual rear wheels matter. Tell us if you need the full bed or one bedside panel.',
  quarter: 'Quarter panels are usually cut from a donor car. Tell us which section you need and send a photo of the damage.',
  tailgate: 'Let us know if your tailgate includes a backup camera, step or electronic release.',
  trunk: 'Mention a backup camera, spoiler or keyhole, and whether you need the lid only or the hinges too.',
  exhaust: 'Tell us the engine size and whether you need the tip only or the pipe and muffler with it.',
  engine: 'Your engine size and vehicle identification details can help determine compatibility.',
  radiator: 'Engine size, transmission type and whether you have a tow package can all change the radiator.',
  fan: 'Tell us if you need the motor, the blades or the whole shroud. A photo of the plug helps.',
  alternator: 'The amp rating is often printed on the case. Engine size and a photo of the plug help match it.',
  battery: 'The group size on the label and the side the positive terminal is on help match the right fit.',
  'air-box': 'Engine size matters here. Tell us if you need the full box, the lid or the air flow sensor housing.',
  'intake-tube': 'Tell us the engine size, and if any hoses or sensors plug into yours.',
  coolant: 'Tell us the engine size, and if you need the cap, the level sensor or the hoses with it.',
  hose: 'Tell us the engine size and which end it connects to. A photo of the old hose helps.',
} as const

type TipKey = keyof typeof TIPS

function part(key: string, label: string, tip: TipKey, points: Point[], explode: Point, hit?: number): PartShape {
  return { key, label, tip: TIPS[tip], d: outline(points), center: middle(points), explode, hit }
}
function traced(key: string, label: string, tip: TipKey, d: string, center: Point, explode: Point, hit?: number): PartShape {
  return { key, label, tip: TIPS[tip], d, center, explode, hit }
}

/* ---------- Truck ---------- */

const truckSide = (side: Side): PartShape[] => {
  const name = SIDE_NAME[side]
  const f = side === 'l' ? 'fl' : 'fr'
  const r = side === 'l' ? 'rl' : 'rr'
  return [
    traced('hood', 'Hood', 'hood', 'M69 243C76 238 90 233 104 230.8C150 225 200 221 245 219L250 224.5C200 227 140 233 101 241C91 244 85 249 81 254L69 255Z', [165, 233], [-10, -62], 40),
    traced(`fender-${side}`, `${name} front fender`, 'fender', 'M103.500 255L82 254C86 247 92 243 101 241C150 234 200 227 250 224.5L290.500 225C286 235 285 255 285.500 285C286 320 290 345 295 362L272 360C270 340 268 330 262 318C256 303 245 292 227 288.500C200 286 175 286.500 152 290C140 293 133 298 128 304L127 301L102 300Z', [215, 258], [-34, -30]),
    traced(`door-${f}`, `${name} front door`, 'front-door', 'M291 225C293 221 296 219 300 216L340 190L370 172.500C380 166 390 162 400 159C425 152 455 149 485.500 148L482 220C479 255 478.500 300 479 325C479.500 345 481 355 483 363.500L297 364.400C291 345 286.500 320 285.700 285C285.300 255 286.500 240 291 225Z', [385, 290], [-14, 20]),
    traced(`door-${r}`, `${name} rear door`, 'rear-door', 'M485.500 148L612 147C626 147 632 152 636 163C642 185 646 215 647.500 250C649 285 648 310 646 328C643 348 634 361 612 362L483 363.500C481 355 479.500 345 479 325C478.500 300 479 255 482 220Z', [563, 285], [22, 20]),
    traced(`bed-${side}`, `Truck bed (${name.toLowerCase()})`, 'bed', 'M661 224L953 219C956 225 956 230 956 238L934 244C930 246 929.500 250 929.500 255L930 294C930 297 932 298 935 298.500L956 299L955.500 320L936 322C931 323 930 330 929 345L927 361L882 366L882 354L866 354C865 335 862 320 856 305C850 290 843 285 828 283.500C800 281.500 775 282 752 284.500C740 287 732 297 726 310C719 328 715 345 713 356L707 357L704 373L661 373Z', [790, 252], [44, -34]),
    traced(`taillight-${side}`, `${side === 'l' ? 'Left' : 'Right'} taillight`, 'taillight', 'M934 243.500L955 238C958 245 959 255 958.500 268L957 298.500L935 298C931 297.500 930 296 930 293L929.600 252C929.600 247 931 245 934 243.500Z', [944, 269], [66, -26], 44),
    traced('rear-bumper', 'Rear bumper', 'rear-bumper', 'M935 323L973 320L975 332L975 346L978 349L976 357L960 361L961 367L953 367L950 363L928 361.500L930 340Z', [953, 343], [58, 26], 40),
    traced('front-bumper', 'Front bumper', 'front-bumper', 'M54 323L68 310L69 298L87 296L102 289L102 300L127 301C122 308 119 318 117 325L112 345L109 396.500L80 395L75 383L61 378L55 355L51 326Z', [84, 345], [-52, 26], 44),
    traced(`headlight-${side}`, `${side === 'l' ? 'Left' : 'Right'} headlight`, 'headlight', 'M69 255.600L103.300 255.600L102.400 288.500L87 295.500L69 297Z', [86, 275], [-60, -22], 44),
    traced(`wheel-${f}`, `Front wheel (${name.toLowerCase()})`, 'wheel', ellipse(191, 375, 65), [191, 375], [-16, 48]),
    traced(`wheel-${r}`, `Rear wheel (${name.toLowerCase()})`, 'wheel', ellipse(791.500, 374.500, 64), [791.500, 374.500], [22, 50]),
    traced(`mirror-${side}`, `${name} mirror`, 'mirror', 'M313 226L317 213L330 201L348 199.500C351 201 351.500 210 351.300 226L336 232.500L320 232Z', [332, 216], [-44, -58], 46),
  ]
}

const T_FRONT = 1019
// Seen from the front, the passenger side is on the left of the picture.
const truckFront = (): PartShape[] => {
  const pair = (points: Point[], side: Side) => (side === 'r' ? points : flip(points, T_FRONT))
  const vector = (x: number, y: number, side: Side): Point => [side === 'r' ? -x : x, y]
  const fender: Point[] = [[265, 264], [252, 275], [247, 292], [245, 315], [219, 312], [213, 330], [213, 380], [225, 389], [198, 404], [196, 395], [200, 350], [210, 320], [228, 297], [250, 275]]
  const tire: Point[] = [[196, 490], [205, 530], [211, 545], [213, 581], [292, 585], [289, 620], [284, 645], [275, 651], [212, 650], [203, 640], [197, 580], [195, 520]]
  const lamp: Point[] = [[219, 313], [260, 315], [301, 317], [302, 345], [304, 396], [270, 393], [229, 388], [218, 379], [214, 346]]
  const mirror: Point[] = [[181, 243], [184, 228], [192, 223], [240, 223], [248, 226], [249, 243], [264, 246], [257, 266], [250, 272], [225, 272], [221, 268], [184, 265], [181, 260]]
  const both: Side[] = ['r', 'l']
  return [
    ...both.map((side) => part(side === 'r' ? 'wheel-fr' : 'wheel-fl', `Front wheel (${SIDE_NAME[side].toLowerCase()})`, 'wheel', pair(tire, side), vector(34, 34, side))),
    part('windshield', 'Windshield', 'windshield', whole([[510, 143], [341, 148], [331, 152], [318, 170], [300, 205], [284, 238], [278, 259], [295, 260], [318, 251], [352, 249], [510, 249]].slice(1, -1) as Point[], T_FRONT), [0, -46]),
    part('hood', 'Hood', 'hood', whole([[318, 299], [302, 310], [301, 316], [246, 314], [248, 288], [256, 270], [266, 263], [293, 262], [318, 253], [352, 251]], T_FRONT), [0, -26]),
    part('front-bumper', 'Front bumper', 'front-bumper', whole([[334, 446], [310, 427], [303, 400], [229, 391], [215, 391], [197, 405], [195, 443], [197, 481], [205, 530], [211, 545], [213, 579], [330, 584], [355, 577]], T_FRONT), [0, 46]),
    part('grille', 'Grille', 'grille', whole([[318, 298], [302, 310], [304, 398], [312, 425], [333, 444]], T_FRONT), [0, 14]),
    ...both.map((side) => part(`fender-${side}`, `${SIDE_NAME[side]} front fender`, 'fender', pair(fender, side), vector(40, -6, side), 40)),
    ...both.map((side) => part(`headlight-${side}`, `${side === 'l' ? 'Left' : 'Right'} headlight`, 'headlight', pair(lamp, side), vector(58, 14, side), 48)),
    ...both.map((side) => part(`mirror-${side}`, `${SIDE_NAME[side]} mirror`, 'mirror', pair(mirror, side), vector(46, -22, side), 48)),
  ]
}

const T_REAR = 1027
// Seen from behind, the driver side is on the left of the picture.
const truckRear = (): PartShape[] => {
  const pair = (points: Point[], side: Side) => (side === 'l' ? points : flip(points, T_REAR))
  const vector = (x: number, y: number, side: Side): Point => [side === 'l' ? -x : x, y]
  const tire: Point[] = [[205, 559], [260, 561], [299, 565], [298, 610], [296, 654], [287, 668], [222, 671], [214, 659], [207, 608]]
  const lamp: Point[] = [[215, 306], [248, 305], [250, 437], [203, 434], [199, 416], [200, 336], [206, 314]]
  const mirror: Point[] = [[213, 251], [216, 231], [225, 226], [266, 226], [273, 232], [266, 266], [222, 266], [214, 259]]
  const both: Side[] = ['l', 'r']
  return [
    ...both.map((side) => part(side === 'l' ? 'wheel-rl' : 'wheel-rr', `Rear wheel (${SIDE_NAME[side].toLowerCase()})`, 'wheel', pair(tire, side), vector(34, 34, side))),
    part('rear-glass', 'Rear window', 'rear-glass', whole([[336, 152], [327, 159], [312, 195], [299, 236], [292, 258], [296, 264]], T_REAR), [0, -34]),
    part('brake-light', 'Third brake light', 'brake-light', whole([[462, 125], [459, 129], [460, 146]], T_REAR), [0, -58], 38),
    part('rear-bumper', 'Rear bumper', 'rear-bumper', whole([[205, 478], [193, 481], [192, 493], [196, 502], [201, 528], [193, 535], [198, 553], [205, 557], [260, 559], [300, 564], [437, 567], [445, 560]], T_REAR), [0, 46]),
    part('tailgate', 'Tailgate', 'tailgate', whole([[251, 269], [254, 470]], T_REAR), [0, 8]),
    ...both.map((side) => part(`taillight-${side}`, `${side === 'l' ? 'Left' : 'Right'} taillight`, 'taillight', pair(lamp, side), vector(56, 4, side), 46)),
    ...both.map((side) => part(`mirror-${side}`, `${SIDE_NAME[side]} mirror`, 'mirror', pair(mirror, side), vector(50, -24, side), 46)),
  ]
}

/* ---------- Car ---------- */

const carSide = (side: Side): PartShape[] => {
  const name = SIDE_NAME[side]
  const f = side === 'l' ? 'fl' : 'fr'
  const r = side === 'l' ? 'rl' : 'rr'
  return [
    traced('hood', 'Hood', 'hood', 'M69 291C78 280 95 270 124 261C160 252 215 243 265 238.500L277 239.500L251 251.500C215 254 175 262 143 279C130 277.500 100 281 83 286Z', [180, 262], [-14, -60], 38),
    traced(`fender-${side}`, `${name} front fender`, 'fender', 'M144 281C176 262 215 254 251 251.500L277 239.500L306 233.500L315.500 243C310 248 308 258 306 275C304 300 304.500 325 308 345C310 362 313 375 320 381.500L294.500 381.500C294.500 365 293.500 355 291 346C286 330 279 318 268 309C252 298 232 293.500 213 294C192 295 172 305 159 318L120 298C130 293 138 288 144 281Z', [255, 275], [-34, -28]),
    traced(`door-${f}`, `${name} front door`, 'front-door', 'M310 252L322 240L378 205.500L406 188.500C430 176 455 170 482 168C510 165 535 164 557.500 163.500L545 240C540 262 539 285 538.800 310C538.800 340 540 360 542 381L330 382.800C320 382 315 374 312 364C307 345 304.500 320 304.600 300C305 280 306 265 310 252Z', [425, 305], [-14, 22]),
    traced(`door-${r}`, `${name} rear door`, 'rear-door', 'M557.500 163.500L640 165.500C665 168 690 174 712 184C735 196 757 209 775 221C778 226 777.500 232 776 240C771 255 765 270 758 280C750 289 738 295 728 304C715 320 708 332 702 346C697 360 691 375 680 378.500C670 380.500 655 380.500 640 380.500L542 381C540 360 538.800 340 538.800 310C539 285 540 262 545 240Z', [630, 300], [20, 22]),
    traced(`quarter-${side}`, `${name} quarter panel`, 'quarter', 'M776 221C758 209 742 199 727 190.500L757 177.500C795 190 830 206 866 219L944 229L948 245L897 249C893 250 894 252.500 897 254.500L941 281C934 291 928 299 919 300L830 305C815 297 800 295 785 295.500C764 297 748 304 736 315C726 326 719 338 713 352L705 341C712 327 718 316 728 304C738 295 750 289 758 280C766 268 773 252 777 238Z', [838, 265], [36, -36]),
    traced(`taillight-${side}`, `${side === 'l' ? 'Left' : 'Right'} taillight`, 'taillight', 'M895 249.500L925 246.500L949 246C953 252 955.500 262 956 281.500L941 280.500L896 254.500C893 252 893 250 895 249.500Z', [933, 262], [66, -18], 44),
    traced('rear-bumper', 'Rear bumper', 'rear-bumper', 'M830 305.500L919 300.500C928 299 934 291 941 281.500L956 282C962 290 968 298 971 306C973 320 973.500 330 973 345L960 366L943 379.500L859 390C861 365 857 345 848 328C843 318 838 311 830 305.500Z', [912, 342], [54, 24]),
    traced('front-bumper', 'Front bumper', 'front-bumper', 'M60 309L76 309.500L83 312C97 310 107 305 119 299L158 318.500C146 333 139 350 137 370C136 382 137 392 139 398.500L115 398C90 395 65 390 54 387L48.500 381.500L53 375L49 354C48 335 52 320 60 309Z', [92, 352], [-50, 26]),
    traced(`headlight-${side}`, `${side === 'l' ? 'Left' : 'Right'} headlight`, 'headlight', 'M61 307C66 299 70 294 75 290C90 283 120 278.500 139 278.500C144 279 144.500 281.500 142 284C133 290 126 294 119 298C105 304 95 309 83 310.500L76 308Z', [100, 294], [-60, -26], 40),
    traced(`wheel-${f}`, `Front wheel (${name.toLowerCase()})`, 'wheel', ellipse(215, 371, 65.500), [215, 371], [-14, 48]),
    traced(`wheel-${r}`, `Rear wheel (${name.toLowerCase()})`, 'wheel', ellipse(785, 371.500, 65), [785, 371.500], [16, 50]),
    traced(`mirror-${side}`, `${name} mirror`, 'mirror', 'M345 230C349 222 357 217 366 216C377 215.500 379 219 379 228L379 239.500L358 244L342 247L346 240Z', [361, 231], [-40, -62], 46),
  ]
}

const C_FRONT = 1030
const carFront = (): PartShape[] => {
  const pair = (points: Point[], side: Side) => (side === 'r' ? points : flip(points, C_FRONT))
  const vector = (x: number, y: number, side: Side): Point => [side === 'r' ? -x : x, y]
  const fender: Point[] = [[246, 283], [231, 294], [218, 312], [214, 335], [211, 354], [200, 350], [191, 357], [187, 375], [188, 390], [172, 406], [168, 395], [171, 365], [185, 335], [210, 308], [236, 290]]
  const tire: Point[] = [[170, 562], [185, 578], [267, 582], [264, 617], [259, 630], [185, 635], [178, 628], [171, 597]]
  const lamp: Point[] = [[188, 374], [191, 358], [200, 351], [250, 364], [295, 378], [321, 420], [257, 414], [231, 420], [201, 409], [190, 396]]
  const mirror: Point[] = [[168, 267], [173, 256], [190, 249], [221, 245], [228, 252], [228, 279], [237, 281], [231, 295], [203, 291], [170, 277]]
  const both: Side[] = ['r', 'l']
  return [
    ...both.map((side) => part(side === 'r' ? 'wheel-fr' : 'wheel-fl', `Front wheel (${SIDE_NAME[side].toLowerCase()})`, 'wheel', pair(tire, side), vector(34, 34, side), 40)),
    part('windshield', 'Windshield', 'windshield', whole([[330, 165], [318, 167], [295, 200], [272, 240], [256, 270], [254, 277]], C_FRONT), [0, -44]),
    part('hood', 'Hood', 'hood', whole([[297, 377], [255, 366], [213, 354], [215, 335], [219, 312], [232, 295], [250, 279]], C_FRONT), [0, -20]),
    part('front-bumper', 'Front bumper', 'front-bumper', whole([[298, 379], [323, 422], [257, 416], [231, 422], [201, 411], [189, 394], [172, 408], [166, 420], [165, 460], [167, 510], [171, 560], [183, 576], [280, 580], [312, 576]], C_FRONT), [0, 34]),
    part('grille', 'Grille', 'grille', whole([[326, 518], [312, 530], [299, 548], [312, 558], [360, 562]], C_FRONT), [0, 58]),
    ...both.map((side) => part(`fender-${side}`, `${SIDE_NAME[side]} front fender`, 'fender', pair(fender, side), vector(40, -8, side), 36)),
    ...both.map((side) => part(`headlight-${side}`, `${side === 'l' ? 'Left' : 'Right'} headlight`, 'headlight', pair(lamp, side), vector(60, 8, side), 46)),
    ...both.map((side) => part(`mirror-${side}`, `${SIDE_NAME[side]} mirror`, 'mirror', pair(mirror, side), vector(46, -24, side), 46)),
  ]
}

const C_REAR = 1021
const carRear = (): PartShape[] => {
  const pair = (points: Point[], side: Side) => (side === 'l' ? points : flip(points, C_REAR))
  const vector = (x: number, y: number, side: Side): Point => [side === 'l' ? -x : x, y]
  const tire: Point[] = [[191, 505], [198, 532], [210, 560], [222, 565], [277, 557], [276, 600], [272, 628], [264, 638], [205, 639], [196, 628], [191, 580]]
  const quarter: Point[] = [[272, 262], [276, 280], [285, 306], [251, 303], [222, 305], [215, 313], [214, 340], [219, 372], [213, 393], [205, 406], [189, 413], [189, 385], [195, 350], [205, 318], [222, 300], [240, 283], [258, 262]]
  const lamp: Point[] = [[216, 315], [223, 307], [251, 305], [287, 308], [353, 313], [387, 337], [350, 366], [299, 370], [223, 374], [219, 363], [216, 336]]
  const mirror: Point[] = [[178, 290], [183, 275], [195, 268], [228, 265], [237, 271], [240, 281], [216, 308], [188, 304], [180, 299]]
  const both: Side[] = ['l', 'r']
  return [
    ...both.map((side) => part(side === 'l' ? 'wheel-rl' : 'wheel-rr', `Rear wheel (${SIDE_NAME[side].toLowerCase()})`, 'wheel', pair(tire, side), vector(34, 34, side), 40)),
    part('rear-glass', 'Rear window', 'rear-glass', whole([[330, 171], [316, 173], [308, 184], [292, 220], [279, 256]], C_REAR), [0, -40]),
    part('rear-bumper', 'Rear bumper', 'rear-bumper', whole([[346, 422], [325, 417], [312, 402], [301, 372], [223, 376], [214, 395], [206, 408], [188, 415], [187, 460], [191, 500], [198, 532], [210, 558], [221, 563], [244, 556], [284, 553]], C_REAR), [0, 40]),
    part('trunk', 'Trunk lid', 'trunk', whole([[280, 259], [274, 264], [276, 278], [286, 307], [355, 312], [386, 337], [355, 366], [302, 370], [313, 400], [326, 415], [347, 420]], C_REAR), [0, -12]),
    ...both.map((side) => part(`quarter-${side}`, `${SIDE_NAME[side]} quarter panel`, 'quarter', pair(quarter, side), vector(34, -26, side))),
    ...both.map((side) => part(`taillight-${side}`, `${side === 'l' ? 'Left' : 'Right'} taillight`, 'taillight', pair(lamp, side), vector(54, 8, side), 46)),
    ...both.map((side) => traced(`exhaust-${side}`, `Exhaust tip (${SIDE_NAME[side].toLowerCase()})`, 'exhaust', side === 'l' ? ellipse(302.500, 556, 18, 14) : ellipse(C_REAR - 302.500, 556, 18, 14), [side === 'l' ? 302.500 : C_REAR - 302.500, 556], vector(10, 74, side), 34)),
    ...both.map((side) => part(`mirror-${side}`, `${SIDE_NAME[side]} mirror`, 'mirror', pair(mirror, side), vector(46, -28, side), 46)),
  ]
}

/* ---------- Under the hood ---------- */

const engineBay = (): PartShape[] => [
  part('radiator', 'Radiator', 'radiator', [[130, 452], [185, 442], [250, 436], [790, 430], [850, 445], [898, 460], [898, 500], [910, 640], [880, 700], [855, 715], [200, 712], [150, 690], [125, 640], [125, 500]], [0, 40]),
  traced('fan', 'Cooling fan', 'fan', ellipse(514, 605, 163, 115), [514, 605], [0, 84]),
  part('engine', 'Engine', 'engine', [[370, 68], [415, 64], [455, 68], [490, 64], [540, 68], [580, 68], [640, 70], [652, 90], [672, 160], [688, 230], [690, 255], [668, 282], [640, 290], [612, 320], [630, 345], [630, 380], [600, 398], [570, 392], [556, 412], [535, 430], [480, 430], [458, 412], [445, 400], [410, 408], [376, 400], [350, 420], [322, 408], [310, 380], [325, 355], [350, 335], [345, 320], [312, 318], [286, 300], [285, 268], [320, 246], [330, 262], [332, 230], [345, 170], [360, 100]], [0, -30]),
  part('intake-tube', 'Intake tube', 'intake-tube', [[122, 215], [135, 190], [165, 180], [195, 188], [205, 210], [194, 245], [192, 268], [215, 300], [255, 318], [290, 338], [302, 365], [302, 391], [240, 390], [190, 370], [140, 345], [112, 310], [105, 265]], [-46, 26]),
  part('air-box', 'Air filter box', 'air-box', [[120, 62], [275, 66], [279, 76], [274, 130], [262, 185], [245, 236], [228, 244], [207, 238], [207, 208], [196, 186], [165, 178], [134, 188], [112, 226], [90, 232], [84, 205], [82, 168], [100, 110]], [-50, -28]),
  part('hose', 'Radiator hose', 'hose', [[198, 445], [204, 418], [225, 396], [260, 385], [310, 391], [345, 408], [370, 428], [300, 430], [262, 420], [240, 430], [234, 450], [214, 454]], [-64, 34], 34),
  part('coolant', 'Coolant tank', 'coolant', [[750, 80], [776, 74], [782, 65], [810, 66], [816, 74], [858, 78], [870, 95], [878, 112], [878, 145], [868, 178], [835, 184], [800, 186], [765, 180], [748, 155], [743, 115]], [44, -42]),
  part('battery', 'Battery', 'battery', [[778, 197], [795, 196], [800, 201], [820, 200], [824, 195], [928, 194], [934, 201], [956, 201], [965, 220], [995, 282], [995, 300], [977, 400], [815, 402], [802, 372], [790, 330], [775, 290], [770, 240]], [54, 10]),
  part('alternator', 'Alternator', 'alternator', [[655, 308], [680, 288], [705, 278], [745, 278], [775, 295], [785, 320], [790, 350], [810, 375], [808, 395], [785, 402], [765, 408], [750, 425], [715, 425], [690, 415], [675, 385], [655, 370], [642, 350], [645, 332]], [18, 44]),
]

/* ---------- Scenes ---------- */

const asset = (name: string) => ({ image: `/parts-explorer/${name}.webp`, lit: `/parts-explorer/${name}-lit.webp` })
const side = (name: string, parts: PartShape[], mirrored = false): PartsScene => ({ ...asset(name), size: [1024, 576], frame: [28, 118, 968, 344], mirrored, parts })
const square = (name: string, parts: PartShape[], frame: PartsScene['frame']): PartsScene => ({ ...asset(name), size: [1024, 768], frame, parts })

const hood = square('engine-bay', engineBay(), [40, 20, 944, 730])

export const PARTS_SCENES: Record<PartsVehicle, Record<PartsView, PartsScene>> = {
  truck: {
    driver: side('truck-side', truckSide('l')),
    front: square('truck-front', truckFront(), [150, 100, 720, 572]),
    passenger: side('truck-side', truckSide('r'), true),
    rear: square('truck-rear', truckRear(), [150, 100, 724, 592]),
    hood,
  },
  car: {
    driver: side('car-side', carSide('l')),
    front: square('car-front', carFront(), [140, 120, 750, 535]),
    passenger: side('car-side', carSide('r'), true),
    rear: square('car-rear', carRear(), [150, 120, 722, 540]),
    hood,
  },
}

export const PARTS_VIEWS: Array<{ id: PartsView; label: string; short: string }> = [
  { id: 'driver', label: 'Driver side', short: 'Driver' },
  { id: 'front', label: 'Front', short: 'Front' },
  { id: 'passenger', label: 'Passenger side', short: 'Passenger' },
  { id: 'rear', label: 'Rear', short: 'Rear' },
  { id: 'hood', label: 'Under the hood', short: 'Hood up' },
]

/** First view that shows a part, so a list item can bring it back on screen. */
export function viewForPart(vehicle: PartsVehicle, key: string, current: PartsView): PartsView | undefined {
  const scenes = PARTS_SCENES[vehicle]
  if (scenes[current].parts.some((item) => item.key === key)) return current
  return PARTS_VIEWS.find((view) => scenes[view.id].parts.some((item) => item.key === key))?.id
}
