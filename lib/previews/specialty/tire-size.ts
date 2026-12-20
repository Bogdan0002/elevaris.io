export type TireSizePart = 'type' | 'width' | 'ratio' | 'construction' | 'rim' | 'load' | 'speed'

export interface TireSize {
  /** Sidewall prefix: P (passenger), LT (light truck) or ST (special trailer). */
  type?: 'P' | 'LT' | 'ST'
  width: number
  ratio: number
  construction: string
  rim: number
  load?: number
  speed?: string
  /** Normalized, e.g. "225/65R17 102H" or "ST225/75R15 117M". P is left off like most retailers do. */
  text: string
}

const SPEED_MPH: Record<string, number> = { L: 75, M: 81, N: 87, P: 93, Q: 99, R: 106, S: 112, T: 118, U: 124, H: 130, V: 149, W: 168, Y: 186 }

/** Reads metric sidewall sizes like "225/65R17", "P265/70 R17 113T", "LT275/65R18" or "ST225/75R15 117/112M". */
export function parseTireSize(input: string): TireSize | null {
  const match = /^\s*(P|LT|ST)?\s*(\d{3})\s*[/\s-]\s*(\d{2})\s*(Z?R|D|B)\s*-?\s*(\d{2}(?:\.5)?)\s*(?:(\d{2,3})\s*\/?\s*\d{0,3}\s*([A-Z]))?\s*$/i.exec(input)
  if (!match) return null
  const type = match[1]?.toUpperCase() as TireSize['type']
  const width = Number(match[2])
  const ratio = Number(match[3])
  const rim = Number(match[5])
  if (width < 125 || width > 405 || ratio < 25 || ratio > 95 || rim < 12 || rim > 26) return null
  const construction = match[4].toUpperCase()
  const load = match[6] ? Number(match[6]) : undefined
  const speed = match[7]?.toUpperCase()
  const prefix = type === 'LT' || type === 'ST' ? type : ''
  return { type, width, ratio, construction, rim, load, speed, text: `${prefix}${width}/${ratio}${construction}${rim}${load && speed ? ` ${load}${speed}` : ''}` }
}

const TYPES = {
  P: { value: 'P · Passenger', text: 'A passenger tire, made for cars, SUVs and light pickups.' },
  LT: { value: 'LT · Light truck', text: 'A light truck tire: stiffer sidewalls and more load capacity for pickups that haul and tow.' },
  ST: { value: 'ST · Special trailer', text: 'A special trailer tire, built to carry trailer loads and resist sway. ST tires belong on the trailer, never on the truck pulling it.' },
}

export function explainTirePart(part: TireSizePart, size: TireSize): { label: string; value: string; text: string } {
  switch (part) {
    case 'type': {
      const type = TYPES[size.type || 'P']
      return { label: 'Tire type', value: size.type ? type.value : 'Passenger', text: size.type ? type.text : 'No letter in front means a metric passenger tire, the kind on most cars and SUVs.' }
    }
    case 'width':
      return { label: 'Tire width', value: `${size.width} mm`, text: `The tire is ${size.width} millimeters wide, measured sidewall to sidewall.` }
    case 'ratio':
      return { label: 'Aspect ratio', value: `${size.ratio}%`, text: `The sidewall is ${size.ratio}% as tall as the tire is wide. Lower numbers mean a shorter, sportier sidewall.` }
    case 'construction':
      return { label: 'Construction', value: size.construction === 'D' || size.construction === 'B' ? 'Bias ply' : 'Radial', text: size.construction.endsWith('R') ? 'R means radial construction, the standard for almost every car, truck and SUV today.' : 'Bias-ply construction, mostly found on trailers and specialty tires.' }
    case 'rim':
      return { label: 'Wheel diameter', value: `${size.rim}"`, text: `Fits a ${size.rim}-inch wheel. This number has to match your rims.` }
    case 'load':
      return { label: 'Load index', value: String(size.load ?? '—'), text: 'How much weight each tire can carry. Your new tires should match or beat the load index your vehicle calls for.' }
    case 'speed':
      return {
        label: 'Speed rating',
        value: size.speed ?? '—',
        text: size.speed && SPEED_MPH[size.speed] ? `The highest sustained speed the tire is built for. ${size.speed} is rated up to ${SPEED_MPH[size.speed]} mph.` : 'The highest sustained speed the tire is built for.',
      }
  }
}
