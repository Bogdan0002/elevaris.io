import type { RoomKey, WashTool } from './specialty/types'
import type { OfferContext } from './offer-context'

/** Everything the Smart Website demo needs to feel like it was made for this one business. */
export interface SmartWebsiteCopy {
  /** Questions the sticky bar rotates through. They open a loop; the demo answers it. */
  teasers: string[]
  searchQuery: string
  customer: string
  request: string
  missedText: string
  missedReply: string
  bookedReply: string
  reviewText: string
  /** Wording that only fits some businesses. The demo has neutral defaults for each. */
  siteCta?: string
  edition?: boolean
  truck?: boolean
  /** A part the customer in the demo taps on the vehicle instead of typing a message. */
  pick?: { view: 'driver'; part: string; label: string; vehicle: string }
  /** A warning light the customer in the demo taps on the dashboard. */
  light?: { id: string; label: string; detail: string }
  /** The customer in the demo washes the truck, or marks a dent on it. */
  wash?: { label: string; detail: string; room?: RoomKey; hint?: string; tool?: WashTool }
  damage?: { label: string; detail: string; rearCar?: boolean }
  inbox?: { request: string; ready: { title: string; text: string } }
  doneLabel?: string
  /** Shown instead of "Closed" when they answer day and night. */
  openLabel?: string
  /** What goes along with the request, when it isn't photos. */
  sent?: { chip: string; text: string }
  scenes: {
    search: DemoScene
    site: DemoScene
    missed: DemoScene & { afterTitle: string }
    inbox: DemoScene
    review: DemoScene
  }
  recapTitle: string
  recap: Array<{ key: 'search' | 'site' | 'missed' | 'inbox' | 'review'; text: string }>
}

export interface DemoScene {
  title: string
  /** Label on the button that leads to the next scene. */
  next: string
}

const alwaysOpen = (hours = '') => /\b24\s*\/\s*7\b|24 hours a day|(sunday|sun)\W+open 24 hours/i.test(hours)

export function buildValueOfferCopy(context: OfferContext): SmartWebsiteCopy {
  const copy = baseCopy(context)
  const built = context.templateId === 'whites-auto-shop-v1' ? { ...copy, ...symptomCopy(copy, context) }
    : context.trade ? tradeCopy(copy, context)
    : /salvage/.test(context.templateId || '') ? { ...copy, ...salvageCopy(copy, context) } : copy
  return context.lang === 'es' ? spanishOffer(built, context) : built
}

/** Which story the demo plays on this website. Stored with the analytics, so stories can be compared. */
export function demoScenario(copy: SmartWebsiteCopy): string {
  if (copy.edition) return 'edition'
  if (copy.truck) return 'truck_build'
  if (copy.pick) return 'part_pick'
  if (copy.light) return 'warning_light'
  if (copy.wash) return 'wash'
  return copy.damage ? 'damage' : 'quote_request'
}

