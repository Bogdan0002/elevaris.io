/**
 * Creates (or refreshes) the first previews on the specialty templates:
 * M&M Glassworks (auto-glass-v1), Colars Body Shop (auto-body-v1),
 * P.P.F. Motorsports (performance-v1), Alpha Engines (diesel-engine-v1) and
 * Dead Clutch Powertrain (transmission-v1), Pokeys Tire And Auto Care (tire-auto-v1) and
 * Jefferson Tire Center (tire-trailer-v1), Roadside Rescue Crew (roadside-v1) and
 * C & T Motorsports (restoration-v1), Charlie's Muffler (muffler-v1) and
 * Piper Custom Wheels & Suspension (custom-wheels-v1) and
 * T & D Autosports and Audio (autosports-v1) and
 * Fussell Large Ag (ag-equipment-v1) and
 * North Shore Wholesale (auto-dealer-v1) and
 * Vince Ed Automotive Repair Service (machine-shop-v1).
 * Re-running keeps each slug and attributionId so shared links and funnel stats survive.
 *
 *   npx -y tsx scripts/create-specialty-previews.ts [templateId ...]
 */

import { randomUUID } from 'crypto'
import { config as loadEnv } from 'dotenv'
import { applyPreviewDefaults } from '@/lib/previews/helpers'
import { createPreview, getPreviewBySlug, updatePreview } from '@/lib/previews/repo'
import { recordPreviewEvent } from '@/lib/previews/events'
import { specialtyProfileFor } from '@/lib/previews/specialty'
import { slugify } from '@/lib/utils/slugify'
import type { PreviewConfig } from '@/lib/previews/types'

loadEnv({ path: '.env.local' })

type Draft = Omit<Partial<PreviewConfig>, 'business'> & {
  templateId: string
  business: PreviewConfig['business']
  placeId: string
}

