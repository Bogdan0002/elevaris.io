export const TEMPLATE_ID = 'straightshooters-v1'

export const photo = (id: number, width = 1400) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`

export const PHOTOS = {
  hero: 7561181,
  pickup: 13804269,
  outdoorEngine: 29149427,
  jumpStart: 5572275,
  battery: 6473244,
  terminals: 8556051,
  brakes: 30470930,
  cooling: 7854074,
  engineBay: 32282233,
}

export function areaSlug(name: string, state: string) {
  return `${name}, ${state}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function findStraightshootersArea(areas: string[], state: string, slug: string) {
  return areas
    .map((name) => ({ name, slug: areaSlug(name, state), label: `${name}, ${state}` }))
    .find((area) => area.slug === slug)
}

export const SERVICES = [
  {
    name: 'Mobile automotive repairs',
    text: 'Repair inquiries for work that can be reviewed where the vehicle is parked. Send the year, make, model, location and what the vehicle is doing.',
    image: PHOTOS.hero,
  },
  {
    name: 'Engine diagnostics',
    text: 'Diagnostic inquiries for a check-engine light, rough running or a loss of power. Describe when it started. The visit confirms the cause.',
    image: PHOTOS.engineBay,
  },
  {
    name: 'Brake repairs',
    text: 'Brake inquiries for noise, a soft pedal, pulling or vibration. Say whether the vehicle still stops normally.',
    image: PHOTOS.brakes,
  },
  {
    name: 'Battery, starter and alternator replacement',
    text: 'Starting and charging inquiries. Note whether the engine cranks, clicks, or the lights dim while driving.',
    image: PHOTOS.jumpStart,
  },
  {
    name: 'Electrical troubleshooting',
    text: 'Electrical inquiries for lights, accessories, wiring or a vehicle that loses power. Describe what stopped working.',
    image: PHOTOS.terminals,
  },
  {
    name: 'Vehicle maintenance',
    text: 'Maintenance inquiries such as fluids, filters and routine service. Include mileage if you know it.',
    image: PHOTOS.outdoorEngine,
  },
  {
    name: 'Cooling system repairs',
    text: 'Cooling inquiries for overheating, coolant loss or a temperature gauge that climbs. Say whether the vehicle is safe to leave parked.',
    image: PHOTOS.cooling,
  },
  {
    name: 'No-start diagnostics',
    text: 'No-start inquiries for a car or pickup that will not crank or will not stay running. Location and symptoms come first.',
    image: PHOTOS.battery,
  },
]

export type ProblemId = 'nostart' | 'sound' | 'brakes' | 'lights' | 'electrical' | 'maintenance' | 'other'

export const PROBLEMS: Array<{
  id: ProblemId
  label: string
  next: string
  prompts: Array<{ key: string; label: string; options: string[] }>
}> = [
  {
    id: 'nostart',
    label: "My vehicle won't start",
    next: 'Next step: tell us whether it cranks, clicks, or stays silent, and where the vehicle is parked. The mechanic uses that to prepare. This is not a diagnosis.',
    prompts: [
      { key: 'startDetail', label: 'What happens when you try to start it?', options: ['Nothing happens', 'It clicks', 'It cranks but will not start', 'It starts, then dies'] },
    ],
  },
  {
    id: 'sound',
    label: "Something doesn't sound right",
    next: 'Next step: describe the sound, where it seems to come from, and when you hear it. The mechanic listens and checks the vehicle before any repair is discussed.',
    prompts: [
      { key: 'soundWhen', label: 'When do you hear it?', options: ['While driving', 'When braking', 'When starting', 'At idle'] },
    ],
  },
  {
    id: 'brakes',
    label: 'Brake problems',
    next: 'Next step: say whether the vehicle still stops normally, and what you notice. Brake work is confirmed only after the vehicle is checked.',
    prompts: [
      { key: 'brakeDetail', label: 'What are the brakes doing?', options: ['Noise', 'Soft or low pedal', 'Pulling to one side', 'Vibration'] },
    ],
  },
  {
    id: 'lights',
    label: 'Warning lights',
    next: 'Next step: name the light if you can, and say whether the vehicle still drives normally. A light is a starting point, not a confirmed repair.',
    prompts: [
      { key: 'lightDetail', label: 'Which light is on?', options: ['Check engine', 'Battery or charging', 'Oil pressure', 'Temperature', 'ABS or brake', 'Not sure'] },
    ],
  },
  {
    id: 'electrical',
    label: 'Battery or electrical problems',
    next: 'Next step: note starting, charging, lights or accessories that stopped working. Electrical causes are confirmed on the vehicle.',
    prompts: [
      { key: 'electricalDetail', label: 'What is the electrical problem?', options: ['Slow or no crank', 'Lights or accessories', 'Battery keeps dying', 'Charging warning'] },
    ],
  },
  {
    id: 'maintenance',
    label: 'Routine maintenance',
    next: 'Next step: tell us the service you want to ask about and the mileage if you know it. The mechanic confirms what the vehicle needs after seeing it.',
    prompts: [
      { key: 'maintenanceDetail', label: 'What maintenance are you asking about?', options: ['Oil or filters', 'Fluids', 'General service', 'Not sure'] },
    ],
  },
  {
    id: 'other',
    label: 'Something else',
    next: 'Next step: describe the problem in your own words, including where the vehicle is. The mechanic follows up with questions before any work is planned.',
    prompts: [],
  },
]

export const FAQS = [
  {
    q: 'Do you come to the vehicle?',
    a: 'This preview is built around mobile mechanic service: you send the vehicle details and where it is parked, and the mechanic confirms whether that stop works. Call if you need to talk it through.',
  },
  {
    q: 'What should I include in a request?',
    a: 'Year, make, model, where the vehicle is, and what it is doing. A photo helps. The form changes with the problem you pick so the first message is specific.',
  },
  {
    q: 'Does the problem selector diagnose the vehicle?',
    a: 'No. It organizes the request. The next step is a conversation and a look at the vehicle. Nothing on this page is a repair decision.',
  },
  {
    q: 'Can I ask about a pickup?',
    a: 'Yes. Everyday cars, family vehicles and pickups can all be included in a request. Whether a specific job can be done on site is confirmed with the mechanic.',
  },
  {
    q: 'How do I reach the mechanic?',
    a: 'Call the number on this page, or send the request form. Preferred contact can be a call or a text, and texting is only used if you ask for it.',
  },
]