function spanishOffer(copy: SmartWebsiteCopy, context: OfferContext): SmartWebsiteCopy {
  const name = context.businessName
  const city = context.city || 'tu ciudad'
  return {
    ...copy,
    teasers: ['¿Qué pasa cuando no puedes contestar una llamada?', 'Una luz del tablero a las 9 PM. ¿Y luego?', '¿Y si no pueden explicar el problema?'],
    searchQuery: context.shopStudio ? 'Mecánico cerca de mí' : copy.searchQuery,
    customer: copy.customer,
    missedText: context.demo
      ? `¡Hola! Gracias por llamar a ${name}. Disculpa que no pudimos contestar. ${context.demo.question}`
      : copy.missedText,
    missedReply: context.demo?.reply || copy.missedReply,
    bookedReply: 'El jueves en la mañana me queda bien.',
    reviewText: `Gracias por confiar en ${name}. ¿Nos dejas una reseña en Google? Nos ayuda mucho.`,
    siteCta: copy.siteCta === 'Show us the problem' || context.shopStudio ? 'Mostrar mi problema' : copy.siteCta,
    light: copy.light ? { ...copy.light, label: 'Luz del motor', detail: 'Fija, y el carro está temblando' } : copy.light,
    inbox: { request: 'Nueva solicitud', ready: { title: 'Cita lista', text: 'Honda Civic 2017 · Jueves, 9:00 AM' } },
    doneLabel: 'Carro entregado',
    scenes: {
      search: { title: `Un cliente busca “Mecánico cerca de mí” y encuentra ${name} en ${city}.`, next: '¿Qué ven después?' },
      site: { title: 'Entran a la página y marcan la luz del tablero.', next: '¿Y si llaman?' },
      missed: { title: 'El mecánico está ocupado. Suena el teléfono.', afterTitle: 'La página les escribe de vuelta.', next: '¿A dónde llega todo?' },
      inbox: { title: 'El carro y el problema, ya anotados en la app.', next: '¿Y después de la reparación?' },
      review: { title: 'Terminan el trabajo y piden una reseña en Google.', next: '¿Qué incluye?' },
    },
    recapTitle: 'Eso es lo que la hace inteligente.',
    recap: [
      { key: 'search', text: 'Ayuda a que te encuentren en tu ciudad' },
      { key: 'site', text: 'Toma solicitudes de día y de noche' },
      { key: 'missed', text: 'Contesta por mensaje cuando no puedes' },
      { key: 'inbox', text: 'Guarda cada cliente en una sola app' },
      { key: 'review', text: 'Pide reseñas de Google por ti' },
    ],
  }
}

/** What the demo tells for every kind of cleaner that brings its own tool. */
const CLEANING_STORIES: Record<string, { room: RoomKey; tool: WashTool; hint: string; busy: string; night: string; noun: string; who: string; needs: string; site: string; missed: string; inbox: string; review: string; booked?: string; slot?: string } | undefined> = {
  gutters: { room: 'gutter', tool: 'scoop', hint: 'Empty it, then tell us about your house', busy: 'on a ladder', night: 'It’s pouring over somebody’s gutter', noun: 'gutter', who: 'A homeowner', needs: 'has water running over the gutters.', site: 'They empty the gutter, pick what they need, and it’s yours.', missed: 'You’re on a ladder. The phone rings.', inbox: 'The house and the problem, already written down.', review: 'It rains, and it runs. It asks for the review.' },
  'window-cleaning': { room: 'picture', tool: 'squeegee', hint: 'Pull once, then count your windows', busy: 'on a ladder', night: 'Someone wants their windows done', noun: 'window', who: 'Somebody', needs: 'can’t see their yard anymore.', site: 'They clean the window, count theirs, and it’s yours.', missed: 'You’re two floors up. The phone rings.', inbox: 'How many windows and how high, already written down.', review: 'They see the yard again. It asks for the review.' },
  'pressure-washing': { room: 'driveway', tool: 'jet', hint: 'Wash it, then show us yours', busy: 'holding the wand', night: 'Someone wants their driveway washed', noun: 'washing', who: 'A homeowner', needs: 'has a black driveway.', site: 'They wash the driveway, show you theirs, and it’s yours.', missed: 'The machine is running. You don’t hear the phone.', inbox: 'What it is and how big, already written down.', review: 'The neighbors come look. It asks for the review.' },
  'carpet-cleaning': { room: 'carpet', tool: 'steam', hint: 'Clean it, then count your rooms', busy: 'running the machine', night: 'Someone just spilled wine', noun: 'carpet', who: 'Somebody', needs: 'just spilled something.', site: 'They clean the stain, count their rooms, and it’s yours.', missed: 'The machine is running. You don’t hear the phone.', inbox: 'The rooms and the stain, already written down.', review: 'The stain is gone. It asks for the review.' },
  'air-duct': { room: 'duct', tool: 'vacuum', hint: 'Clean it, then tell us about your home', busy: 'in an attic', night: 'Someone’s dryer needs two rounds', noun: 'duct', who: 'A homeowner', needs: 'found dust on everything again.', site: 'They clean the duct, tell you about their home, and it’s yours.', missed: 'You’re in an attic. The phone rings.', inbox: 'The home and the vents, already written down.', review: 'The air is clear. It asks for the review.' },
  'hood-cleaning': { room: 'hood', tool: 'scraper', hint: 'Scrape it, then tell us about your kitchen', busy: 'on a roof', night: 'A restaurant asks for a price', noun: 'hood', who: 'A restaurant owner', needs: 'has grease dripping on the line.', site: 'They scrape the hood, tell you about their kitchen, and it’s yours.', missed: 'You’re on a roof with a scraper. The phone rings.', inbox: 'The kitchen and the hoods, already written down.', review: 'The kitchen opens on time. It asks for the review.', booked: 'Sunday after we close works.', slot: 'Sunday, 10:30 PM' },
}