const DRAFTS: Draft[] = [
  {
    templateId: 'auto-glass-v1',
    business: { name: 'M&M Glassworks LLC', city: 'Church Point', state: 'LA', phone: '+1 (337) 255-1777', address: '577 Par Rd 6-120, Church Point, LA 70525' },
    placeId: 'ChIJfQRq_Re5JIYRtlx1_akC9kw',
    googleBusinessProfile: { placeId: 'ChIJfQRq_Re5JIYRtlx1_akC9kw', primaryCategory: 'Auto glass shop', additionalCategories: ['Windshield repair service'] },
    offer: { shortText: 'Send a photo of the damage for a fast estimate' },
    services: [
      { name: 'Windshield Repair', description: 'Windshield damage repaired when it can be, so you keep your original glass.' },
      { name: 'Windshield Chip Repair', description: 'Rock chips filled and sealed before they spread into a crack.' },
      { name: 'Cracked Windshield Assessments', description: 'Cracks checked for length and location so you know whether repair or replacement makes sense.' },
      { name: 'Windshield Replacement', description: 'Windshield replacement inquiries for cars, trucks and SUVs.' },
      { name: 'Auto Glass Replacement', description: 'Automotive glass replacement inquiries for your exact vehicle.' },
      { name: 'Side & Rear Window Glass', description: 'Side windows and rear windshields replaced when they break.' },
      { name: 'Glass Damage Assessments', description: 'Not sure how bad it is? Send a photo and we tell you what your glass needs.' },
    ],
    areasServed: ['Church Point', 'Rayne', 'Crowley', 'Opelousas', 'Eunice', 'Sunset', 'Carencro', 'Lafayette', 'Acadiana'],
    about: {
      story: [
        'M&M Glassworks LLC is an automotive glass and windshield repair business in Church Point. We repair rock chips and cracks, and help drivers with windshield, side window and rear glass replacement.',
        'Got a chip, a crack that keeps spreading or a broken window? Call or send a photo with your estimate request. We serve drivers across Rayne, Crowley, Opelousas, Eunice, Sunset, Carencro, Lafayette and Acadiana.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'auto-body-v1',
    business: { name: 'Colars Body Shop', city: 'Baldwin', state: 'LA', phone: '+1 (337) 940-0357', address: '110 W Railroad St, Baldwin, LA 70514' },
    placeId: 'ChIJuVoRR_qUI4YRFBRN_4V_-f0',
    googleBusinessProfile: { placeId: 'ChIJuVoRR_qUI4YRFBRN_4V_-f0', primaryCategory: 'Auto body shop', additionalCategories: ['Auto painting'] },
    offer: { shortText: 'Send photos of the damage for a fast estimate' },
    services: [
      { name: 'Automotive Body Repairs', description: 'Body damage repaired so panels fit and look right again.' },
      { name: 'Automotive Painting', description: 'Panel respray to full paint jobs, color matched to your vehicle.' },
      { name: 'Collision Repair', description: 'Collision damage inquiries, from minor accidents to bigger repairs.' },
      { name: 'Dent & Ding Repair', description: 'Door dings, dents and creases pulled and smoothed.' },
      { name: 'Scratch & Paint Damage Repair', description: 'Scratches and paint damage repaired and blended into the original finish.' },
      { name: 'Bumper Repair', description: 'Cracked, scuffed or pushed-in bumpers repaired and refinished.' },
      { name: 'Exterior Panel Repairs', description: 'Fenders, doors, hoods and quarter panels repaired.' },
      { name: 'Paint Refinishing', description: 'Tired or damaged paint refinished for a clean, even look.' },
      { name: 'Cosmetic Vehicle Restoration', description: 'Cosmetic restoration that brings paint and panels back to life.' },
      { name: 'Bodywork Estimates', description: 'Bodywork of every size, with an estimate before work starts.' },
    ],
    areasServed: ['Baldwin', 'Franklin', 'Charenton', 'Jeanerette', 'New Iberia', 'Patterson', 'St. Mary Parish'],
    hours: 'Monday–Thursday 9 AM–4:30 PM, Friday 9 AM–3 PM, Saturday 9 AM–12 PM, Sunday Closed',
    about: {
      story: [
        'Colars Body Shop is an auto body and paint shop on W Railroad St in Baldwin. We repair collision damage, dents, scratches and bumpers, and refinish paint so your vehicle looks right again.',
        'Send photos of the damage with your estimate request, or stop by the shop. We serve drivers across Franklin, Charenton, Jeanerette, New Iberia, Patterson and St. Mary Parish.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'performance-v1',
    business: { name: 'P.P.F. Motorsports', city: 'New Orleans', state: 'LA', phone: '+1 (504) 421-4974', address: '2600 S Derbigny St, New Orleans, LA 70125' },
    placeId: 'ChIJNQTrprilIIYRsYSLr2g7H-w',
    googleBusinessProfile: { placeId: 'ChIJNQTrprilIIYRsYSLr2g7H-w', primaryCategory: 'Auto repair shop', additionalCategories: ['Performance parts supplier', 'Car customization'] },
    offer: { shortText: 'Tell us about your car for a free quote' },
    services: [
      { name: 'General Repair & Maintenance', description: 'Everyday repair and scheduled maintenance for your daily driver.' },
      { name: 'Engine Diagnostics & Repair', description: 'Check engine lights, misfires and engine problems traced to the real cause.' },
      { name: 'Brake Repair', description: 'Pads, rotors and calipers inspected and replaced when needed.' },
      { name: 'Transmission & Clutch', description: 'Slipping, hard shifts and worn clutches diagnosed and repaired.' },
      { name: 'A/C Repair', description: 'A/C tested, leaks found and the system repaired.' },
      { name: 'Bodywork & Paint', description: 'Bodywork and paint, from repairs to custom finishes.' },
      { name: 'Performance Tuning', description: 'Tuning and performance upgrades built around how you drive.' },
      { name: 'Aftermarket Exhaust', description: 'Aftermarket exhaust systems for more sound, flow and style.' },
      { name: 'Suspension Upgrades', description: 'Suspension upgrades set up for the look and ride you want.' },
      { name: 'Custom Modifications & Detailing', description: 'Custom modifications and detailing for a car that is truly yours.' },
    ],
    areasServed: ['New Orleans', 'Metairie', 'Kenner', 'Gretna', 'Harvey', 'Marrero', 'Chalmette'],
    about: {
      story: [
        'P.P.F. Motorsports is an auto repair, maintenance and customization shop on S Derbigny St in New Orleans. We keep daily drivers running with engine, brake, transmission and A/C repair.',
        'We also build cars: performance tuning, aftermarket exhaust, suspension upgrades, bodywork, paint and custom modifications. Tell us what you need. We serve drivers across Metairie, Kenner, Gretna, Harvey, Marrero and Chalmette.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'diesel-engine-v1',
    business: { name: 'Alpha Engines, LLC', city: 'McGehee', state: 'AR', phone: '+1 (870) 866-0750', address: '6207 US-65, McGehee, AR 71654' },
    placeId: 'ChIJJbQyM6dlLIYRmPzdYp9t0wo',
    googleBusinessProfile: { placeId: 'ChIJJbQyM6dlLIYRmPzdYp9t0wo', primaryCategory: 'Diesel engine repair service', additionalCategories: ['Engine rebuilding service'] },
    offer: { shortText: 'Send your engine model and serial for a fast answer', badge: 'Full-service FPT Powertrain dealer' },
    services: [
      { name: 'Diesel Engine Repair', description: 'Diesel engine repair, from troubleshooting to major work.' },
      { name: 'Engine Diagnostics', description: 'Power loss, smoke, hard starts and fault codes traced to the cause.' },
      { name: 'FPT Industrial Engines', description: 'FPT industrial engines sold, serviced and supported as a full-service FPT Powertrain dealer.' },
      { name: 'Engine Maintenance & Service', description: 'Scheduled maintenance that keeps engines running through the busy season.' },
      { name: 'Engine Parts & Components', description: 'Diesel engine parts and components, matched by engine model and serial number.' },
      { name: 'Engine Replacement & Rebuilds', description: 'Replacement engines and rebuilds when repair no longer makes sense.' },
      { name: 'Industrial Powertrain Solutions', description: 'Industrial powertrain solutions matched to your equipment.' },
      { name: 'Agricultural Engines', description: 'Engine inquiries for tractors, combines and farm equipment.' },
      { name: 'Heavy Equipment Engines', description: 'Engine repair inquiries for construction and heavy equipment.' },
      { name: 'Industrial Power Units', description: 'Industrial power unit inquiries for irrigation, pumps and commercial diesel equipment.' },
    ],
    areasServed: ['McGehee', 'Dumas', 'Monticello', 'Lake Village', 'Dermott', 'Pine Bluff', 'Arkansas Delta'],
    hours: 'Monday–Friday 7 AM–5 PM, Saturday 7 AM–12 PM, Sunday Closed',
    about: {
      story: [
        'Alpha Engines, LLC is a diesel engine repair and industrial powertrain business on US-65 in McGehee, and a full-service FPT Powertrain dealer through M&L Engine.',
        'We repair, maintain and supply diesel engines for agricultural, heavy and commercial equipment, with parts, replacement engines and technical support. Send the engine model and serial number with your request. We serve Dumas, Monticello, Lake Village, Dermott, Pine Bluff and the Arkansas Delta.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'transmission-v1',
    business: { name: 'Dead Clutch Powertrain, LLC', city: 'Rayville', state: 'LA', phone: '+1 (318) 334-9817', address: '467 Overland Stage, Rayville, LA 71269' },
    placeId: 'ChIJabDOPM1XLoYRLjk-sZ6Rd8o',
    googleBusinessProfile: { placeId: 'ChIJabDOPM1XLoYRLjk-sZ6Rd8o', primaryCategory: 'Transmission shop', additionalCategories: ['Truck repair shop'] },
    offer: { shortText: 'Tell us the symptoms for a straight repair estimate' },
    services: [
      { name: 'Transmission Repair', description: 'Transmission repair for slipping, hard shifting, leaks and noises.' },
      { name: 'Transmission Diagnostics', description: 'Road test, scan and inspection so you know what is wrong before you pay for a repair.' },
      { name: 'Transmission Rebuilding Inquiries', description: 'Rebuild options explained when repair is not enough.' },
      { name: 'Automatic & Manual Transmission Repair Inquiries', description: 'Automatics that slip or shift hard, and manual gearboxes that grind or pop out of gear.' },
      { name: 'Clutch Repair & Replacement', description: 'Clutches that slip, drag, chatter or feel soft, repaired or replaced.' },
      { name: 'Powertrain Diagnostics', description: 'Loss of power, vibrations and drivetrain noises traced to the source.' },
      { name: 'Drivetrain Repairs', description: 'Driveshafts, U-joints and drivetrain vibration and noise.' },
      { name: 'Transfer Case & Differential Repair Inquiries', description: '4WD that will not engage or pops out, and differentials that whine, howl or leak.' },
      { name: 'Pickup Truck Powertrain Repairs', description: 'Transmission and drivetrain work for pickups that carry and tow.' },
      { name: 'Mobile Truck Repair Inquiries', description: 'Truck broke down? Ask whether we can come to you.' },
    ],
    areasServed: ['Rayville', 'Monroe', 'West Monroe', 'Delhi', 'Mangham', 'Winnsboro', 'Bastrop', 'Sterlington', 'Northeast Louisiana'],
    hours: 'Monday–Saturday 8 AM–6 PM, Sunday Closed',
    features: { mobileService: true, insuranceHelp: false },
    about: {
      story: [
        'Dead Clutch Powertrain, LLC is a transmission and powertrain repair shop on Overland Stage in Rayville. We focus on what sits between the engine and the wheels: transmissions, clutches, transfer cases, differentials and drivetrains.',
        'Slipping, hard shifts, strange noises, vibrations, leaks or a truck that will not move? Tell us what it is doing and we will tell you the next step. We work on cars, pickups and work trucks from Monroe, West Monroe, Delhi, Mangham, Winnsboro, Bastrop, Sterlington and across northeast Louisiana.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'tire-auto-v1',
    business: { name: 'Pokeys Tire And Auto Care', city: 'Hammond', state: 'LA', phone: '+1 (985) 364-7160', address: '1607 N Morrison Blvd, Suite B, Hammond, LA 70401' },
    placeId: 'ChIJHY6tHXsjJ4YRUAhPvoCajIs',
    googleBusinessProfile: { placeId: 'ChIJHY6tHXsjJ4YRUAhPvoCajIs', primaryCategory: 'Tire shop', additionalCategories: ['Auto repair shop'] },
    offer: { shortText: 'Tell us your vehicle for a fast tire or repair quote', badge: 'Open 24 hours, 7 days' },
    services: [
      { name: 'New Tire Sales', description: 'New tires for cars, trucks and SUVs from major brands.' },
      { name: 'Used Tires', description: 'Quality used tires in popular sizes for drivers on a budget.' },
      { name: 'Tire Installation', description: 'Tires mounted, balanced and installed with the right equipment.' },
      { name: 'Flat Tire Repair', description: 'Nails, screws and slow leaks patched when the tire can be saved.' },
      { name: 'Tire Rotation & Wheel Balancing', description: 'Rotation and balancing that stop the shake and spread the wear.' },
      { name: 'Wheel Alignment', description: 'Pulling or uneven wear corrected so your tires last longer.' },
      { name: 'Brake Services', description: 'Brake inspections, repairs and replacements.' },
      { name: 'Oil Changes & Routine Maintenance', description: 'Oil changes and routine maintenance that keep your vehicle running right.' },
      { name: 'Suspension & Steering', description: 'Suspension and steering service that restores ride comfort and control.' },
      { name: 'General Auto Repair Inquiries', description: 'Something not right with your vehicle? Describe it and we will take a look.' },
    ],
    areasServed: ['Hammond', 'Ponchatoula', 'Tickfaw', 'Natalbany', 'Albany', 'Robert', 'Tangipahoa Parish'],
    hours: 'Monday–Sunday Open 24 hours',
    shop: {
      url: 'https://pokeys-tire-auto-care-9471.tiretutor.co/tt-search/shop-for-tires',
      brands: ['Michelin', 'Goodyear', 'Bridgestone', 'Continental', 'BFGoodrich', 'Uniroyal', 'General Tire'],
    },
    about: {
      story: [
        'Pokeys Tire And Auto Care is a tire and auto care shop on N Morrison Blvd in Hammond. We sell new and used tires and handle installation, flat repairs, rotations, balancing and alignments, plus brakes, oil changes, suspension and steering work and general repairs.',
        'Shop tires online by year, make and model, or tell us what your vehicle needs. We serve drivers from Ponchatoula, Tickfaw, Natalbany, Albany, Robert and across Tangipahoa Parish.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'tire-trailer-v1',
    business: { name: 'Jefferson Tire Center', city: 'Jefferson', state: 'TX', phone: '+1 (903) 926-7088', address: '206 St John St, Jefferson, TX 75657' },
    placeId: 'ChIJEU72xOOJNoYRoCy3MpZnL_Y',
    googleBusinessProfile: { placeId: 'ChIJEU72xOOJNoYRoCy3MpZnL_Y', primaryCategory: 'Tire shop', rating: 4.9, reviewCount: 33 },
    offer: { shortText: 'Tell us your size or vehicle for a fast tire quote' },
    services: [
      { name: 'Tire Sales', description: 'New tires for cars, trucks and SUVs at prices that make sense.' },
      { name: 'Tire Installation & Replacement', description: 'Tires mounted, balanced and installed so you are back on the road quickly.' },
      { name: 'Tire Repair Inquiries', description: 'Flats and slow leaks checked, and repaired when the tire can be saved.' },
      { name: 'Used Tire Availability', description: 'Used tires in popular sizes when you need a safe set on a budget.' },
      { name: 'Spare Tire Replacement', description: 'A spare you can count on, for your vehicle or your trailer.' },
      { name: 'Trailer Tires', description: 'ST trailer tires for utility, boat, camper and equipment trailers.' },
      { name: 'Horse Trailer Tires', description: 'Tires for horse trailers, matched to the size and load range your trailer needs.' },
      { name: 'Tire Pricing & Availability', description: 'Ask what is in stock in your size and what it costs, before you drive over.' },
    ],
    areasServed: ['Jefferson', 'Marshall', 'Harleton', 'Avinger', 'Linden', 'Hughes Springs', 'Marion County', 'East Texas'],
    hours: 'Monday–Friday 7 AM–6 PM, Saturday 7 AM–4 PM, Sunday Closed',
    content: {
      whyUsReasons: [
        { icon: 'Timer', title: 'Quick turnaround', description: 'In and out fast, so you are back on the road without losing the day.' },
        { icon: 'Tag', title: 'Transparent pricing', description: 'Straightforward prices you hear up front.' },
        { icon: 'ThumbsUp', title: 'Honest recommendations', description: 'Told what your tires actually need, and nothing more.' },
        { icon: 'Sparkles', title: 'Professional staff, clean shop', description: 'A friendly crew and a clean, organized shop.' },
      ],
    },
    about: {
      story: [
        'Jefferson Tire Center is a tire shop on St John St in Jefferson, Texas. We sell new and used tires and handle installation, replacement, repairs and spare tires for cars, pickups and SUVs.',
        'We also carry tires for trailers and horse trailers. Call or send a request with your size, or your year, make and model, and whether you want new or used. Drivers come to us from Marshall, Harleton, Avinger, Linden, Hughes Springs and across Marion County and East Texas.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'roadside-v1',
    business: { name: 'Roadside Rescue Crew LLC', city: 'Bridge City', state: 'LA', phone: '+1 (504) 912-5135', address: '804 Hooter Rd, Bridge City, LA 70094' },
    placeId: 'ChIJ5WY-0em7IIYRJsVv2SIYAgU',
    googleBusinessProfile: { placeId: 'ChIJ5WY-0em7IIYRJsVv2SIYAgU', primaryCategory: 'Diesel engine repair service', additionalCategories: ['Truck repair shop'], rating: 5, reviewCount: 6 },
    offer: { shortText: 'Call or send your location for roadside help', badge: 'RIG roadside dispatch network' },
    services: [
      { name: '24/7 Emergency Roadside Assistance', description: 'Broke down? Call any time, day or night, and the crew comes to you.' },
      { name: 'Mobile Diesel Mechanic Services', description: 'A diesel mechanic who comes to the truck instead of the other way around.' },
      { name: 'Semi-Truck Breakdown Assistance', description: 'Help for semi-trucks that break down on the highway or at the yard.' },
      { name: 'Heavy-Duty Truck Repair', description: 'Heavy-duty truck repair for Freightliner, Kenworth, Peterbilt and more.' },
      { name: 'On-Site Mechanical Repairs', description: 'Repairs done where the vehicle sits whenever the job allows.' },
      { name: 'Diesel Engine Troubleshooting', description: 'Diesel engine problems traced to the cause before parts get replaced.' },
      { name: 'Commercial Vehicle Repair', description: 'Repairs for box trucks, work trucks and other commercial vehicles.' },
      { name: 'Fleet Roadside Assistance', description: 'Roadside help and on-site repairs for fleets that need trucks back on the road.' },
      { name: 'RV & Motorhome Breakdown Assistance', description: 'Help for RVs and motorhomes stuck on the road.' },
      { name: 'Electrical, Air, Cooling & Fuel System Inquiries', description: 'Starting, electrical, air system, overheating and fuel problems. Call to confirm what we can fix on site.' },
    ],
    areasServed: ['Bridge City', 'Westwego', 'Marrero', 'Harvey', 'Gretna', 'Avondale', 'New Orleans', 'Metairie', 'Kenner', 'St. Rose', 'Greater New Orleans'],
    hours: 'Monday–Sunday Open 24 hours',
    content: {
      whyUsReasons: [
        { icon: 'PhoneCall', title: 'Responsive', description: 'Quick to answer and quick to act when you are stuck.' },
        { icon: 'HardHat', title: 'Determined', description: 'Sticks with serious mechanical problems until there is a way forward.' },
        { icon: 'ShieldCheck', title: 'Professional', description: 'Courteous, professional and straight with you.' },
        { icon: 'Handshake', title: 'There for stranded drivers', description: 'Willing to help when a breakdown leaves you stuck.' },
      ],
    },
    about: {
      story: [
        'Roadside Rescue Crew LLC is a 24/7 mobile diesel repair, heavy-duty truck repair and roadside assistance company based on Hooter Rd in Bridge City. We respond to breakdowns and repair semi-trucks, commercial trucks, diesel vehicles, RVs and motorhomes on site.',
        'We have worked on Freightliner, Kenworth and Peterbilt trucks and take part in the RIG commercial truck repair and roadside dispatch network. Call or send your location from Westwego, Marrero, Harvey, Gretna, Avondale, New Orleans, Metairie, Kenner, St. Rose or anywhere around Greater New Orleans.',
      ].join('\n\n'),
      certifications: ['Freightliner · Kenworth · Peterbilt experience', 'RIG truck repair & roadside dispatch network'],
    },
  },
  {
    templateId: 'restoration-v1',
    business: { name: 'C & T Motorsports LLC', city: 'Lockport', state: 'LA', phone: '+1 (985) 227-2885', address: '1002 Hyland Dr, Lockport, LA 70374' },
    placeId: 'ChIJzZR5G53kIIYRJmOY_hZ3ECI',
    googleBusinessProfile: { placeId: 'ChIJzZR5G53kIIYRJmOY_hZ3ECI', primaryCategory: 'Automotive Repair Shop', additionalCategories: ['Auto restoration service'], rating: 4.7, reviewCount: 12 },
    offer: { shortText: 'Tell us about the car for a restoration or build estimate', badge: 'NAPA AutoCare' },
    services: [
      { name: 'Classic Car Restoration & Modernization', description: 'Classic cars restored and modernized for the way you want to drive them.' },
      { name: 'Restomod Projects', description: 'Classic looks with a modern drivetrain and manners.' },
      { name: 'LS Engine Swaps', description: 'LS swaps fitted so the bay, cooling and driveline belong in the car.' },
      { name: 'Modern Drivetrain Conversions', description: 'Modern drivetrains matched to a classic chassis.' },
      { name: 'Custom Builds & Fabrication', description: 'Custom builds, modification projects and the fabrication those builds need.' },
      { name: 'Performance Mechanical Upgrades', description: 'Performance-oriented mechanical upgrades, quoted before work starts.' },
      { name: 'General Automotive Repairs', description: 'Everyday mechanical repair for daily drivers and classics.' },
      { name: 'Mechanical Diagnostics', description: 'Problems traced to the cause before parts get replaced.' },
      { name: 'Cooling System Repair', description: 'Cooling system repair for cars that run hot.' },
      { name: 'Aftermarket Instrumentation Inquiries', description: 'Aftermarket gauges and instrumentation, planned around the dash and the car.' },
    ],
    areasServed: ['Lockport', 'Raceland', 'Mathews', 'Larose', 'Cut Off', 'Houma', 'Thibodaux', 'Southeast Louisiana'],
    hours: 'Monday–Friday 7 AM–4 PM, Saturday 7 AM–12 PM, Sunday Closed',
    content: {
      whyUsReasons: [
        { icon: 'Hammer', title: 'Craftsmanship', description: 'Owners call out the quality of the custom work.' },
        { icon: 'Sparkles', title: 'Attention to detail', description: 'Complex builds finished with care, not rushed past the details.' },
        { icon: 'BadgeCheck', title: 'Fit and finish', description: 'Customers mention factory-like fit and finish on custom builds.' },
        { icon: 'Zap', title: 'LS swap know-how', description: 'Known for putting modern powertrains into classic American cars.' },
      ],
    },
    about: {
      story: [
        'C & T Motorsports LLC is an automotive repair, custom fabrication and vehicle restoration shop on Hyland Dr in Lockport. We restore and modernize classic cars, plan restomod projects, and fit LS engines and modern drivetrains into classic American vehicles, including 1960s Chevrolets.',
        'We also handle general automotive repair, diagnostics and cooling work. Listed with NAPA AutoCare and as a Dakota Digital dealer. Call or send photos from Raceland, Mathews, Larose, Cut Off, Houma, Thibodaux or anywhere around Southeast Louisiana.',
      ].join('\n\n'),
      certifications: ['NAPA AutoCare', 'Dakota Digital dealer'],
    },
  },
  {
    templateId: 'custom-wheels-v1',
    business: { name: 'Piper Custom Wheels & Suspension, LLC', city: 'Walker', state: 'LA', phone: '+1 225-726-3617', address: '9929 Florida Blvd, Walker, LA 70785' },
    placeId: 'ChIJQ7W_RADBJoYRNctP7zpli5k',
    googleBusinessProfile: { placeId: 'ChIJQ7W_RADBJoYRNctP7zpli5k', primaryCategory: 'Automotive Repair Shop', additionalCategories: ['Car customization', 'Tire shop'], rating: 4, reviewCount: 4 },
    hours: 'Monday–Thursday 9 AM–5 PM, Friday 9 AM–5:30 PM, Saturday 9 AM–2 PM, Sunday Closed',
    offer: { shortText: 'Tell us the vehicle and the stance you want' },
    services: [
      { name: 'Custom Wheels & Rims', description: 'Aftermarket wheels and rims chosen for fitment, look and how you drive.' },
      { name: 'Tire Installation & Packages', description: 'Tire installation and wheel-and-tire packages matched to your vehicle.' },
      { name: 'Suspension Upgrades', description: 'Suspension upgrades planned for ride, clearance and the stance you want.' },
      { name: 'Lift & Leveling Kit Inquiries', description: 'Lift and leveling kit inquiries for trucks and SUVs.' },
      { name: 'Lowering Kit Inquiries', description: 'Lowering kit inquiries for a cleaner stance and fitment.' },
      { name: 'Aftermarket Accessories', description: 'Aftermarket accessories discussed around the build you have in mind.' },
      { name: 'Automotive Repair', description: 'Automotive repair inquiries alongside the custom work.' },
    ],
    areasServed: ['Walker', 'Denham Springs', 'Livingston', 'Watson', 'Baton Rouge', 'Livingston Parish'],
    about: {
      story: [
        'Piper Custom Wheels & Suspension, LLC is a locally owned automotive customization and repair business in Walker, Louisiana, owned by Dustin Piper since 2016. The shop focuses on custom wheels, suspension upgrades, tire installations and automotive repair for drivers across Livingston Parish and greater Baton Rouge.',
        'Got a truck that needs a new stance, a wheel-and-tire package, or a repair while you are there? Call or send a build request with the year, make, model and the modifications you want. Serving Walker, Denham Springs, Livingston, Watson and the Baton Rouge area.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'autosports-v1',
    business: { name: 'T & D Autosports and Audio LLC', city: 'Thibodaux', state: 'LA', phone: '+1 985-772-3548', address: '1315 Jefferson St, Thibodaux, LA 70301' },
    placeId: 'ChIJWZ7uqAkVIYYRGTmqPcBNnIg',
    googleBusinessProfile: { placeId: 'ChIJWZ7uqAkVIYYRGTmqPcBNnIg', primaryCategory: 'Automotive Repair Shop', additionalCategories: ['Car customization', 'Car audio shop'] },
    offer: { shortText: 'Tell us the vehicle and the modifications you want' },
    services: [
      { name: 'Aftermarket Body Kit Installation', description: 'Aftermarket body kit installation planned around the vehicle and the look you want.' },
      { name: 'Aerodynamic Component Installation', description: 'Aerodynamic component installation for a sharper, more finished exterior.' },
      { name: 'Automotive Bodywork', description: 'Automotive bodywork that gets panels, gaps and finish ready for the street.' },
      { name: 'Automotive Paintwork', description: 'Automotive paintwork from panel refinishing to a full color change.' },
      { name: 'Vehicle Customization', description: 'Vehicle customization that pulls the look, the lighting and the cabin together.' },
      { name: 'Custom Automotive Audio Systems', description: 'Custom automotive audio systems planned around the vehicle and the sound you want.' },
      { name: 'Speaker and Subwoofer Installations', description: 'Speaker and subwoofer installations matched to the cabin and how you listen.' },
      { name: 'Amplifier and Stereo Upgrades', description: 'Amplifier, stereo and multimedia upgrades fitted cleanly into the dash and doors.' },
      { name: 'Custom Lighting Installations', description: 'Custom lighting installations discussed around the vehicle and the look you want.' },
      { name: 'Aftermarket Automotive Accessories', description: 'Aftermarket accessories discussed around the build you have in mind.' },
    ],
    areasServed: ['Thibodaux', 'Houma', 'Raceland', 'Gray', 'Schriever', 'Lafourche Parish', 'Terrebonne Parish'],
    about: {
      story: [
        'T & D Autosports and Audio LLC is an automotive customization and repair business in Thibodaux, Louisiana, focused on aftermarket modifications, vehicle styling and automotive audio. The shop installs body kits and aerodynamic components, handles bodywork and paint, and helps drivers personalize cars, trucks and daily drivers across Lafourche and Terrebonne Parish.',
        'Want a new look, a louder cabin, or both? Call or send a project request with the year, make, model and the modifications you want. Serving Thibodaux, Houma, Raceland, Gray, Schriever and surrounding communities.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'ag-equipment-v1',
    business: { name: 'Fussell Large Ag LLC', city: 'Newellton', state: 'LA', phone: '+1 318-535-5390', email: 'fusselllargeag@icloud.com', address: '812 Verona St, Newellton, LA 71357' },
    placeId: 'ChIJV0oEyT41L4YR_1i-cQJK084',
    googleBusinessProfile: { placeId: 'ChIJV0oEyT41L4YR_1i-cQJK084', primaryCategory: 'Mechanic' },
    offer: { shortText: 'Send the manufacturer, model and mechanical issue' },
    services: [
      { name: 'Agricultural Equipment Repair', description: 'Repair inquiries for tractors, implements and the farm machines around them.' },
      { name: 'Tractor Diagnostics and Repair', description: 'Tractor diagnostics and repair inquiries, starting with the manufacturer, model and symptom.' },
      { name: 'Farm Machinery Maintenance', description: 'Farm machinery maintenance inquiries planned around planting, harvest and machine hours.' },
      { name: 'Heavy Equipment Mechanical Repairs', description: 'Heavy equipment mechanical repair inquiries for machines that have to stay working.' },
      { name: 'Diesel Engine Diagnostics', description: 'Diesel diagnostic inquiries for hard starts, lost power, smoke and overheating.' },
      { name: 'Hydraulic System Troubleshooting', description: 'Hydraulic troubleshooting inquiries for leaks, weak lift and implements that will not respond.' },
      { name: 'Preventive Equipment Maintenance', description: 'Preventive maintenance inquiries before planting, harvest or the next stretch of hours.' },
      { name: 'Farm Equipment Breakdown Assistance', description: 'Breakdown inquiries: tell the shop where the machine is and what it is doing.' },
    ],
    areasServed: ['Newellton', 'St Joseph', 'Waterproof', 'Tallulah', 'Tensas Parish', 'Northeast Louisiana'],
    about: {
      story: [
        'Fussell Large Ag LLC is a mechanic and agricultural business in Newellton, Louisiana. The company is also associated with a registered motor carrier operation for agricultural commodities.',
        'Farm operators, agricultural contractors and equipment owners can call or send a repair inquiry with the manufacturer, model and mechanical issue. Serving Newellton, St. Joseph, Waterproof, Tallulah, Tensas Parish and surrounding agricultural communities in northeastern Louisiana.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'auto-dealer-v1',
    business: { name: 'North Shore Wholesale', city: 'Covington', state: 'LA', phone: '+1 504-234-4458', address: 'Covington, LA 70433' },
    placeId: 'ChIJ1druE5RcJ4YR2U5TBBXnTk4',
    googleBusinessProfile: { placeId: 'ChIJ1druE5RcJ4YR2U5TBBXnTk4', primaryCategory: 'Used car dealer', additionalCategories: ['Truck dealer', 'Auto repair shop'] },
    offer: { shortText: 'Send the vehicle you want or the repair you need' },
    services: [
      { name: 'Used Vehicle Sales', description: 'Used vehicle sales inquiries for cars, SUVs and pickups.' },
      { name: 'Commercial Truck Sales', description: 'Commercial truck sales inquiries for owner-operators and transportation businesses.' },
      { name: 'Automotive Brokerage', description: 'Automotive brokerage inquiries for buyers and sellers who want help placing a vehicle.' },
      { name: 'General Automotive Repair', description: 'General automotive repair inquiries for cars, trucks and work vehicles.' },
      { name: 'Automotive Electrical Services', description: 'Automotive electrical service inquiries for warning lights, charging and wiring faults.' },
      { name: 'Vehicle Tune-ups', description: 'Vehicle tune-up inquiries for routine service and cars that need attention.' },
    ],
    areasServed: ['Covington', 'Mandeville', 'Madisonville', 'Abita Springs', 'Hammond', 'Slidell', 'Southeastern Louisiana'],
    about: {
      story: [
        'North Shore Wholesale is an automotive sales, brokerage and repair business in Covington, Louisiana. The business is associated with used vehicle sales, commercial truck sales and automotive brokerage, with automotive repair, electrical service and tune-up inquiries.',
        'Individual buyers, commercial truck operators, owner-operators and transportation businesses can call or send the vehicle they want to buy or the repair they need. Serving Covington, Mandeville, Madisonville, Abita Springs, Hammond, Slidell and surrounding southeastern Louisiana communities.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'machine-shop-v1',
    business: { name: 'Vince Ed Automotive Repair Service', city: 'Bastrop', state: 'LA', phone: '+1 318-499-0638', address: '1104 Edmonds Ave, Bastrop, LA 71220' },
    placeId: 'ChIJ3YAnY_phLoYRhqv_r9_SVlA',
    googleBusinessProfile: { placeId: 'ChIJ3YAnY_phLoYRhqv_r9_SVlA', primaryCategory: 'Machine shop', additionalCategories: ['Automotive repair shop', 'Transmission shop'], rating: 5, reviewCount: 4 },
    offer: { shortText: 'Send the year, make, model and the repair you need' },
    services: [
      { name: 'General Automotive Repair', description: 'General automotive repair inquiries for mechanical problems, starting with the vehicle and the symptom.' },
      { name: 'Engine Diagnostics and Repair', description: 'Engine diagnostic and repair inquiries for hard starts, lost power, noise, smoke and overheating.' },
      { name: 'Engine Rebuilding', description: 'Engine rebuilding inquiries. Send the year, make, model and what the engine is doing.' },
      { name: 'Automotive Machine Shop Services', description: 'Automotive machine shop inquiries for engine parts and mechanical work that needs more than a quick look.' },
      { name: 'Transmission Diagnostics and Repair', description: 'Transmission diagnostic and repair inquiries for slipping, hard shifts and vehicles that will not move.' },
      { name: 'Brake Repair and Replacement', description: 'Brake repair and replacement inquiries for grinding, pulling or a soft pedal.' },
      { name: 'Automotive Air Conditioning Repair', description: 'Automotive air conditioning repair inquiries when the cabin will not cool.' },
      { name: 'Oil Changes and Preventive Maintenance', description: 'Oil changes and preventive maintenance inquiries to keep the vehicle in regular service.' },
      { name: 'Mechanical Troubleshooting', description: 'Mechanical troubleshooting inquiries for problems that keep coming back.' },
    ],
    areasServed: ['Bastrop', 'Monroe', 'Sterlington', 'Collinston', 'Mer Rouge', 'Oak Ridge', 'Morehouse Parish'],
    about: {
      story: [
        'Vince Ed Automotive Repair Service is an independent automotive repair and machine shop in Bastrop, Louisiana. The shop handles mechanical repairs, engine work, transmission service, brakes and automotive air conditioning.',
        'Vehicle owners with engine problems, transmission trouble, mechanical breakdowns or a repair that keeps coming back can call or send the year, make, model and the symptom. Serving Bastrop, Monroe, Sterlington, Collinston, Mer Rouge, Oak Ridge and surrounding Morehouse Parish communities.',
      ].join('\n\n'),
    },
  },
  {
    templateId: 'muffler-v1',
    business: { name: "Charlie's Muffler", city: 'Shreveport', state: 'LA', phone: '+1 318-505-8927', address: '6110 Greenwood Rd, Shreveport, LA 71119' },
    placeId: 'ChIJaZAUIrbRNoYRW5am4Jk388A',
    googleBusinessProfile: { placeId: 'ChIJaZAUIrbRNoYRW5am4Jk388A', primaryCategory: 'Muffler shop', additionalCategories: ['Auto repair shop'] },
    hours: 'Preparing to reopen. Call for updates.',
    offer: { shortText: 'Tell us about the exhaust for a future estimate', badge: 'Preparing to reopen' },
    services: [
      { name: 'Muffler Repair & Replacement', description: 'Muffler repair and replacement when the exhaust is loud, rusted or rattling.' },
      { name: 'Exhaust System Repair', description: 'Exhaust system repair for leaks, damage and worn sections.' },
      { name: 'Exhaust System Installation', description: 'Exhaust system installation fitted to the vehicle.' },
      { name: 'Exhaust Leak Diagnostics & Repair', description: 'Exhaust leaks located first, then repaired at the source.' },
      { name: 'Custom Exhaust System Inquiries', description: 'Custom exhaust inquiries, discussed around the vehicle and the sound you want.' },
      { name: 'Performance Exhaust Upgrades', description: 'Performance exhaust upgrades for more flow and a different tone.' },
      { name: 'Exhaust Pipe Repair & Replacement', description: 'Exhaust pipe repair and replacement for rusted, broken or leaking pipe.' },
      { name: 'Catalytic Converter Replacement Inquiries', description: 'Catalytic converter inquiries, checked before a converter is quoted.' },
      { name: 'Truck Exhaust Services', description: 'Truck and pickup exhaust service, from leaks to replacement sections.' },
      { name: 'Automotive Repair Inquiries', description: 'Automotive repair inquiries alongside the exhaust work.' },
    ],
    areasServed: ['Shreveport', 'Bossier City', 'Greenwood', 'Blanchard', 'Keithville', 'Stonewall', 'Haughton', 'Northwest Louisiana'],
    about: {
      story: [
        "Charlie's Muffler is an independent muffler, exhaust and vehicle repair business preparing to reopen. The shop was previously listed at 6110 Greenwood Rd in Shreveport, and it still receives customer calls through its Google Business Profile.",
        'The work is muffler repair and replacement, exhaust repair, leak checks, pipe work, custom and performance exhaust inquiries, catalytic converter inquiries, and truck exhaust. Leave your details or call to register interest and get reopening updates. Drivers from Bossier City, Greenwood, Blanchard, Keithville, Stonewall, Haughton and around Northwest Louisiana can use the same request.',
      ].join('\n\n'),
    },
  },
]

async function upsert(draft: Draft) {
  const profile = specialtyProfileFor(draft.templateId)
  if (!profile) throw new Error(`Unknown specialty template ${draft.templateId}`)
  const slug = slugify(draft.business.name, draft.business.city, draft.business.state)
  const existing = await getPreviewBySlug(slug)
  const existingAttribution = existing && 'attributionId' in existing.config ? existing.config.attributionId : undefined

  const config = applyPreviewDefaults({
    ...draft,
    mode: 'preview',
    attributionId: existingAttribution || randomUUID(),
    slug,
    niche: 'auto-repair',
    branding: { primaryColor: profile.theme.brand, accentColor: profile.theme.accent },
    features: { mobileService: false, insuranceHelp: false, ...draft.features },
  } as PreviewConfig)

  const row = existing ? await updatePreview(slug, config, { allowTemplateChange: true }) : await createPreview(config)
  if (!existing && config.attributionId) {
    await recordPreviewEvent({
      event: 'preview_generated',
      attributionId: config.attributionId,
      eventKey: `${config.attributionId}:preview_generated`,
    })
  }
  console.log(`${existing ? 'Updated' : 'Created'} https://elevaris.app/p/${row.slug}`)
}

async function main() {
  const only = process.argv.slice(2)
  for (const draft of DRAFTS) if (!only.length || only.includes(draft.templateId)) await upsert(draft)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