/** Sites described as data: the trade picks the scene, the shop's own file picks the words. */
function tradeCopy(copy: SmartWebsiteCopy, context: OfferContext): SmartWebsiteCopy {
  const { trade, demo } = context
  const own: Partial<SmartWebsiteCopy> = demo ? {
    request: demo.request,
    missedText: `Hey! Thanks for calling ${context.businessName}. Sorry we missed you. ${demo.question}`,
    missedReply: demo.reply,
  } : {}
  // The first words of the request are the headline of the card, the rest goes under it.
  const [label, ...more] = (demo?.request || copy.request).split(/(?<=[.!?])\s+/)
  const detail = more.join(' ') || context.businessName
  const tidy = label.replace(/\.$/, '')
  if (context.edition && demo) {
    return {
      ...copy, ...own, edition: true, truck: true,
      searchQuery: 'custom RAM trucks near me',
      teasers: ['What if a buyer calls after hours?', 'Who follows up on a build?', 'How do you reach the dealer?'],
      siteCta: 'Configure your truck',
      missedText: `Thanks for contacting us about the Black Mountain Edition! ${demo.question}`,
      bookedReply: 'Yes, please introduce me to the dealer.',
      inbox: { request: 'Dealer request', ready: { title: 'Dealer intro sent', text: 'Follow up with Mike on Friday' } },
      doneLabel: 'Buyer connected',
      reviewText: 'How was your experience with Tecstar? Would you share it in a Google review?',
      scenes: {
        search: { ...copy.scenes.search, title: 'A buyer searches for custom RAM trucks.' },
        site: { title: 'They lift a black RAM and pick bronze wheels.', next: 'What if they call?' },
        missed: { ...copy.scenes.missed, title: 'The sales team misses their call.' },
        inbox: { title: 'Your team follows up and introduces a dealer.', next: 'After the introduction?' },
        review: { ...copy.scenes.review, title: 'The buyer gets a Google review request.' },
      },
      recap: copy.recap.map(item => item.key === 'site' ? { ...item, text: 'Captures buyer and dealer inquiries' } : item),
    }
  }
  if (demo?.truck) {
    return {
      ...copy, ...own, truck: true,
      searchQuery: `diesel performance near ${context.city || 'me'}`,
      teasers: ['What happens when you miss a call?', 'A lift request at 9 PM. Now what?', 'What if they want a lift quote?'],
      siteCta: 'Build your truck',
      bookedReply: 'Let’s go ahead with the lift.',
      inbox: { request: 'New build inquiry', ready: { title: 'Lift booked', text: '2019 F-250 · Thursday, 9 AM' } },
      doneLabel: 'Truck picked up',
      scenes: {
        ...copy.scenes,
        site: { title: 'They try a lift and pick black wheels.', next: 'What if they call?' },
        missed: { ...copy.scenes.missed, title: 'You’re under a truck. The phone rings.' },
        inbox: { title: 'You get their build, follow up and book the job.', next: 'After pickup?' },
        review: { ...copy.scenes.review, title: 'Lift installed. It asks for a Google review.' },
      },
      recap: copy.recap.map(item => item.key === 'site' ? { ...item, text: 'Turns truck builds into quote requests' } : item),
    }
  }
  if (trade === 'mechanic' || trade === 'diesel') {
    const light = /light/i.test(demo?.request || 'light')
    return { ...copy, ...symptomCopy(copy, context), ...own, light: light ? { id: 'check-engine', label: tidy, detail } : undefined, inbox: { request: 'New repair request', ready: { title: 'Appointment set', text: 'Thursday, 9:00 AM' } } }
  }
  if (trade === 'transmission') {
    return {
      ...copy, ...own,
      searchQuery: `transmission repair in ${context.city || 'my town'}`,
      siteCta: 'Show the symptoms',
      inbox: { request: 'New transmission request', ready: { title: 'Appointment set', text: 'Thursday, 9:00 AM' } },
      scenes: {
        ...copy.scenes,
        search: { ...copy.scenes.search, title: `A driver${context.city ? ` in ${context.city}` : ''} needs a transmission shop.` },
        site: { ...copy.scenes.site, title: 'They show the shift problem, even when you’re closed.' },
      },
    }
  }
  if (trade === 'exhaust') return { ...copy, ...symptomCopy(copy, context), ...own, searchQuery: copy.searchQuery, light: undefined, teasers: copy.teasers, inbox: { request: 'New repair request', ready: { title: 'Appointment set', text: 'Thursday, 9:00 AM' } } }
  if (trade === 'truck-road' || trade === 'roadside' || trade === 'tire-rescue') {
    const truck = trade === 'truck-road', tire = trade === 'tire-rescue'
    const open = tire && alwaysOpen(context.hours)
    return {
      ...copy, ...own,
      openLabel: open ? 'Open 24/7' : undefined,
      sent: tire ? { chip: 'Location added', text: 'With the tire and the location' } : undefined,
      teasers: tire ? ['Busy on a callout? Who answers?', 'A blowout at 2 AM. What next?', 'How do drivers share their location?']
        : ['What happens when you’re under a truck and the phone rings?', `${truck ? 'A truck' : 'Somebody'} breaks down at 9 PM. Then what?`, 'What if they can’t say where they are?'],
      searchQuery: open ? `24 hour mobile tire repair ${context.city}` : copy.searchQuery,
      siteCta: tire ? 'Show us the tire' : truck ? 'Show us what broke' : 'Show us what happened',
      bookedReply: truck ? 'Yes, come on out. I’m at the dock.' : 'Yes, come on out. I’ll wait here.',
      inbox: { request: 'New breakdown', ready: { title: 'You’re on the way', text: 'Location and problem attached' } },
      doneLabel: truck ? 'Truck rolling again' : 'Back on the road',
      scenes: {
        ...copy.scenes,
        search: { ...copy.scenes.search, title: tire ? `A driver blows a tire near ${context.city}.` : `A ${truck ? 'truck' : 'car'} breaks down${context.city ? ` near ${context.city}` : ''}.` },
        site: { ...copy.scenes.site, title: tire ? 'They tap the bad tire and send where they are.' : `They show you what ${truck ? 'broke' : 'happened'} and where they are.` },
        missed: { ...copy.scenes.missed, title: 'You’re out on a job. The phone rings.' },
        inbox: { title: tire ? 'The tire, the size and the location, written down.' : 'The problem and the location, already written down.', next: 'And after the repair?' },
        review: { ...copy.scenes.review, title: `${truck ? 'The truck rolls' : 'They’re moving'} again. It asks for the review.` },
      },
      recap: copy.recap.map((item) => (item.key === 'site' ? { ...item, text: 'Takes breakdown requests day and night' } : item)),
    }
  }
  if (trade === 'detailing') {
    return {
      ...copy, ...own,
      teasers: ['What happens when you miss a call?', 'Someone wants a detail at 9 PM. Then what?', 'What if they just want a price?'],
      siteCta: 'Get a price',
      wash: { label: tidy, detail },
      bookedReply: 'Saturday morning works.',
      inbox: { request: 'New detail request', ready: { title: 'Detail booked', text: 'Saturday, 9:00 AM' } },
      scenes: {
        ...copy.scenes,
        search: { ...copy.scenes.search, title: `Somebody${context.city ? ` in ${context.city}` : ''} has a dirty truck.` },
        site: { ...copy.scenes.site, title: 'They wash it, pick what they need, and it’s yours.' },
        missed: { ...copy.scenes.missed, title: 'Your hands are wet. The phone rings.' },
        inbox: { title: 'What they drive and what it needs, written down.', next: 'And after the detail?' },
        review: { ...copy.scenes.review, title: 'They love it. It asks for the review.' },
      },
      recap: copy.recap.map((item) => (item.key === 'site' ? { ...item, text: 'Takes detail requests day and night' } : item)),
    }
  }
  const story = trade && CLEANING_STORIES[trade]
  if (story) {
    return {
      ...copy, ...own,
      customer: 'Sarah M.',
      teasers: [`What happens when you’re ${story.busy} and the phone rings?`, `${story.night} at 9 PM. Then what?`, 'What if they just want a price?'],
      siteCta: 'Get a price',
      wash: { label: tidy, detail, room: story.room, hint: story.hint, tool: story.tool },
      bookedReply: story.booked || 'Thursday morning works.',
      inbox: { request: `New ${story.noun} request`, ready: { title: `${story.noun[0].toUpperCase()}${story.noun.slice(1)} job booked`, text: story.slot || 'Thursday, 9:00 AM' } },
      doneLabel: 'Job done',
      scenes: {
        ...copy.scenes,
        search: { ...copy.scenes.search, title: `${story.who}${context.city ? ` in ${context.city}` : ''} ${story.needs}` },
        site: { ...copy.scenes.site, title: story.site },
        missed: { ...copy.scenes.missed, title: story.missed },
        inbox: { title: story.inbox, next: 'And after the job?' },
        review: { ...copy.scenes.review, title: story.review },
      },
      recap: copy.recap.map((item) => (item.key === 'site' ? { ...item, text: `Takes ${story.noun} requests day and night` } : item)),
    }
  }
  if (trade === 'cleaning' || trade === 'office-cleaning') {
    const office = trade === 'office-cleaning'
    return {
      ...copy, ...own,
      customer: 'Sarah M.',
      teasers: office ? ['What happens when you miss a call?', 'An office asks for a price at 9 PM. Then what?', 'What if they just want a price?']
        : ['What happens when you’re mid-clean and the phone rings?', 'Someone wants a price at 9 PM. Then what?', 'What if they just want a price?'],
      siteCta: 'Get a price',
      wash: { label: tidy, detail, room: office ? 'office' : 'kitchen' },
      bookedReply: 'Thursday morning works.',
      inbox: { request: 'New cleaning request', ready: { title: 'First cleaning booked', text: 'Thursday, 9:00 AM' } },
      doneLabel: 'Cleaning done',
      scenes: {
        ...copy.scenes,
        search: { ...copy.scenes.search, title: `${office ? 'An office manager' : 'Somebody'}${context.city ? ` in ${context.city}` : ''} needs a cleaner.` },
        site: { ...copy.scenes.site, title: office ? 'They wipe the office, say how big theirs is, and it’s yours.' : 'They wipe the kitchen, pick their rooms, and it’s yours.' },
        missed: { ...copy.scenes.missed, title: 'You’re scrubbing a shower. The phone rings.' },
        inbox: { title: 'The rooms and how often, already written down.', next: 'And after the cleaning?' },
        review: { ...copy.scenes.review, title: office ? 'The office looks great. It asks for the review.' : 'They come home to clean. It asks for the review.' },
      },
      recap: copy.recap.map((item) => (item.key === 'site' ? { ...item, text: 'Takes cleaning requests day and night' } : item)),
    }
  }
  if (trade === 'collision' || trade === 'dent') {
    const body = context.paintStudio
    return {
      ...copy, ...own,
      searchQuery: body ? `auto body shop in ${context.city}` : copy.searchQuery,
      teasers: ['What happens when you miss a call?', 'Someone gets hit at 9 PM. Then what?', 'What if they just want an estimate?'],
      siteCta: 'Show us the damage',
      damage: { label: tidy, detail, rearCar: body && /rear bumper/i.test(tidy) },
      inbox: body ? { request: 'Bodywork inquiry', ready: { title: 'Inspection scheduled', text: 'Thursday, 9:00 AM' } }
        : { request: 'New damage estimate', ready: { title: 'Drop-off set', text: 'Thursday, 9:00 AM' } },
      scenes: {
        ...copy.scenes,
        search: { ...copy.scenes.search, title: `A driver${context.city ? ` in ${context.city}` : ''} just got hit.` },
        site: { ...copy.scenes.site, title: 'They mark the damage, even when you’re closed.' },
        missed: { ...copy.scenes.missed, title: 'You’re in the booth. The phone rings.' },
        inbox: { title: 'The damage and the photos, already written down.', next: 'And after the repair?' },
        review: { ...copy.scenes.review, title: 'Good as new. It asks for the review.' },
        ...(body && {
          site: { ...copy.scenes.site, title: 'They mark the damaged panel on your site.' },
          missed: { ...copy.scenes.missed, title: 'The shop is busy. You miss their call.' },
          inbox: { title: 'You get the details and photos, then book an inspection.', next: 'And after the repair?' },
          review: { ...copy.scenes.review, title: 'You finish the repair. They get a Google review request.' },
        }),
      },
      recap: copy.recap.map((item) => (item.key === 'site' ? { ...item, text: 'Takes estimates day and night' } : item.key === 'inbox' ? { ...item, text: 'Keeps every estimate in one app' } : item)),
    }
  }
  if (trade === 'salvage') return { ...copy, ...salvageCopy(copy, context), ...(demo ? { missedText: own.missedText } : {}) }
  return { ...copy, ...own }
}

/** Mechanics with the symptom explorer: the driver shows the problem, and the shop gets it written down. */
function symptomCopy(copy: SmartWebsiteCopy, context: OfferContext): Partial<SmartWebsiteCopy> {
  const { scenes } = copy
  return {
    teasers: ['What happens when you miss a call?', 'A warning light comes on at 9 PM. Then what?', 'What if they can’t explain the problem?'],
    searchQuery: `mechanic in ${context.city || 'my town'}`,
    request: 'Check engine light, running rough. 2017 Chevy Silverado.',
    missedText: `Hey! Thanks for calling ${context.businessName}. Sorry we missed you. What vehicle are you having trouble with?`,
    missedReply: 'I have a 2017 Chevy Silverado. The check engine light came on and it’s running rough.',
    siteCta: 'Show us the problem',
    light: { id: 'check-engine', label: 'Check engine light', detail: 'Steady, and it’s running rough' },
    inbox: { request: 'New repair request', ready: { title: 'Appointment set', text: '2017 Silverado · Thursday, 9:00 AM' } },
    doneLabel: 'Truck picked up',
    scenes: {
      ...scenes,
      search: { ...scenes.search, title: `A driver${context.city ? ` in ${context.city}` : ''} needs a mechanic.` },
      site: { ...scenes.site, title: 'They show you the problem, even when you’re closed.' },
      missed: { ...scenes.missed, title: 'You’re under a truck. The phone rings.' },
      inbox: { title: 'The vehicle and the symptoms, already written down.', next: 'And after the repair?' },
      review: { ...scenes.review, title: 'Repair done. It asks for the review.' },
    },
    recap: copy.recap.map((item) => (item.key === 'site' ? { ...item, text: 'Takes repair requests day and night' } : item.key === 'inbox' ? { ...item, text: 'Keeps every repair request in one app' } : item)),
  }
}

/** Salvage yards sell parts, not appointments, so the demo follows a parts request. */
function salvageCopy(copy: SmartWebsiteCopy, context: OfferContext): Partial<SmartWebsiteCopy> {
  const { scenes } = copy
  return {
    teasers: ['What happens when you miss a call?', 'Someone needs a part at 9 PM. Then what?', 'What if they don’t know the part’s name?'],
    missedText: `Hey! Thanks for calling ${context.businessName}. Sorry we missed you. What vehicle and part are you looking for?`,
    bookedReply: 'It’s heated, with a turn signal.',
    siteCta: 'Find your part',
    pick: { view: 'driver', part: 'mirror-l', label: 'Driver-side mirror', vehicle: '2016 Ford F-150' },
    inbox: { request: 'New parts request', ready: { title: 'Ready for your answer', text: '2016 F-150 · Driver-side mirror · 1 photo' } },
    doneLabel: 'Part picked up',
    scenes: {
      ...scenes,
      site: { ...scenes.site, title: 'They tap the part, even when you’re closed.' },
      inbox: { title: 'The vehicle and the part, already written down.', next: 'And after the sale?' },
      review: { ...scenes.review, title: 'Part sold. It asks for the review.' },
    },
    recap: copy.recap.map((item) => (item.key === 'site' ? { ...item, text: 'Takes parts requests day and night' } : item.key === 'inbox' ? { ...item, text: 'Keeps every parts request in one app' } : item)),
  }
}

function baseCopy(context: OfferContext): SmartWebsiteCopy {
  const name = context.businessName
  const request = exampleRequest(context)

  return {
    teasers: [
      'What happens when you miss a call?',
      'What happens when you’re closed?',
      'What happens after the job is done?',
    ],
    searchQuery: `${context.searchPhrase || 'local service'} near me`,
    customer: 'Mike R.',
    request,
    missedText: `Hi, this is ${name}. Sorry we missed your call. What can we help you with?`,
    missedReply: request,
    bookedReply: 'Thursday morning works for me.',
    reviewText: `Thanks for choosing ${name}! Could you leave us a quick Google review?`,
    scenes: {
      search: { title: `A customer${context.city ? ` in ${context.city}` : ''} starts searching.`, next: 'What do they see?' },
      site: { title: 'They ask for the job, even when you’re closed.', next: 'What if they call instead?' },
      missed: { title: 'You’re busy. The phone rings.', afterTitle: 'Your website texts them back.', next: 'Where does it all go?' },
      inbox: { title: 'Every customer lands on your phone.', next: 'And after the job?' },
      review: { title: 'Job done. It asks for the review.', next: 'So what do I get?' },
    },
    recapTitle: 'That’s what makes it smart.',
    recap: [
      { key: 'search', text: 'Helps local customers find you' },
      { key: 'site', text: 'Takes requests day and night' },
      { key: 'missed', text: 'Texts back when you miss a call' },
      { key: 'inbox', text: 'Keeps every customer in one app' },
      { key: 'review', text: 'Asks for Google reviews for you' },
    ],
  }
}

/** A message a real customer of this kind of business could send. Falls back to the first listed service. */
export function exampleRequest(context: OfferContext): string {
  const kind = `${context.templateId || ''} ${context.niche} ${context.searchPhrase || ''}`.toLowerCase()
  const services = context.services.join(' ').toLowerCase()

  if (/salvage/.test(kind)) return 'I need a driver-side mirror for a 2016 Ford F-150.'
  if (/collision|auto-body/.test(kind)) return 'Someone hit my rear bumper. Can you take a look this week?'
  if (/muffler|exhaust/.test(kind)) return 'My exhaust got really loud. Can you check it this week?'
  if (/glass|windshield/.test(kind)) return 'My windshield has a crack. Can you fix it this week?'
  if (/transmission/.test(kind)) return 'My truck is slipping between gears. Can you check it?'
  if (/tire/.test(kind)) return 'I need 4 tires for my truck. Can you get me in this week?'
  if (/detailing/.test(kind)) return 'Can you do a full detail on my SUV this weekend?'
  if (/window-cleaning/.test(kind)) return 'Can you clean the windows on a two-story house?'
  if (/pressure-washing/.test(kind)) return 'Can you pressure wash my driveway this week?'
  if (/roofing/.test(kind)) return 'We found a leak after the rain. Can someone take a look?'
  if (/hvac/.test(kind)) return 'My AC stopped cooling. Can someone come out this week?'
  if (/plumbing/.test(kind)) return 'My kitchen sink is leaking. Can someone come out?'
  if (/landscaping/.test(kind)) return 'Can you give me a price for weekly mowing?'
  if (kind.includes('auto-repair') && /brake/.test(services)) return 'My brakes are grinding. Can you check them this week?'
  if (/\bcleaning-v|^\s*cleaning/.test(kind) && /house|home|residential|maid|deep clean/.test(services)) {
    return '3 bedrooms, 2 baths. Can you come every other week?'
  }
  const service = context.services[0]
  return service ? `Hi, can I get a quote for ${service}?` : 'Hi, can I get a quote this week?'
}
