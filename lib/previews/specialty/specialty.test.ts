import assert from 'node:assert/strict'
import { checkTemplateFit, detectFamily } from '../template-fit'
import type { PreviewConfig } from '../types'
import { SPECIALTY_PROFILES, specialtyProfileFor } from '.'
import { alphaEnginesProfile } from './profiles/engine'
import { profileFor } from '../site/compile'
import { areaView, findArea, resolveSpecialtyPresentation } from './presentation'
import { PARTS_SCENES } from './parts-map'
import { SYMPTOM_REGIONS, WARNING_LIGHTS, regionById } from './symptom-map'
import { explainTirePart, parseTireSize } from './tire-size'

// Detection: what the business *is* picks the template.
const family = (businessName: string, gbpCategory: string, services: string[] = []) => detectFamily({ businessName, gbpCategory, services }).family

assert.equal(family('M&M Glassworks LLC', 'Auto glass shop', ['Windshield repair', 'Chip repair']), 'auto-glass')
assert.equal(family('Doctors Collision', 'Automotive Repair Shop', ['Automotive collision repair', 'Auto body repair', 'Automotive painting and refinishing']), 'doctors-collision')
assert.equal(family('2L Motorsports', 'ATV repair shop', ['ATV repair and maintenance', 'UTV and side-by-side repair', 'Engine diagnostics and troubleshooting']), '2l-motorsports')
assert.equal(family('Discount Auto Hub', 'Auto body shop', ['Auto body repair', 'Collision damage repairs', 'Dent and scratch repair']), 'discount-auto-hub')
assert.equal(family('Straightshooters Mobile Mechanic', 'Auto repair shop', ['Mobile automotive repairs', 'Engine diagnostics', 'Brake repairs']), 'straightshooters')
assert.equal(family('Colars Body Shop', 'Auto body shop', ['Automotive painting', 'Dent repair']), 'auto-body')
assert.equal(family('P.P.F. Motorsports', 'Auto repair shop', ['Brake repair', 'Performance tuning']), 'performance')
assert.equal(family('Piper Custom Wheels & Suspension, LLC', 'Automotive Repair Shop', ['Custom wheels', 'Suspension upgrades', 'Tire installation']), 'custom-wheels')
assert.equal(family('Bayou Stance Garage', 'Auto repair shop', ['Lift kits', 'Custom wheels']), 'custom-wheels')
assert.equal(family('T & D Autosports and Audio LLC', 'Automotive Repair Shop', ['Aftermarket body kit installation', 'Custom automotive audio systems']), 'autosports')
assert.equal(family('Fussell Large Ag LLC', 'Mechanic', ['Agricultural equipment repair', 'Tractor diagnostics and repair']), 'ag-equipment')
assert.equal(family('North Shore Wholesale', 'Used car dealer', ['Used vehicle sales', 'Commercial truck sales', 'Automotive brokerage']), 'auto-dealer')
assert.equal(family('Vince Ed Automotive Repair Service', 'Machine shop', ['Engine rebuilding', 'Automotive machine shop services']), 'machine-shop')
assert.equal(family('Delta Machine Shop', 'Machine shop', ['Engine repair', 'Transmission repair']), 'machine-shop')
assert.equal(family('Bayou Used Cars', 'Used car dealer', ['Used vehicle sales']), 'auto-dealer')
assert.equal(family('Tensas Farm Equipment Repair', 'Tractor repair shop', ['Hydraulic system troubleshooting']), 'ag-equipment')
assert.equal(family('Bayou Audio Garage', 'Car audio shop', ['Speaker installation', 'Amplifier installation']), 'autosports')
assert.equal(family('C & T Motorsports LLC', 'Automotive Repair Shop', ['Classic car restoration', 'LS engine swaps', 'Restomod projects']), 'restoration')
assert.equal(family('Bayou Restomod', 'Auto repair shop', ['Classic car restoration']), 'restoration')
assert.equal(family("Charlie's Muffler", 'Muffler shop', ['Muffler repair', 'Exhaust system repair']), 'muffler')
assert.equal(family('Alpha Engines, LLC', 'Diesel engine repair service', ['FPT industrial engines']), 'diesel-engine')
assert.equal(family('J&R Diesel', 'Transmission shop', ['Transmission Rebuilding', 'Custom Performance Transmission Builds']), 'jr-diesel')
assert.equal(family('JR Tires & Mobile Truck And Trailer Repair', 'Truck repair shop', ['24/7 Emergency Roadside Assistance', 'Mobile truck repair', 'Trailer repair']), 'jr-tires')
assert.equal(family('JR Tires & Mobile Truck And Trailer Repair', 'Tire shop', ['Used tires', 'Roadside tire changes']), 'jr-tires')
assert.equal(family('R&R Mobile Truck Service', 'Truck repair shop', ['Mobile truck repair', 'Mobile diesel mechanic services', 'Roadside breakdown assistance']), 'rr-mobile-truck')
assert.equal(family('Farside Auto Repair', 'Auto repair shop', ['General automotive repair', 'Exhaust system repairs', 'Wheel hub assemblies']), 'farside-auto')
assert.equal(family('Parkers Garage LLC', 'Auto repair shop', ['General automotive repair and maintenance', 'Vehicle restoration inquiries', 'Trailer and camper repair inquiries']), 'parkers-garage')
assert.equal(family('Cen-Kan Services', 'Truck repair shop', ['Heavy-duty diesel engine repair', 'Truck and trailer diagnostics', 'DOT inspections']), 'cen-kan')
assert.equal(family('Cen-Kan Services', 'Automotive Repair Shop', ['Heavy-duty diesel engine repair', 'Commercial tire services']), 'cen-kan')
assert.equal(family("Jim's Collision", 'Auto body shop', ['Automotive collision repair', 'Automotive painting and refinishing']), 'jims-collision')
assert.equal(family('East End Muffler', 'Muffler shop', ['Muffler repair and replacement', 'Exhaust welding and fabrication']), 'east-end-muffler')
assert.equal(family('Gremillion Auto & Metal Fabrications', 'Automotive Repair Shop', ['General mechanical repairs', 'Welding project inquiries', 'Custom metalwork inquiries']), 'gremillion')
assert.equal(family('Wolfe Automotive LLC', 'Automotive Repair Shop', ['General automotive repair and diagnostics', 'Auto body and collision-related repairs', 'Custom automotive painting and refinishing', 'Powder coating']), 'wolfe-automotive')
assert.equal(family('Wolfe Automotive LLC', 'Auto body shop', ['Auto body repair', 'Custom automotive painting']), 'wolfe-automotive')
assert.equal(family("Wild Child's Hawg Farm", 'Mechanic', ['Motorcycle repairs and parts', 'ATV and four-wheeler repairs', 'Used automotive parts', 'Used tires']), 'hawg-farm')
assert.equal(family("Wild Child's Hawg Farm", 'Machine shop', ['Automotive machining inquiries', 'Used vehicle sales']), 'hawg-farm')
assert.equal(family('Dead Clutch Powertrain, LLC', 'Transmission shop', ['Transmission repair', 'Clutch repair', 'Mobile truck repair inquiries']), 'transmission')
assert.equal(family('AAMCO of Monroe', 'Transmission shop', ['Transmission repair']), 'transmission')
assert.equal(family('Alpha Engines, LLC', 'Industrial powertrain dealer', ['FPT industrial engines']), 'diesel-engine')
assert.equal(family('Pokeys Tire And Auto Care', 'Tire shop', ['New tires', 'Used tires', 'Brake services', 'Oil changes']), 'tire-auto')
assert.equal(family('Firestone Complete Auto Care', 'Tire shop', ['Tires', 'Brakes']), 'tire-auto')
assert.equal(family('Smith Tire & Auto', 'Auto repair shop', ['Brake repair', 'Tire rotation']), 'tire-auto')
assert.equal(family('Joe’s Tire Service', 'Tire shop', ['Used tires', 'Flat repair']), 'tire')
assert.equal(family('Bob’s Tires', 'Tire repair shop', ['Flat repair', 'Mounting and balancing']), 'tire')
assert.equal(family('Roadside Rescue Crew LLC', 'Diesel engine repair service', ['24/7 Emergency Roadside Assistance', 'Mobile Diesel Mechanic Services']), 'roadside')
assert.equal(family('Gulf Coast Mobile Diesel', 'Truck repair shop', ['Mobile diesel repair']), 'roadside')
assert.equal(family('East Texas Tire & Trailer', 'Tire shop', ['Trailer tires', 'Used tires']), 'tire-trailer')
// Selling trailer tires doesn't make a plain tire shop a trailer specialist; ops picks that template by hand.
assert.equal(family('Jefferson Tire Center', 'Tire shop', ['Tire sales', 'Trailer tires', 'Horse trailer tires']), 'tire')

// Existing niches keep their templates.
assert.equal(family('D&E Equipment Repair LLC', 'Heavy-Duty Equipment and Diesel Engine Repair', ['Diesel engines', 'Excavator repair', 'Tractor repair']), 'heavy')
assert.equal(family('Sulphur Tires and Wheels', 'Tire shop', ['New tires', 'Used tires', 'Custom wheels', 'Mounting and balancing']), 'tire')
assert.equal(family('Custom Wheels & Tires', 'Tire shop', ['Used tires', 'Custom wheels and rims', 'Flat repair']), 'tire')
assert.equal(family('Ace Auto Repair', 'Auto repair shop', ['Brake repair', 'Oil change']), 'auto')
assert.equal(family('Crystal Clear Glass Cleaning', 'Window cleaning service', ['Window cleaning', 'Pressure washing']), 'cleaning')
assert.equal(family('Precision Engine & Transmission', 'Auto repair shop', ['Engine rebuild', 'Transmission repair']), 'auto')
assert.equal(family('Michell Diesel Repair', 'Diesel engine repair service', ['Diesel Engine Repair', 'General Mechanical Repairs']), 'auto')

// Pasted descriptions with no separate name field still resolve from the opening line.
const pasted = (text: string) => detectFamily({ description: text }).family
assert.equal(pasted('M&M Glassworks LLC, an automotive glass and windshield repair business in Church Point, LA. Windshield repair, chip repair.'), 'auto-glass')
assert.equal(pasted('Doctors Collision is an automotive collision repair business in Shreveport, Louisiana.'), 'doctors-collision')
assert.equal(pasted('2L Motorsports is an ATV repair and powersports business in Shattuck, Oklahoma.'), '2l-motorsports')
assert.equal(pasted('Discount Auto Hub is a local automotive body shop located in North Tulsa, Oklahoma.'), 'discount-auto-hub')
assert.equal(pasted('Colars Body Shop, an auto body shop and automotive painting business in Baldwin, LA. Collision repair, dents, scratches.'), 'auto-body')
assert.equal(pasted('P.P.F. Motorsports, automotive repair, maintenance and customization in New Orleans, LA. Brakes, engine repair, performance tuning.'), 'performance')
assert.equal(pasted('Piper Custom Wheels & Suspension, LLC is a locally owned automotive customization and repair business based in Walker, Louisiana.'), 'custom-wheels')
assert.equal(pasted('T & D Autosports and Audio LLC is an automotive customization and repair business located in Thibodaux, Louisiana, with a focus on aftermarket automotive modifications, vehicle styling and automotive audio.'), 'autosports')
assert.equal(pasted('Fussell Large Ag LLC is a mechanic and agricultural-related business based in Newellton, Louisiana.'), 'ag-equipment')
assert.equal(pasted('North Shore Wholesale is an automotive sales, brokerage and repair business located in Covington, Louisiana.'), 'auto-dealer')
assert.equal(pasted('Gremillion Auto & Metal Fabrications is an automotive repair and custom metal fabrication shop in Mansura, Louisiana.'), 'gremillion')
assert.equal(pasted('Wolfe Automotive LLC is an independent automotive repair, auto body and custom refinishing shop located in Fort Wayne, Indiana.'), 'wolfe-automotive')
assert.equal(pasted('JR Tires & Mobile Truck And Trailer Repair is a specialized 24/7 mobile truck, trailer and roadside repair business based in Childress, Texas.'), 'jr-tires')
assert.equal(pasted('R&R Mobile Truck Service is a mobile truck and diesel mechanic business based in Okarche, Oklahoma, with a directory listing also associating the business with the El Reno area.'), 'rr-mobile-truck')
assert.equal(pasted('Farside Auto Repair is an independent automotive repair shop located at 14371 OK-51, Tahlequah, Oklahoma 74464.'), 'farside-auto')
assert.equal(pasted('Parkers Garage LLC is an independent automotive repair business located at 19379 N County Rd 3360, Stratford, Oklahoma 74872.'), 'parkers-garage')
assert.equal(pasted('Cen-Kan Services is a heavy-duty truck, trailer and mechanical repair business located at 420 E Front St, Minneola, Kansas 67865.'), 'cen-kan')
assert.equal(pasted("Jim's Collision is an independent automotive collision and auto body repair business located at 22 Hersey St, Salem, Massachusetts 01970."), 'jims-collision')
assert.equal(pasted('East End Muffler is an independent automotive exhaust and muffler repair shop located at 3004 Williamsburg Rd, Richmond, VA 23231.'), 'east-end-muffler')
assert.equal(pasted('Vince Ed Automotive Repair Service is an independent automotive repair and machine shop located in Bastrop, Louisiana.'), 'machine-shop')
assert.equal(pasted('Alpha Engines, LLC, diesel engine repair and industrial powertrain services in McGehee, AR. Full-service FPT Powertrain dealer.'), 'diesel-engine')
assert.equal(pasted("Charlie's Muffler is an independent automotive exhaust, muffler and vehicle repair business in Shreveport, Louisiana."), 'muffler')
assert.equal(pasted('Dead Clutch Powertrain, LLC is a specialized transmission and powertrain repair business located in Rayville, Louisiana.'), 'transmission')
assert.equal(pasted('Pokeys Tire And Auto Care is a local tire sales, automotive maintenance and auto repair business located at 1607 N Morrison Blvd, Suite B, Hammond, LA 70401.'), 'tire-auto')

// A mechanic template on a glass shop gets a soft fix pointing at the specialty template.
const glassOnAuto = checkTemplateFit({ templateId: 'auto-repair-v1', businessName: 'M&M Glassworks LLC', gbpCategory: 'Auto glass shop' })
assert.equal(glassOnAuto.detectedFamily, 'auto-glass')
assert.equal(glassOnAuto.issues[0]?.level, 'warning')
assert.equal(glassOnAuto.issues[0]?.fixTemplateId, 'auto-glass-v1')
assert.equal(checkTemplateFit({ templateId: 'auto-glass-v1', businessName: 'M&M Glassworks LLC', gbpCategory: 'Auto glass shop' }).issues.length, 0)

// Profiles are internally consistent: every option a module points to exists in the quote form.
assert.equal(new Set(SPECIALTY_PROFILES.map((profile) => profile.templateId)).size, SPECIALTY_PROFILES.length)
for (const profile of SPECIALTY_PROFILES) {
  const options = new Set(profile.quote.options.map((option) => option.key))
  const referenced = [
    ...profile.services.map((spec) => spec.option),
    profile.generalService.option,
    ...profile.quickMatch.items.map((item) => item.option),
    ...(profile.damage?.parts.map((part) => part.option) || []),
    ...(profile.panels?.damageTypes.map((item) => item.option) || []),
    ...(profile.repairVsReplace?.sides.map((side) => side.option) || []),
    ...(profile.paths?.flatMap((path) => [path.option, ...(path.alt?.option ? [path.alt.option] : [])]) || []),
    ...(profile.tireSize ? [profile.tireSize.option] : []),
    ...(profile.tireFinder?.vehicles.map((item) => item.option) || []),
    ...(profile.hero.primaryOption ? [profile.hero.primaryOption] : []),
    ...(profile.hero.secondaryOption ? [profile.hero.secondaryOption] : []),
    ...(profile.hero.tertiaryOption ? [profile.hero.tertiaryOption] : []),
    ...(profile.build?.goals.map((item) => item.option) || []),
    ...(profile.stance?.stances.map((item) => item.option) || []),
    ...(profile.customize?.looks.map((item) => item.option) || []),
    ...(profile.customize?.audios.map((item) => item.option) || []),
    ...(profile.customize?.lights.map((item) => item.option) || []),
    ...(profile.industries?.items.map((item) => item.option) || []),
    ...(profile.parts ? [profile.parts.option, 'support'] : []),
    ...(profile.paint ? [profile.paint.option || 'paint'] : []),
    ...(profile.drivetrain?.components.flatMap((item) => [item.option, ...(item.manual ? [item.manual.option] : [])]) || []),
    ...(profile.inventory?.items.map((item) => item.option) || []),
    ...(profile.fieldCheck?.systems.map((item) => item.option) || []),
    ...(profile.fieldCheck?.symptoms.map((item) => item.option) || []),
    ...(profile.mobileCheck?.systems.map((item) => item.option) || []),
    ...(profile.mobileCheck?.symptoms.map((item) => item.option) || []),
    ...(profile.truckCheck?.systems.map((item) => item.option) || []),
    ...(profile.truckCheck?.symptoms.map((item) => item.option) || []),
    ...(profile.engineCheck?.systems.map((item) => item.option) || []),
    ...(profile.dieselCheck?.systems.map((item) => item.option) || []),
    ...(profile.dieselCheck?.symptoms.map((item) => item.option) || []),
    ...(profile.engineRequest?.problems.map((item) => item.option) || []),
    ...(profile.exhaustCheck?.parts.map((item) => item.option) || []),
    ...(profile.exhaustRequest?.problems.map((item) => item.option) || []),
  ]
  if (profile.drivetrain) {
    const parts = new Set(profile.drivetrain.components.map((item) => item.id))
    for (const symptom of profile.drivetrain.symptoms) for (const part of symptom.parts) assert.ok(parts.has(part), `${profile.key}: symptom ${symptom.id} points at unknown part ${part}`)
  }
  if (profile.engineCheck) {
    const systems = new Set(profile.engineCheck.systems.map((item) => item.id))
    assert.equal(systems.size, profile.engineCheck.systems.length, `${profile.key}: engine systems repeat`)
    for (const symptom of profile.engineCheck.symptoms) {
      assert.ok(symptom.systems.length, `${profile.key}: symptom ${symptom.id} has no systems`)
      for (const system of symptom.systems) assert.ok(systems.has(system), `${profile.key}: symptom ${symptom.id} points at unknown system ${system}`)
    }
    const chips = new Set(profile.quote.fields.find((field) => field.key === 'symptom')?.options || [])
    for (const symptom of profile.engineCheck.symptoms) assert.ok(chips.has(symptom.label), `${profile.key}: symptom ${symptom.label} is not a form chip`)
  }
  if (profile.dieselCheck) {
    const systems = new Set(profile.dieselCheck.systems.map((item) => item.id))
    assert.equal(systems.size, profile.dieselCheck.systems.length, `${profile.key}: diesel systems repeat`)
    for (const symptom of profile.dieselCheck.symptoms) {
      assert.ok(symptom.systems.length, `${profile.key}: symptom ${symptom.id} has no systems`)
      for (const system of symptom.systems) assert.ok(systems.has(system), `${profile.key}: symptom ${symptom.id} points at unknown system ${system}`)
    }
    const chips = new Set(profile.quote.fields.find((field) => field.key === 'symptom')?.options || [])
    for (const symptom of profile.dieselCheck.symptoms) assert.ok(chips.has(symptom.label), `${profile.key}: symptom ${symptom.label} is not a form chip`)
  }
  if (profile.exhaustCheck) {
    const parts = new Set(profile.exhaustCheck.parts.map((item) => item.id))
    for (const symptom of profile.exhaustCheck.symptoms) for (const part of symptom.parts) assert.ok(parts.has(part), `${profile.key}: symptom ${symptom.id} points at unknown part ${part}`)
    const chips = new Set(profile.quote.fields.find((field) => field.key === 'symptom')?.options || [])
    for (const symptom of profile.exhaustCheck.symptoms) assert.ok(chips.has(symptom.label), `${profile.key}: symptom ${symptom.label} is not a form chip`)
  }
  if (profile.exhaustRequest) {
    const vehicles = new Set(profile.quote.fields.find((field) => field.key === 'vehicle')?.options || [])
    for (const item of profile.exhaustRequest.vehicles) assert.ok(vehicles.has(item.label), `${profile.key}: vehicle ${item.label} is not a form chip`)
  }
  if (profile.engineRequest) {
    const equipment = new Set(profile.quote.fields.find((field) => field.key === 'equipment')?.options || [])
    for (const item of profile.engineRequest.equipment) assert.ok(equipment.has(item.label), `${profile.key}: equipment ${item.label} is not a form option`)
  }
  for (const option of referenced) assert.ok(options.has(option), `${profile.key}: quote option "${option}" is missing`)
  // The finder prefills form chips by value, so every choice must be a chip option in the matching field.
  if (profile.tireFinder) {
    const chips = (key: string) => new Set(profile.quote.fields.find((field) => field.key === key)?.options || [])
    for (const item of profile.tireFinder.vehicles) assert.ok(chips('vehicle').has(item.label), `${profile.key}: vehicle ${item.label} is not a form chip`)
    for (const item of profile.tireFinder.conditions) assert.ok(chips('condition').has(item.label), `${profile.key}: condition ${item.label} is not a form chip`)
    for (const count of profile.tireFinder.counts) assert.ok(chips('count').has(count), `${profile.key}: count ${count} is not a form chip`)
    for (const item of profile.tireFinder.vehicles) assert.ok(parseTireSize(item.size), `${profile.key}: example size ${item.size} does not parse`)
  }
  if (profile.dispatch) {
    const chips = (key: string) => new Set(profile.quote.fields.find((field) => field.key === key)?.options || [])
    assert.ok(options.has(profile.dispatch.option), `${profile.key}: dispatch option is missing`)
    assert.ok(profile.quote.fields.some((field) => field.key === 'location' && field.type === 'geo'), `${profile.key}: dispatch needs a geo location field`)
    for (const item of profile.dispatch.vehicles) assert.ok(chips('vehicle').has(item.label), `${profile.key}: vehicle ${item.label} is not a form chip`)
    for (const item of profile.dispatch.problems) assert.ok(chips('problem').has(item.label), `${profile.key}: problem ${item.label} is not a form chip`)
    for (const item of profile.dispatch.urgency) assert.ok(chips('urgency').has(item), `${profile.key}: urgency ${item} is not a form chip`)
  }
  if (profile.emergency) for (const option of [profile.emergency.requestOption, profile.emergency.secondaryOption]) assert.ok(options.has(option), `${profile.key}: emergency option ${option} is missing`)
  if (profile.fleet) assert.ok(options.has(profile.fleet.option), `${profile.key}: fleet option is missing`)
  if (profile.build) {
    const chips = (key: string) => new Set(profile.quote.fields.find((field) => field.key === key)?.options || [])
    for (const item of profile.build.vehicles) assert.ok(chips('vehicle').has(item.label), `${profile.key}: vehicle ${item.label} is not a form chip`)
    for (const item of profile.build.goals) assert.ok(chips('goal').has(item.label), `${profile.key}: goal ${item.label} is not a form chip`)
  }
  if (profile.stance) {
    const chips = (key: string) => new Set(profile.quote.fields.find((field) => field.key === key)?.options || [])
    for (const item of profile.stance.vehicles) assert.ok(chips('vehicle').has(item.label), `${profile.key}: stance vehicle ${item.label} is not a form chip`)
    for (const item of profile.stance.stances) {
      const label =
        item.id === 'leveled' ? 'Level it' : item.id === 'lifted' ? 'Lift it' : item.id === 'lowered' ? 'Lower it' : 'Keep stock height'
      assert.ok(chips('stance').has(label), `${profile.key}: stance ${label} is not a form chip`)
    }
  }
  if (profile.mobileCheck) {
    const systems = new Set(profile.mobileCheck.systems.map((item) => item.id))
    for (const symptom of profile.mobileCheck.symptoms) {
      assert.ok(symptom.systems.length, `${profile.key}: symptom ${symptom.id} has no systems`)
      for (const system of symptom.systems) assert.ok(systems.has(system), `${profile.key}: symptom ${symptom.id} points at unknown system ${system}`)
    }
    const chips = (key: string) => new Set(profile.quote.fields.find((field) => field.key === key)?.options || [])
    for (const item of profile.mobileCheck.vehicles) assert.ok(chips('vehicle').has(item.label), `${profile.key}: vehicle ${item.label} is not a form chip`)
    for (const item of profile.mobileCheck.symptoms) assert.ok(chips('symptom').has(item.label), `${profile.key}: symptom ${item.label} is not a form chip`)
  }
  if (profile.truckCheck) {
    const systems = new Set(profile.truckCheck.systems.map((item) => item.id))
    assert.equal(systems.size, profile.truckCheck.systems.length, `${profile.key}: truck systems repeat`)
    for (const symptom of profile.truckCheck.symptoms) {
      assert.ok(symptom.systems.length, `${profile.key}: symptom ${symptom.id} has no systems`)
      for (const system of symptom.systems) assert.ok(systems.has(system), `${profile.key}: symptom ${symptom.id} points at unknown system ${system}`)
    }
    const chips = (key: string) => new Set(profile.quote.fields.find((field) => field.key === key)?.options || [])
    for (const item of profile.truckCheck.vehicles) assert.ok(chips('vehicle').has(item.label), `${profile.key}: vehicle ${item.label} is not a form chip`)
    for (const item of profile.truckCheck.symptoms) assert.ok(chips('problem').has(item.label), `${profile.key}: problem ${item.label} is not a form chip`)
  }
  if (profile.fieldCheck) {
    const systems = new Set(profile.fieldCheck.systems.map((item) => item.id))
    for (const symptom of profile.fieldCheck.symptoms) {
      assert.ok(symptom.systems.length, `${profile.key}: symptom ${symptom.id} has no systems`)
      for (const system of symptom.systems) assert.ok(systems.has(system), `${profile.key}: symptom ${symptom.id} points at unknown system ${system}`)
    }
    const chips = (key: string) => new Set(profile.quote.fields.find((field) => field.key === key)?.options || [])
    for (const item of profile.fieldCheck.machines) assert.ok(chips('equipment').has(item.label), `${profile.key}: machine ${item.label} is not a form chip`)
    for (const item of profile.fieldCheck.seasons) assert.ok(chips('season').has(item.label), `${profile.key}: season ${item.label} is not a form chip`)
    for (const item of profile.fieldCheck.symptoms) assert.ok(chips('symptom').has(item.label), `${profile.key}: symptom ${item.label} is not a form chip`)
    for (const item of profile.fieldCheck.urgency) assert.ok(chips('urgency').has(item), `${profile.key}: urgency ${item} is not a form chip`)
  }
  if (profile.customize) {
    const chips = (key: string) => new Set(profile.quote.fields.find((field) => field.key === key)?.options || [])
    for (const item of profile.customize.vehicles) assert.ok(chips('vehicle').has(item.label), `${profile.key}: customize vehicle ${item.label} is not a form chip`)
    for (const item of profile.customize.looks) assert.ok(chips('look').has(item.label), `${profile.key}: look ${item.label} is not a form chip`)
    for (const item of profile.customize.audios) assert.ok(chips('audio').has(item.label), `${profile.key}: audio ${item.label} is not a form chip`)
    for (const item of profile.customize.lights) assert.ok(chips('lighting').has(item.label), `${profile.key}: lighting ${item.label} is not a form chip`)
  }
  for (const item of profile.tireSize?.examples || []) assert.ok(parseTireSize(item.size), `${profile.key}: example size ${item.size} does not parse`)
  for (const field of profile.quote.fields) {
    for (const option of field.showFor || []) assert.ok(options.has(option), `${profile.key}: field ${field.key} shows for unknown option ${option}`)
  }
}

const base = (templateId: string, overrides: Partial<PreviewConfig> = {}): PreviewConfig => ({
  slug: 'demo',
  niche: 'auto-repair',
  templateId,
  business: { name: 'M&M Glassworks LLC', city: 'Church Point', state: 'LA', phone: '+13372551777', address: '577 Par Rd 6-120, Church Point, LA 70525' },
  placeId: 'ChIJfQRq_Re5JIYRtlx1_akC9kw',
  offer: { shortText: '' },
  branding: {},
  services: [
    { name: 'Windshield Repair', description: '' },
    { name: 'Windshield Chip Repair', description: '' },
    { name: 'Cracked Windshield Assessments', description: '' },
    { name: 'Windshield Replacement Inquiries', description: '' },
    { name: 'Side Window & Rear Windshield Inquiries', description: '' },
    { name: 'General Glass Damage Assessments', description: '' },
  ],
  areasServed: ['Church Point', 'Rayne', 'Crowley', 'Acadiana'],
  ...overrides,
})

const glass = specialtyProfileFor('auto-glass-v1')!
const glassView = resolveSpecialtyPresentation(base('auto-glass-v1'), glass)
assert.deepEqual(glassView.services.map((service) => service.option), ['windshield', 'windshield', 'windshield', 'windshield', 'side-front', 'unsure'])
assert.equal(new Set(glassView.services.map((service) => service.image)).size, glassView.services.length, 'service photos repeat')
assert.deepEqual(glassView.areas.map((area) => area.slug), ['rayne-la', 'crowley-la', 'acadiana-la'])
assert.equal(glassView.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJfQRq_Re5JIYRtlx1_akC9kw')
assert.ok(!glassView.modules.includes('mobile') && !glassView.modules.includes('insurance'), 'mobile/insurance only when enabled')
assert.ok(glassView.beforeAfter.isExample)
const glassMobile = resolveSpecialtyPresentation(base('auto-glass-v1', { features: { mobileService: true } }), glass)
assert.ok(glassMobile.modules.includes('mobile') && !glassMobile.modules.includes('insurance'))

// Area pages: only areas the preview actually lists resolve.
assert.equal(findArea(base('auto-glass-v1'), 'rayne-la')?.label, 'Rayne, LA')
assert.equal(findArea(base('auto-glass-v1'), 'lafayette-la'), undefined)
assert.equal(findArea(base('auto-glass-v1'), 'church-point-la'), undefined)
const rayne = resolveSpecialtyPresentation(base('auto-glass-v1'), glass, 'rayne-la')
assert.equal(rayne.headline, 'Windshield & Auto Glass Repair in Rayne, LA')
assert.match(rayne.subheadline, /from M&M Glassworks LLC in Church Point, LA/)
assert.equal(areaView('Lafayette, LA', 'LA').slug, 'lafayette-la')
assert.equal(areaView('St. Mary Parish', 'LA').slug, 'st-mary-parish-la')

// Real gallery and before/after photos replace the examples.
const body = specialtyProfileFor('auto-body-v1')!
const withPhotos = resolveSpecialtyPresentation(
  base('auto-body-v1', {
    hours: 'Monday-Thursday 9 AM-4:30 PM, Friday 9 AM-3 PM, Saturday 9 AM-12 PM, Sunday Closed',
    offer: { shortText: '', badge: 'Family owned' },
    gallery: {
      images: [
        { url: 'https://example.com/a.jpg', alt: 'Truck', category: 'Paint' },
        { url: 'https://example.com/b.jpg', alt: 'Sedan', category: 'Collision' },
        { url: 'https://example.com/c.jpg', alt: 'Coupe', category: 'Paint' },
        { url: 'https://example.com/d.jpg', alt: 'Bumper', beforeAfter: { before: 'https://example.com/d1.jpg', after: 'https://example.com/d2.jpg' } },
      ],
    },
  }),
  body,
)
assert.equal(withPhotos.gallery.isExample, false)
assert.equal(withPhotos.gallery.items.length, 3)
assert.equal(withPhotos.beforeAfter.isExample, false)
assert.equal(withPhotos.beforeAfter.pairs[0].before, 'https://example.com/d1.jpg')
assert.equal(withPhotos.badge, 'Family owned')
assert.deepEqual(withPhotos.hours?.map((row) => row.hours), ['9 AM – 4:30 PM', '9 AM – 4:30 PM', '9 AM – 4:30 PM', '9 AM – 4:30 PM', '9 AM – 3 PM', '9 AM – 12 PM', 'Closed'])

const transmission = specialtyProfileFor('transmission-v1')!
const deadClutch = resolveSpecialtyPresentation(
  base('transmission-v1', {
    business: { name: 'Dead Clutch Powertrain, LLC', city: 'Rayville', state: 'LA', phone: '+13183349817' },
    hours: 'Monday–Saturday 8 AM–6 PM, Sunday Closed',
    features: { mobileService: true },
    services: [
      { name: 'Transmission Repair', description: '' },
      { name: 'Clutch Repair & Replacement', description: '' },
      { name: 'Transfer Case Repair Inquiries', description: '' },
      { name: 'Differential Repair Inquiries', description: '' },
      { name: 'Mobile Truck Repair Inquiries', description: '' },
    ],
    areasServed: ['Rayville', 'Monroe', 'West Monroe', 'Northeast Louisiana'],
  }),
  transmission,
)
assert.deepEqual(deadClutch.services.map((service) => service.option), ['transmission', 'clutch', 'drivetrain', 'drivetrain', 'truck'])
assert.deepEqual(deadClutch.modules, ['drivetrain', 'gallery', 'mobile'])
assert.deepEqual(deadClutch.hours?.map((row) => row.hours), ['8 AM – 6 PM', '8 AM – 6 PM', '8 AM – 6 PM', '8 AM – 6 PM', '8 AM – 6 PM', '8 AM – 6 PM', 'Closed'])
assert.deepEqual(deadClutch.areas.map((area) => area.slug), ['monroe-la', 'west-monroe-la', 'northeast-louisiana'])

const jrDiesel = resolveSpecialtyPresentation(
  base('jr-diesel-v1', {
    business: { name: 'J&R Diesel', city: 'Assumption', state: 'IL', phone: '+12178203587', address: '301 S Chestnut St' },
    hours: 'Monday–Friday 9 AM–5 PM, Saturday Closed, Sunday Closed',
    googleBusinessProfile: { placeId: 'ChIJQxsm-jSTdIgRnVWmc_HIfWk', primaryCategory: 'Transmission shop', rating: 5, reviewCount: 4 },
    services: [
      { name: 'Diesel Diagnostics', description: '' },
      { name: 'Diesel Repair and Performance Upgrades', description: '' },
      { name: 'General Truck Repair', description: '' },
      { name: 'Transmission Rebuilding', description: '' },
      { name: 'Custom Performance Transmission Builds', description: '' },
      { name: 'Heavy-Duty Transmission Upgrades', description: '' },
      { name: 'Drivetrain Repairs', description: '' },
    ],
    areasServed: ['Assumption', 'Pana', 'Moweaqua', 'Taylorville', 'Shelbyville', 'Decatur', 'Macon'],
  }),
  specialtyProfileFor('jr-diesel-v1')!,
)
assert.deepEqual(jrDiesel.services.map((service) => service.option), ['diagnostics', 'performance', 'maintenance', 'transmission', 'transmission', 'transmission', 'transmission'])
assert.deepEqual(jrDiesel.modules, ['diesel-check', 'paths', 'gallery'])
assert.equal(jrDiesel.rating, 5)
assert.equal(jrDiesel.reviewCount, 4)
assert.deepEqual(jrDiesel.hours?.map((row) => row.hours), ['9 AM – 5 PM', '9 AM – 5 PM', '9 AM – 5 PM', '9 AM – 5 PM', '9 AM – 5 PM', 'Closed', 'Closed'])
assert.equal(jrDiesel.headline.includes('Diesel') || jrDiesel.headline.toLowerCase().includes('diesel'), true)
assert.equal(specialtyProfileFor('transmission-v1')?.theme.brand, '#E8343C')
assert.equal(areaView('Arkansas Delta', 'AR').label, 'Arkansas Delta')

// Tire & auto hybrid: both sides of the business resolve to their own request types.
const tireAuto = specialtyProfileFor('tire-auto-v1')!
const pokeys = resolveSpecialtyPresentation(
  base('tire-auto-v1', {
    business: { name: 'Pokeys Tire And Auto Care', city: 'Hammond', state: 'LA', phone: '+19853647160' },
    hours: 'Monday–Sunday Open 24 hours',
    services: [
      { name: 'New Tire Sales', description: '' },
      { name: 'Used Tires', description: '' },
      { name: 'Tire Installation', description: '' },
      { name: 'Flat Tire Repair', description: '' },
      { name: 'Tire Rotation & Wheel Balancing', description: '' },
      { name: 'Wheel Alignment', description: '' },
      { name: 'Brake Services', description: '' },
      { name: 'Oil Changes & Routine Maintenance', description: '' },
      { name: 'Suspension & Steering', description: '' },
      { name: 'General Auto Repair Inquiries', description: '' },
    ],
    areasServed: ['Hammond', 'Ponchatoula', 'Tangipahoa Parish'],
  }),
  tireAuto,
)
assert.deepEqual(pokeys.services.map((service) => service.option), ['tires', 'used', 'tires', 'flat', 'wheel', 'wheel', 'brakes', 'oil', 'suspension', 'repair'])
assert.equal(new Set(pokeys.services.map((service) => service.image)).size, pokeys.services.length, 'service photos repeat')
assert.deepEqual(pokeys.modules, ['paths', 'tire-size', 'gallery'])
assert.ok(pokeys.hours?.every((row) => row.hours === 'Open 24 hours'))
assert.deepEqual(pokeys.areas.map((area) => area.slug), ['ponchatoula-la', 'tangipahoa-parish-la'])

// Tire & trailer: trailer and horse trailer work lands on the trailer request, not a generic tire quote.
const jefferson = resolveSpecialtyPresentation(
  base('tire-trailer-v1', {
    business: { name: 'Jefferson Tire Center', city: 'Jefferson', state: 'TX', phone: '+19039267088' },
    hours: 'Monday–Friday 7 AM–6 PM, Saturday 7 AM–4 PM, Sunday Closed',
    googleBusinessProfile: { rating: 4.9, reviewCount: 33 },
    services: [
      { name: 'Tire Sales', description: '' },
      { name: 'Tire Installation & Replacement', description: '' },
      { name: 'Tire Repair Inquiries', description: '' },
      { name: 'Used Tire Availability', description: '' },
      { name: 'Spare Tire Replacement', description: '' },
      { name: 'Trailer Tires', description: '' },
      { name: 'Horse Trailer Tires', description: '' },
      { name: 'Tire Pricing & Availability', description: '' },
    ],
    areasServed: ['Jefferson', 'Marshall', 'Marion County', 'East Texas'],
  }),
  specialtyProfileFor('tire-trailer-v1')!,
)
assert.deepEqual(jefferson.services.map((service) => service.option), ['quote', 'install', 'repair', 'availability', 'spare', 'trailer', 'trailer', 'availability'])
assert.equal(new Set(jefferson.services.map((service) => service.image)).size, jefferson.services.length, 'service photos repeat')
assert.deepEqual(jefferson.modules, ['tire-finder', 'paths', 'tire-size', 'gallery', 'reputation'])
assert.equal(jefferson.rating, 4.9)
assert.deepEqual(jefferson.hours?.map((row) => row.hours), ['7 AM – 6 PM', '7 AM – 6 PM', '7 AM – 6 PM', '7 AM – 6 PM', '7 AM – 6 PM', '7 AM – 4 PM', 'Closed'])
assert.deepEqual(jefferson.areas.map((area) => area.slug), ['marshall-tx', 'marion-county-tx', 'east-texas'])
assert.equal(jefferson.open24, false)

// Roadside: emergency, repair and fleet work each land on their own request flow; 24 hours every day reads as 24/7.
const rescue = resolveSpecialtyPresentation(
  base('roadside-v1', {
    business: { name: 'Roadside Rescue Crew LLC', city: 'Bridge City', state: 'LA', phone: '+15049125135' },
    hours: 'Monday–Sunday Open 24 hours',
    services: [
      { name: '24/7 Emergency Roadside Assistance', description: '' },
      { name: 'Mobile Diesel Mechanic Services', description: '' },
      { name: 'Semi-Truck Breakdown Assistance', description: '' },
      { name: 'Heavy-Duty Truck Repair', description: '' },
      { name: 'On-Site Mechanical Repairs', description: '' },
      { name: 'Diesel Engine Troubleshooting', description: '' },
      { name: 'Commercial Vehicle Repair', description: '' },
      { name: 'Fleet Roadside Assistance', description: '' },
      { name: 'RV & Motorhome Breakdown Assistance', description: '' },
      { name: 'Electrical, Air, Cooling & Fuel System Inquiries', description: '' },
    ],
    areasServed: ['Bridge City', 'Westwego', 'Greater New Orleans'],
  }),
  specialtyProfileFor('roadside-v1')!,
)
assert.deepEqual(rescue.services.map((service) => service.option), ['emergency', 'emergency', 'emergency', 'service', 'emergency', 'diagnostic', 'service', 'fleet', 'emergency', 'service'])
assert.equal(new Set(rescue.services.map((service) => service.image)).size, rescue.services.length, 'service photos repeat')
assert.equal(rescue.open24, true)
assert.deepEqual(rescue.modules, ['dispatch', 'fleet', 'gallery', 'coverage', 'reputation'])
assert.deepEqual(rescue.areas.map((area) => area.slug), ['westwego-la', 'greater-new-orleans-la'])

// Restoration: service, restoration, swaps and builds each land on their own request.
const candt = resolveSpecialtyPresentation(
  base('restoration-v1', {
    business: { name: 'C & T Motorsports LLC', city: 'Lockport', state: 'LA', phone: '+19852272885' },
    hours: 'Monday–Friday 7 AM–4 PM, Saturday 7 AM–12 PM, Sunday Closed',
    googleBusinessProfile: { rating: 4.7, reviewCount: 12 },
    services: [
      { name: 'Classic Car Restoration & Modernization', description: '' },
      { name: 'Restomod Projects', description: '' },
      { name: 'LS Engine Swaps', description: '' },
      { name: 'Modern Drivetrain Conversions', description: '' },
      { name: 'Custom Builds & Fabrication', description: '' },
      { name: 'Performance Mechanical Upgrades', description: '' },
      { name: 'General Automotive Repairs', description: '' },
      { name: 'Mechanical Diagnostics', description: '' },
      { name: 'Cooling System Repair', description: '' },
      { name: 'Aftermarket Instrumentation Inquiries', description: '' },
    ],
    areasServed: ['Lockport', 'Raceland', 'Houma', 'Southeast Louisiana'],
  }),
  specialtyProfileFor('restoration-v1')!,
)
assert.deepEqual(candt.services.map((service) => service.option), ['restoration', 'restoration', 'swap', 'swap', 'build', 'restoration', 'service', 'service', 'service', 'gauges'])
assert.equal(new Set(candt.services.map((service) => service.image)).size, candt.services.length, 'service photos repeat')
assert.deepEqual(candt.modules, ['build', 'paths', 'gallery', 'coverage', 'reputation'])
assert.equal(candt.rating, 4.7)
assert.deepEqual(candt.hours?.map((row) => row.hours), ['7 AM – 4 PM', '7 AM – 4 PM', '7 AM – 4 PM', '7 AM – 4 PM', '7 AM – 4 PM', '7 AM – 12 PM', 'Closed'])
assert.deepEqual(candt.areas.map((area) => area.slug), ['raceland-la', 'houma-la', 'southeast-louisiana'])

// Diesel engine: symptom check, request ticket, industries, parts and coverage all resolve for Alpha.
const alpha = resolveSpecialtyPresentation(
  base('diesel-engine-v1', {
    business: { name: 'Alpha Engines, LLC', city: 'McGehee', state: 'AR', phone: '+18708660750' },
    hours: 'Monday–Friday 7 AM–5 PM, Saturday 7 AM–12 PM, Sunday Closed',
    services: [
      { name: 'Diesel Engine Repair', description: '' },
      { name: 'Engine Diagnostics', description: '' },
      { name: 'FPT Engines', description: '' },
      { name: 'Engine Maintenance & Service', description: '' },
      { name: 'Engine Parts & Components', description: '' },
      { name: 'Engine Replacement & Rebuilds', description: '' },
      { name: 'Powertrain Solutions', description: '' },
      { name: 'Irrigation Power Units', description: '' },
    ],
    areasServed: ['McGehee', 'Dumas', 'Monticello', 'Lake Village', 'Dermott', 'Pine Bluff', 'Arkansas Delta'],
  }),
  alphaEnginesProfile,
)
assert.equal(profileFor({ slug: 'alpha-engines-llc-mcgehee-ar', templateId: 'diesel-engine-v1', business: { name: 'Alpha Engines, LLC', city: 'McGehee', state: 'AR', phone: '+18708660750' } }), alphaEnginesProfile)
assert.equal(specialtyProfileFor('diesel-engine-v1')?.engineRequest?.equipment[0]?.label, 'Tractor')
assert.deepEqual(alphaEnginesProfile.engineRequest?.equipment.map((item) => item.label), ['18-wheelers', 'Hopper bottoms', 'Flatbeds', 'Van trailers', 'Irrigation power units'])
assert.deepEqual(alphaEnginesProfile.quote.fields.find((field) => field.key === 'equipment')?.options, ['18-wheelers', 'Hopper bottoms', 'Flatbeds', 'Van trailers', 'Irrigation power units'])
assert.equal(/tractor|combine|farm|construction|generator|agricultur|heavy equipment/i.test(JSON.stringify({ hero: alphaEnginesProfile.hero.subheadline('McGehee, AR'), equipment: alphaEnginesProfile.engineRequest?.equipment, industries: alphaEnginesProfile.industries, coverage: alphaEnginesProfile.coverage, season: alphaEnginesProfile.quickMatch.items, services: alphaEnginesProfile.services, about: alphaEnginesProfile.copy.aboutFallback('Alpha Engines, LLC', 'McGehee, AR'), facts: alphaEnginesProfile.copy.facts })), false)
assert.deepEqual(alpha.modules, ['engine-check', 'engine-request', 'industries', 'parts', 'gallery', 'coverage'])
assert.equal(alpha.rating, undefined)
assert.deepEqual(alpha.hours?.map((row) => row.hours), ['7 AM – 5 PM', '7 AM – 5 PM', '7 AM – 5 PM', '7 AM – 5 PM', '7 AM – 5 PM', '7 AM – 12 PM', 'Closed'])
assert.deepEqual(alpha.areas.map((area) => area.slug), ['dumas-ar', 'monticello-ar', 'lake-village-ar', 'dermott-ar', 'pine-bluff-ar', 'arkansas-delta'])

const charlie = resolveSpecialtyPresentation(
  base('muffler-v1', {
    business: { name: "Charlie's Muffler", city: 'Shreveport', state: 'LA', phone: '+13185058927' },
    hours: 'Preparing to reopen. Call for updates.',
    services: [
      { name: 'Muffler Repair & Replacement', description: '' },
      { name: 'Exhaust System Repair', description: '' },
      { name: 'Exhaust System Installation', description: '' },
      { name: 'Exhaust Leak Diagnostics & Repair', description: '' },
      { name: 'Custom Exhaust System Inquiries', description: '' },
      { name: 'Performance Exhaust Upgrades', description: '' },
      { name: 'Exhaust Pipe Repair & Replacement', description: '' },
      { name: 'Catalytic Converter Replacement Inquiries', description: '' },
      { name: 'Truck Exhaust Services', description: '' },
      { name: 'Automotive Repair Inquiries', description: '' },
    ],
    areasServed: ['Shreveport', 'Bossier City', 'Greenwood', 'Blanchard', 'Keithville', 'Stonewall', 'Haughton', 'Northwest Louisiana'],
  }),
  specialtyProfileFor('muffler-v1')!,
)
assert.deepEqual(charlie.services.map((service) => service.option), ['estimate', 'estimate', 'estimate', 'estimate', 'custom', 'performance', 'estimate', 'estimate', 'truck', 'estimate'])
assert.equal(new Set(charlie.services.map((service) => service.image)).size, charlie.services.length, 'service photos repeat')
assert.deepEqual(charlie.modules, ['exhaust-check', 'exhaust-request', 'paths', 'gallery', 'coverage'])
assert.equal(charlie.rating, undefined)
assert.deepEqual(charlie.areas.map((area) => area.slug), ['bossier-city-la', 'greenwood-la', 'blanchard-la', 'keithville-la', 'stonewall-la', 'haughton-la', 'northwest-louisiana'])

const piper = resolveSpecialtyPresentation(
  base('custom-wheels-v1', {
    business: { name: 'Piper Custom Wheels & Suspension, LLC', city: 'Walker', state: 'LA', phone: '+12257263617', address: '9929 Florida Blvd, Walker, LA 70785' },
    placeId: 'ChIJQ7W_RADBJoYRNctP7zpli5k',
    googleBusinessProfile: { placeId: 'ChIJQ7W_RADBJoYRNctP7zpli5k', primaryCategory: 'Automotive Repair Shop', rating: 4, reviewCount: 4 },
    services: [
      { name: 'Custom Wheels & Rims', description: '' },
      { name: 'Tire Installation & Packages', description: '' },
      { name: 'Suspension Upgrades', description: '' },
      { name: 'Lift & Leveling Kit Inquiries', description: '' },
      { name: 'Lowering Kit Inquiries', description: '' },
      { name: 'Aftermarket Accessories', description: '' },
      { name: 'Automotive Repair', description: '' },
    ],
    areasServed: ['Walker', 'Denham Springs', 'Livingston', 'Watson', 'Baton Rouge'],
  }),
  specialtyProfileFor('custom-wheels-v1')!,
)
assert.deepEqual(piper.services.map((service) => service.option), ['wheels', 'tires', 'suspension', 'lift', 'lower', 'accessories', 'repair'])
assert.equal(new Set(piper.services.map((service) => service.image)).size, piper.services.length, 'service photos repeat')
assert.deepEqual(piper.modules, ['stance', 'paths', 'gallery', 'reputation'])
assert.equal(piper.rating, 4)
assert.equal(piper.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJQ7W_RADBJoYRNctP7zpli5k')
assert.deepEqual(piper.areas.map((area) => area.slug), ['denham-springs-la', 'livingston-la', 'watson-la', 'baton-rouge-la'])

const tandd = resolveSpecialtyPresentation(
  base('autosports-v1', {
    business: { name: 'T & D Autosports and Audio LLC', city: 'Thibodaux', state: 'LA', phone: '+19857723548', address: '1315 Jefferson St, Thibodaux, LA 70301' },
    placeId: 'ChIJWZ7uqAkVIYYRGTmqPcBNnIg',
    googleBusinessProfile: { placeId: 'ChIJWZ7uqAkVIYYRGTmqPcBNnIg', primaryCategory: 'Automotive Repair Shop' },
    services: [
      { name: 'Aftermarket Body Kit Installation', description: '' },
      { name: 'Aerodynamic Component Installation', description: '' },
      { name: 'Automotive Bodywork', description: '' },
      { name: 'Automotive Paintwork', description: '' },
      { name: 'Vehicle Customization', description: '' },
      { name: 'Custom Automotive Audio Systems', description: '' },
      { name: 'Speaker and Subwoofer Installations', description: '' },
      { name: 'Amplifier and Stereo Upgrades', description: '' },
      { name: 'Custom Lighting Installations', description: '' },
      { name: 'Aftermarket Automotive Accessories', description: '' },
    ],
    areasServed: ['Thibodaux', 'Houma', 'Raceland', 'Gray', 'Schriever', 'Lafourche Parish', 'Terrebonne Parish'],
  }),
  specialtyProfileFor('autosports-v1')!,
)
assert.deepEqual(tandd.services.map((service) => service.option), ['kit', 'aero', 'body', 'paint', 'custom', 'audio', 'speakers', 'audio', 'lighting', 'accessories'])
assert.equal(new Set(tandd.services.map((service) => service.image)).size, tandd.services.length, 'service photos repeat')
assert.deepEqual(tandd.modules, ['customize', 'paths', 'gallery', 'reputation'])
assert.equal(tandd.rating, undefined)
assert.equal(tandd.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJWZ7uqAkVIYYRGTmqPcBNnIg')
assert.deepEqual(tandd.areas.map((area) => area.slug), ['houma-la', 'raceland-la', 'gray-la', 'schriever-la', 'lafourche-parish-la', 'terrebonne-parish-la'])

const fussell = resolveSpecialtyPresentation(
  base('ag-equipment-v1', {
    business: { name: 'Fussell Large Ag LLC', city: 'Newellton', state: 'LA', phone: '+13185355390', address: '812 Verona St, Newellton, LA 71357', email: 'fusselllargeag@icloud.com' },
    placeId: 'ChIJV0oEyT41L4YR_1i-cQJK084',
    googleBusinessProfile: { placeId: 'ChIJV0oEyT41L4YR_1i-cQJK084', primaryCategory: 'Mechanic' },
    services: [
      { name: 'Agricultural Equipment Repair', description: '' },
      { name: 'Tractor Diagnostics and Repair', description: '' },
      { name: 'Farm Machinery Maintenance', description: '' },
      { name: 'Heavy Equipment Mechanical Repairs', description: '' },
      { name: 'Diesel Engine Diagnostics', description: '' },
      { name: 'Hydraulic System Troubleshooting', description: '' },
      { name: 'Preventive Equipment Maintenance', description: '' },
      { name: 'Farm Equipment Breakdown Assistance', description: '' },
    ],
    areasServed: ['Newellton', 'St Joseph', 'Waterproof', 'Tallulah', 'Tensas Parish', 'Northeast Louisiana'],
  }),
  specialtyProfileFor('ag-equipment-v1')!,
)
assert.deepEqual(fussell.services.map((service) => service.option), ['repair', 'tractor', 'maintenance', 'heavy', 'diesel', 'hydraulic', 'maintenance', 'breakdown'])
assert.equal(new Set(fussell.services.map((service) => service.image)).size, fussell.services.length, 'service photos repeat')
assert.deepEqual(fussell.modules, ['field-check', 'paths', 'gallery'])
assert.equal(fussell.rating, undefined)
assert.equal(fussell.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJV0oEyT41L4YR_1i-cQJK084')
assert.deepEqual(fussell.areas.map((area) => area.slug), ['st-joseph-la', 'waterproof-la', 'tallulah-la', 'tensas-parish-la', 'northeast-louisiana'])

const northShore = resolveSpecialtyPresentation(
  base('auto-dealer-v1', {
    business: { name: 'North Shore Wholesale', city: 'Covington', state: 'LA', phone: '+15042344458', address: 'Covington, LA 70433' },
    placeId: 'ChIJ1druE5RcJ4YR2U5TBBXnTk4',
    googleBusinessProfile: { placeId: 'ChIJ1druE5RcJ4YR2U5TBBXnTk4', primaryCategory: 'Used car dealer' },
    services: [
      { name: 'Used Vehicle Sales', description: '' },
      { name: 'Commercial Truck Sales', description: '' },
      { name: 'Automotive Brokerage', description: '' },
      { name: 'General Automotive Repair', description: '' },
      { name: 'Automotive Electrical Services', description: '' },
      { name: 'Vehicle Tune-ups', description: '' },
    ],
    areasServed: ['Covington', 'Mandeville', 'Madisonville', 'Abita Springs', 'Hammond', 'Slidell', 'Southeastern Louisiana'],
  }),
  specialtyProfileFor('auto-dealer-v1')!,
)
assert.deepEqual(northShore.services.map((service) => service.option), ['vehicle', 'truck', 'broker', 'repair', 'electrical', 'tune'])
assert.equal(new Set(northShore.services.map((service) => service.image)).size, northShore.services.length, 'service photos repeat')
assert.deepEqual(northShore.modules, ['inventory', 'paths', 'gallery'])
assert.equal(northShore.rating, undefined)
assert.equal(northShore.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJ1druE5RcJ4YR2U5TBBXnTk4')
assert.equal(northShore.mapEmbedQuery, encodeURIComponent('place_id:ChIJ1druE5RcJ4YR2U5TBBXnTk4'))
assert.match(northShore.directionsUrl, /destination_place_id=ChIJ1druE5RcJ4YR2U5TBBXnTk4/)
assert.deepEqual(northShore.areas.map((area) => area.slug), ['mandeville-la', 'madisonville-la', 'abita-springs-la', 'hammond-la', 'slidell-la', 'southeastern-louisiana'])
assert.equal(specialtyProfileFor('auto-dealer-v1')?.inventory?.items.length, 5)

const vinceEd = resolveSpecialtyPresentation(
  base('machine-shop-v1', {
    business: { name: 'Vince Ed Automotive Repair Service', city: 'Bastrop', state: 'LA', phone: '+13184990638', address: '1104 Edmonds Ave, Bastrop, LA 71220' },
    placeId: 'ChIJ3YAnY_phLoYRhqv_r9_SVlA',
    googleBusinessProfile: { placeId: 'ChIJ3YAnY_phLoYRhqv_r9_SVlA', primaryCategory: 'Machine shop', rating: 5, reviewCount: 4 },
    services: [
      { name: 'General Automotive Repair', description: '' },
      { name: 'Engine Diagnostics and Repair', description: '' },
      { name: 'Engine Rebuilding', description: '' },
      { name: 'Automotive Machine Shop Services', description: '' },
      { name: 'Transmission Diagnostics and Repair', description: '' },
      { name: 'Brake Repair and Replacement', description: '' },
      { name: 'Automotive Air Conditioning Repair', description: '' },
      { name: 'Oil Changes and Preventive Maintenance', description: '' },
      { name: 'Mechanical Troubleshooting', description: '' },
    ],
    areasServed: ['Bastrop', 'Monroe', 'Sterlington', 'Collinston', 'Mer Rouge', 'Oak Ridge', 'Morehouse Parish'],
  }),
  specialtyProfileFor('machine-shop-v1')!,
)
assert.deepEqual(vinceEd.services.map((service) => service.option), ['repair', 'engine', 'rebuild', 'machine', 'transmission', 'brakes', 'ac', 'maintenance', 'diagnose'])
assert.equal(new Set(vinceEd.services.map((service) => service.image)).size, vinceEd.services.length, 'service photos repeat')
assert.deepEqual(vinceEd.modules, ['engine-check', 'paths', 'gallery', 'reputation'])
assert.equal(vinceEd.rating, 5)
assert.equal(vinceEd.reviewCount, 4)
assert.equal(vinceEd.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJ3YAnY_phLoYRhqv_r9_SVlA')
assert.equal(vinceEd.mapEmbedQuery, encodeURIComponent('place_id:ChIJ3YAnY_phLoYRhqv_r9_SVlA'))
assert.match(vinceEd.directionsUrl, /destination_place_id=ChIJ3YAnY_phLoYRhqv_r9_SVlA/)
assert.deepEqual(vinceEd.areas.map((area) => area.slug), ['monroe-la', 'sterlington-la', 'collinston-la', 'mer-rouge-la', 'oak-ridge-la', 'morehouse-parish-la'])
assert.equal(specialtyProfileFor('machine-shop-v1')?.services.some((service) => /cylinder head|block machining|overhaul/i.test(service.blurb)), false)

const hawgFarm = resolveSpecialtyPresentation(
  base('hawg-farm-v1', {
    business: { name: "Wild Child's Hawg Farm", city: 'Franklinton', state: 'LA', phone: '+19856351127', address: '50260 LA-1072, Franklinton, LA 70438' },
    placeId: 'ChIJx8ChXxt9J4YR7_ZE1znc7B0',
    hours: 'Workshop restoration is underway. Call for reopening updates.',
    googleBusinessProfile: { placeId: 'ChIJx8ChXxt9J4YR7_ZE1znc7B0', primaryCategory: 'Mechanic' },
    offer: { shortText: 'Send an inquiry for reopening updates', badge: 'Preparing to reopen' },
    services: [
      { name: 'General Automotive Repairs', description: '' },
      { name: 'Motorcycle Repairs and Parts', description: '' },
      { name: 'ATV and Four-Wheeler Repairs', description: '' },
      { name: 'Automotive Machining Inquiries', description: '' },
      { name: 'Automotive and Truck Replacement Parts', description: '' },
      { name: 'Used Automotive Parts', description: '' },
      { name: 'Used Tires', description: '' },
      { name: 'Used Vehicle Sales and Inquiries', description: '' },
    ],
    areasServed: ['Franklinton', 'Bogalusa', 'Enon', 'Mount Hermon', 'Washington Parish'],
  }),
  specialtyProfileFor('hawg-farm-v1')!,
)
assert.deepEqual(hawgFarm.services.map((service) => service.option), ['repair', 'motorcycle', 'atv', 'machine', 'parts', 'parts', 'tires', 'vehicle'])
assert.equal(new Set(hawgFarm.services.map((service) => service.image)).size, hawgFarm.services.length, 'service photos repeat')
assert.deepEqual(hawgFarm.modules, ['paths', 'gallery'])
assert.equal(hawgFarm.rating, undefined)
assert.equal(hawgFarm.hours, null)
assert.equal(hawgFarm.badge, 'Preparing to reopen')
assert.equal(hawgFarm.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJx8ChXxt9J4YR7_ZE1znc7B0')
assert.equal(hawgFarm.mapEmbedQuery, encodeURIComponent('place_id:ChIJx8ChXxt9J4YR7_ZE1znc7B0'))
assert.match(hawgFarm.directionsUrl, /destination_place_id=ChIJx8ChXxt9J4YR7_ZE1znc7B0/)
assert.deepEqual(hawgFarm.areas.map((area) => area.slug), ['bogalusa-la', 'enon-la', 'mount-hermon-la', 'washington-parish'])
assert.equal(specialtyProfileFor('hawg-farm-v1')?.copy.showUnratedStars, false)
assert.equal(specialtyProfileFor('hawg-farm-v1')?.theme.brand, '#D2652A')
assert.match(specialtyProfileFor('hawg-farm-v1')?.quote.subtitle || '', /workshop is being restored/)
assert.equal(/appointment|book a repair|accepting/i.test(JSON.stringify(specialtyProfileFor('hawg-farm-v1')?.quote) + JSON.stringify(specialtyProfileFor('hawg-farm-v1')?.quickMatch) + JSON.stringify(specialtyProfileFor('hawg-farm-v1')?.hero)), false)

const gremillion = resolveSpecialtyPresentation(
  base('gremillion-v1', {
    business: { name: 'Gremillion Auto & Metal Fabrications', city: 'Mansura', state: 'LA', phone: '+13187172607', address: '427 Tcoons Rd, Mansura, LA 71350' },
    placeId: 'ChIJd_YtiWYXJYYRjFMirwTk8yc',
    hours: 'Monday 10 AM–6 PM, Tuesday 10 AM–6 PM, Wednesday 10 AM–6 PM, Thursday 10 AM–6 PM, Friday 10:30 AM–1 PM, Saturday Closed, Sunday Closed',
    googleBusinessProfile: { placeId: 'ChIJd_YtiWYXJYYRjFMirwTk8yc', primaryCategory: 'Automotive Repair Shop', rating: 5, reviewCount: 1 },
    offer: { shortText: 'Request a quote for automotive repair or custom metal fabrication', badge: 'Repair · Fabrication' },
    hero: { headline: 'REPAIRED. FABRICATED. BUILT RIGHT.', subheadline: 'Automotive repair and custom metal fabrication in Mansura, Louisiana.' },
    services: [
      { name: 'General Mechanical Repairs', description: '' },
      { name: 'Vehicle Troubleshooting and Diagnostic Inquiries', description: '' },
      { name: 'Automotive Component Repair', description: '' },
      { name: 'Maintenance Inquiries', description: '' },
      { name: 'Custom Automotive Project Inquiries', description: '' },
      { name: 'Custom Metalwork Inquiries', description: '' },
      { name: 'Welding Project Inquiries', description: '' },
      { name: 'Brackets, Mounts and Custom Components', description: '' },
      { name: 'Metal Component Repairs', description: '' },
      { name: 'Project-Specific Fabrication Requests', description: '' },
    ],
    areasServed: ['Mansura', 'Marksville', 'Hessmer', 'Cottonport', 'Bunkie', 'Simmesport', 'Avoyelles Parish'],
  }),
  specialtyProfileFor('gremillion-v1')!,
)
assert.equal(gremillion.headline, 'REPAIRED. FABRICATED. BUILT RIGHT.')
assert.equal(gremillion.subheadline, 'Automotive repair and custom metal fabrication in Mansura, Louisiana.')
assert.deepEqual(gremillion.services.map((service) => service.key), ['repair', 'diagnose', 'component', 'maintenance', 'custom-auto', 'metalwork', 'welding', 'brackets', 'metal-repair', 'project'])
assert.deepEqual(gremillion.services.map((service) => service.option), ['automotive', 'automotive', 'automotive', 'automotive', 'automotive', 'fabrication', 'fabrication', 'fabrication', 'fabrication', 'fabrication'])
assert.equal(new Set(gremillion.services.map((service) => service.image)).size, gremillion.services.length, 'service photos repeat')
assert.deepEqual(gremillion.modules, ['paths', 'gallery'])
assert.equal(gremillion.rating, 5)
assert.equal(gremillion.reviewCount, 1)
assert.equal(gremillion.hours?.length, 7)
assert.equal(gremillion.hours?.find((row) => row.label === 'Friday')?.hours, '10:30 AM – 1 PM')
assert.equal(gremillion.badge, 'Repair · Fabrication')
assert.equal(gremillion.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJd_YtiWYXJYYRjFMirwTk8yc')
assert.equal(gremillion.mapEmbedQuery, encodeURIComponent('place_id:ChIJd_YtiWYXJYYRjFMirwTk8yc'))
assert.match(gremillion.directionsUrl, /destination_place_id=ChIJd_YtiWYXJYYRjFMirwTk8yc/)
assert.deepEqual(gremillion.areas.map((area) => area.slug), ['marksville-la', 'hessmer-la', 'cottonport-la', 'bunkie-la', 'simmesport-la', 'avoyelles-parish-la'])
assert.equal(specialtyProfileFor('gremillion-v1')?.theme.brand, '#E97124')
assert.equal(specialtyProfileFor('gremillion-v1')?.hero.primaryCta, 'Request a Quote')
assert.equal(specialtyProfileFor('gremillion-v1')?.hero.secondaryCta, 'Call the Shop')
assert.equal(specialtyProfileFor('gremillion-v1')?.quote.photoLabels?.fabrication, 'Add a reference image or sketch (optional)')
assert.deepEqual(specialtyProfileFor('gremillion-v1')?.gallery?.filters, ['All', 'Automotive', 'Welding', 'Fabrication', 'Components'])
assert.equal(/guaranteed|certified|warranty/i.test(JSON.stringify(specialtyProfileFor('gremillion-v1')?.services) + JSON.stringify(specialtyProfileFor('gremillion-v1')?.quote)), false)

const doctors = resolveSpecialtyPresentation(
  base('doctors-collision-v1', {
    business: { name: 'Doctors Collision', city: 'Shreveport', state: 'LA', phone: '+13185192825', address: '6255 Greenwood Rd, Shreveport, LA 71119' },
    placeId: 'ChIJgzw1LXrRNoYRvYz9yrQ-nlQ',
    googleBusinessProfile: { placeId: 'ChIJgzw1LXrRNoYRvYz9yrQ-nlQ', primaryCategory: 'Automotive Repair Shop' },
    offer: { shortText: 'Request a collision estimate with photos of the damage', badge: 'Collision estimates' },
    hero: { headline: 'ACCIDENT DAMAGE. RESTORED.', subheadline: 'Collision repair, bodywork and paint restoration in Shreveport, Louisiana.' },
    services: [
      { name: 'Automotive Collision Repair', description: '' },
      { name: 'Auto Body Repair', description: '' },
      { name: 'Automotive Painting and Refinishing', description: '' },
      { name: 'Dent and Scratch Repair', description: '' },
      { name: 'Bumper Repair and Replacement', description: '' },
      { name: 'Exterior Vehicle Restoration', description: '' },
      { name: 'Accident Damage Assessment', description: '' },
      { name: 'General Automotive Repair Inquiries', description: '' },
    ],
    areasServed: ['Shreveport', 'Greenwood', 'Bossier City', 'Blanchard', 'Keithville'],
  }),
  specialtyProfileFor('doctors-collision-v1')!,
)
assert.equal(doctors.headline, 'ACCIDENT DAMAGE. RESTORED.')
assert.deepEqual(doctors.services.map((service) => service.key), ['collision', 'body', 'paint', 'dent', 'bumper', 'restore', 'assessment', 'general'])
assert.equal(new Set(doctors.services.map((service) => service.image)).size, doctors.services.length, 'service photos repeat')
assert.deepEqual(doctors.modules, ['panel-selector', 'before-after', 'paint', 'gallery'])
assert.equal(doctors.rating, undefined)
assert.equal(doctors.hours, null)
assert.equal(doctors.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJgzw1LXrRNoYRvYz9yrQ-nlQ')
assert.equal(doctors.mapEmbedQuery, encodeURIComponent('place_id:ChIJgzw1LXrRNoYRvYz9yrQ-nlQ'))
assert.match(doctors.directionsUrl, /destination_place_id=ChIJgzw1LXrRNoYRvYz9yrQ-nlQ/)
assert.deepEqual(doctors.areas.map((area) => area.slug), ['greenwood-la', 'bossier-city-la', 'blanchard-la', 'keithville-la'])
assert.equal(specialtyProfileFor('doctors-collision-v1')?.quote.fields.some((field) => field.type === 'panels'), true)
assert.equal(specialtyProfileFor('doctors-collision-v1')?.modules.includes('insurance'), false)
assert.equal(/insurance|warranty|certified/i.test(JSON.stringify({ quote: specialtyProfileFor('doctors-collision-v1')?.quote, copy: specialtyProfileFor('doctors-collision-v1')?.copy, services: specialtyProfileFor('doctors-collision-v1')?.services, panels: specialtyProfileFor('doctors-collision-v1')?.panels, paint: specialtyProfileFor('doctors-collision-v1')?.paint })), false)

const twoL = resolveSpecialtyPresentation(
  base('2l-motorsports-v1', {
    business: { name: '2L Motorsports', city: 'Shattuck', state: 'OK', phone: '+15808510551', address: '8751 OK-15, Shattuck, OK 73858' },
    placeId: 'ChIJW5yncCX_qIcRMZvinFixw1U',
    googleBusinessProfile: { placeId: 'ChIJW5yncCX_qIcRMZvinFixw1U', primaryCategory: 'ATV repair shop' },
    offer: { shortText: 'Send the machine details and the problem for a service request', badge: 'Service requests' },
    hero: { headline: 'Keep Your Machine Ready for the Next Ride.', subheadline: 'ATV and off-road vehicle repair in Shattuck, Oklahoma.' },
    services: [
      { name: 'ATV Repair and Maintenance', description: '' },
      { name: 'UTV and Side-by-Side Repair', description: '' },
      { name: 'Engine Diagnostics and Troubleshooting', description: '' },
      { name: 'Electrical System Repairs', description: '' },
      { name: 'Suspension and Drivetrain Repairs', description: '' },
      { name: 'Preventive Maintenance', description: '' },
      { name: 'Off-Road Performance Upgrades', description: '' },
      { name: 'Parts and Accessory Installation', description: '' },
    ],
    areasServed: ['Shattuck', 'Gage', 'Arnett', 'Woodward', 'Vici', 'Laverne', 'Fargo'],
  }),
  specialtyProfileFor('2l-motorsports-v1')!,
)
assert.equal(twoL.headline, 'Keep Your Machine Ready for the Next Ride.')
assert.deepEqual(twoL.services.map((service) => service.key), ['atv', 'utv', 'diagnose', 'electrical', 'drivetrain', 'maintenance', 'performance', 'parts'])
assert.equal(new Set(twoL.services.map((service) => service.image)).size, twoL.services.length, 'service photos repeat')
assert.deepEqual(twoL.modules, ['atv-check', 'paths', 'gallery'])
assert.equal(specialtyProfileFor('2l-motorsports-v1')?.atvCheck?.systems.length, 5)
assert.equal(twoL.rating, undefined)
assert.equal(twoL.hours, null)
assert.equal(twoL.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJW5yncCX_qIcRMZvinFixw1U')
assert.equal(twoL.mapEmbedQuery, encodeURIComponent('place_id:ChIJW5yncCX_qIcRMZvinFixw1U'))
assert.match(twoL.directionsUrl, /destination_place_id=ChIJW5yncCX_qIcRMZvinFixw1U/)
assert.deepEqual(twoL.areas.map((area) => area.slug), ['gage-ok', 'arnett-ok', 'woodward-ok', 'vici-ok', 'laverne-ok', 'fargo-ok'])
assert.equal(specialtyProfileFor('2l-motorsports-v1')?.quote.fields.some((field) => field.key === 'vehicle' && field.type === 'chips'), true)
assert.equal(specialtyProfileFor('2l-motorsports-v1')?.quote.fields.some((field) => field.key === 'notes'), true)
assert.equal(specialtyProfileFor('2l-motorsports-v1')?.hero.secondaryHref, 'call')
assert.equal(/warranty|certified|dealer|financ/i.test(JSON.stringify({ quote: specialtyProfileFor('2l-motorsports-v1')?.quote, copy: specialtyProfileFor('2l-motorsports-v1')?.copy, services: specialtyProfileFor('2l-motorsports-v1')?.services, paths: specialtyProfileFor('2l-motorsports-v1')?.paths, gallery: specialtyProfileFor('2l-motorsports-v1')?.gallery, atvCheck: specialtyProfileFor('2l-motorsports-v1')?.atvCheck })), false)

const discountHub = resolveSpecialtyPresentation(
  base('discount-auto-hub-v1', {
    business: { name: 'Discount Auto Hub', city: 'Tulsa', state: 'OK', phone: '+19188196114', address: '2700 N Madison Ave, Tulsa, OK 74106' },
    placeId: 'ChIJiQeiFbHttocRgtuY9tM9NhM',
    hours: 'Monday: 8 AM – 6:30 PM, Tuesday: 8 AM – 6:30 PM, Wednesday: 8 AM – 6:30 PM, Thursday: 8 AM – 6:30 PM, Friday: 8 AM – 6:30 PM, Saturday: 9 AM – 3 PM, Sunday: Closed',
    googleBusinessProfile: { placeId: 'ChIJiQeiFbHttocRgtuY9tM9NhM', primaryCategory: 'Auto body shop' },
    offer: { shortText: 'Send the vehicle details, a damage description and photographs for a repair estimate', badge: 'Repair estimates' },
    hero: { headline: 'Restore Your Ride. Get Back on the Road.', subheadline: 'Auto body repair for local drivers in North Tulsa, Oklahoma.' },
    services: [
      { name: 'Auto body repair', description: '' },
      { name: 'Collision damage repairs', description: '' },
      { name: 'Dent and scratch repair', description: '' },
      { name: 'Automotive painting and refinishing', description: '' },
      { name: 'Bumper and fender repair', description: '' },
      { name: 'Body panel replacement', description: '' },
      { name: 'Cosmetic vehicle restoration', description: '' },
      { name: 'Automotive replacement parts inquiries', description: '' },
    ],
    areasServed: ['Tulsa', 'North Tulsa', 'Owasso', 'Sand Springs', 'Broken Arrow'],
  }),
  specialtyProfileFor('discount-auto-hub-v1')!,
)
assert.equal(discountHub.headline, 'Restore Your Ride. Get Back on the Road.')
assert.deepEqual(discountHub.services.map((service) => service.key), ['body', 'collision', 'dent', 'paint', 'bumper', 'panel', 'restore', 'parts'])
assert.equal(new Set(discountHub.services.map((service) => service.image)).size, discountHub.services.length, 'service photos repeat')
assert.deepEqual(discountHub.modules, ['panel-selector', 'body-map', 'before-after', 'paths', 'paint', 'gallery'])
assert.equal(specialtyProfileFor('discount-auto-hub-v1')?.bodyMap?.zones.length, 4)
assert.equal(discountHub.rating, undefined)
assert.equal(discountHub.hours?.length, 7)
assert.equal(discountHub.hours?.find((row) => row.label === 'Saturday')?.hours, '9 AM – 3 PM')
assert.equal(discountHub.hours?.find((row) => row.label === 'Sunday')?.hours, 'Closed')
assert.equal(discountHub.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJiQeiFbHttocRgtuY9tM9NhM')
assert.equal(discountHub.mapEmbedQuery, encodeURIComponent('place_id:ChIJiQeiFbHttocRgtuY9tM9NhM'))
assert.match(discountHub.directionsUrl, /destination_place_id=ChIJiQeiFbHttocRgtuY9tM9NhM/)
assert.deepEqual(discountHub.areas.map((area) => area.slug), ['north-tulsa-ok', 'owasso-ok', 'sand-springs-ok', 'broken-arrow-ok'])
assert.equal(specialtyProfileFor('discount-auto-hub-v1')?.quote.fields.some((field) => field.type === 'panels'), true)
assert.equal(specialtyProfileFor('discount-auto-hub-v1')?.quote.photo, true)
assert.equal(specialtyProfileFor('discount-auto-hub-v1')?.hero.secondaryHref, 'call')
assert.equal(specialtyProfileFor('discount-auto-hub-v1')?.modules.includes('insurance'), false)
assert.equal(/insurance|warranty|certified/i.test(JSON.stringify({ quote: specialtyProfileFor('discount-auto-hub-v1')?.quote, copy: specialtyProfileFor('discount-auto-hub-v1')?.copy, services: specialtyProfileFor('discount-auto-hub-v1')?.services, panels: specialtyProfileFor('discount-auto-hub-v1')?.panels, paint: specialtyProfileFor('discount-auto-hub-v1')?.paint, bodyMap: specialtyProfileFor('discount-auto-hub-v1')?.bodyMap, paths: specialtyProfileFor('discount-auto-hub-v1')?.paths })), false)

const straightshooters = resolveSpecialtyPresentation(
  base('straightshooters-v1', {
    business: { name: 'Straightshooters Mobile Mechanic', city: 'Tuttle', state: 'OK', phone: '+19285330889', address: '5455 Mac Rd, Tuttle, OK 73089' },
    placeId: 'ChIJTZ_eCrJ1socROCrWLX0iSNw',
    googleBusinessProfile: { placeId: 'ChIJTZ_eCrJ1socROCrWLX0iSNw', primaryCategory: 'Auto repair shop' },
    offer: { shortText: 'Send the vehicle details, the symptom and where it is parked', badge: 'Mobile service' },
    hero: { headline: 'No Runaround. Just Straightforward Auto Repair.', subheadline: 'Professional mobile mechanic services that come to you in Tuttle, Oklahoma.' },
    services: [
      { name: 'Mobile automotive repairs', description: '' },
      { name: 'Engine diagnostics', description: '' },
      { name: 'Brake repairs', description: '' },
      { name: 'Battery, starter and alternator replacement', description: '' },
      { name: 'Electrical troubleshooting', description: '' },
      { name: 'Vehicle maintenance', description: '' },
      { name: 'Cooling system repairs', description: '' },
      { name: 'No-start diagnostics', description: '' },
    ],
    areasServed: ['Tuttle', 'Newcastle', 'Blanchard', 'Chickasha', 'Mustang', 'Amber'],
    features: { mobileService: true, insuranceHelp: false, showReviews: true, enableChat: true },
  }),
  specialtyProfileFor('straightshooters-v1')!,
)
assert.equal(straightshooters.headline, 'No Runaround. Just Straightforward Auto Repair.')
assert.deepEqual(straightshooters.services.map((service) => service.key), ['mobile', 'diagnose', 'brakes', 'battery', 'electrical', 'maintenance', 'cooling', 'nostart'])
assert.equal(new Set(straightshooters.services.map((service) => service.image)).size, straightshooters.services.length, 'service photos repeat')
assert.deepEqual(straightshooters.modules, ['mobile-check', 'paths', 'mobile', 'coverage', 'gallery'])
assert.equal(specialtyProfileFor('straightshooters-v1')?.mobileCheck?.systems.length, 5)
assert.equal(straightshooters.rating, undefined)
assert.equal(straightshooters.hours, null)
assert.equal(straightshooters.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJTZ_eCrJ1socROCrWLX0iSNw')
assert.deepEqual(straightshooters.areas.map((area) => area.slug), ['newcastle-ok', 'blanchard-ok', 'chickasha-ok', 'mustang-ok', 'amber-ok'])
assert.equal(specialtyProfileFor('straightshooters-v1')?.hero.secondaryHref, 'call')
assert.equal(specialtyProfileFor('straightshooters-v1')?.quote.fields.some((field) => field.key === 'location' && field.type === 'geo'), true)
assert.equal(/24\s*\/\s*7|warranty|certified|5-star/i.test(JSON.stringify({ quote: specialtyProfileFor('straightshooters-v1')?.quote, copy: specialtyProfileFor('straightshooters-v1')?.copy, services: specialtyProfileFor('straightshooters-v1')?.services, mobileCheck: specialtyProfileFor('straightshooters-v1')?.mobileCheck, paths: specialtyProfileFor('straightshooters-v1')?.paths, gallery: specialtyProfileFor('straightshooters-v1')?.gallery })), false)

const totally = resolveSpecialtyPresentation(
  base('auto-repair-v1', {
    business: { name: 'Totally Automotive', city: 'Coyle', state: 'OK', phone: '+14054711518', address: '9609 Coyle Rd, Coyle, OK 73027' },
    placeId: 'ChIJpdNQ_T6ZsYcRgqaUXWRWOo8',
    googleBusinessProfile: { placeId: 'ChIJpdNQ_T6ZsYcRgqaUXWRWOo8', primaryCategory: 'Auto repair shop' },
    offer: { shortText: 'Send the year, make, model and a description of the problem', badge: 'Local auto repair' },
    hero: { headline: 'Local Auto Repair in Coyle.', subheadline: 'Approachable automotive repair and maintenance for drivers in Coyle and nearby communities. Call, get directions, or send the year, make, model and what the vehicle is doing.' },
    services: [
      { name: 'General Automotive Repair', description: '' },
      { name: 'Vehicle Diagnostics and Troubleshooting', description: '' },
      { name: 'Preventive Maintenance', description: '' },
      { name: 'Brake and Suspension Concerns', description: '' },
      { name: 'Engine and Mechanical Problems', description: '' },
      { name: 'Electrical and Starting Issues', description: '' },
      { name: 'Vehicle Inspection and Repair Inquiries', description: '' },
    ],
    areasServed: ['Coyle', 'Guthrie', 'Langston', 'Mulhall', 'Orlando', 'Stillwater', 'Crescent'],
    features: { mobileService: false, insuranceHelp: false, showReviews: true, enableChat: true },
  }),
  specialtyProfileFor('auto-repair-v1')!,
)
assert.equal(totally.headline, 'Local Auto Repair in Coyle.')
assert.deepEqual(totally.services.map((service) => service.key), ['repair', 'diagnose', 'maintenance', 'brakes', 'engine', 'electrical', 'inspection'])
assert.equal(new Set(totally.services.map((service) => service.image)).size, totally.services.length, 'service photos repeat')
assert.deepEqual(totally.modules, ['mobile-check', 'paths', 'coverage', 'gallery'])
assert.equal(specialtyProfileFor('auto-repair-v1')?.mobileCheck?.systems.length, 5)
assert.equal(totally.rating, undefined)
assert.equal(totally.hours, null)
assert.equal(totally.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJpdNQ_T6ZsYcRgqaUXWRWOo8')
assert.match(totally.directionsUrl, /destination_place_id=ChIJpdNQ_T6ZsYcRgqaUXWRWOo8/)
assert.deepEqual(totally.areas.map((area) => area.slug), ['guthrie-ok', 'langston-ok', 'mulhall-ok', 'orlando-ok', 'stillwater-ok', 'crescent-ok'])
assert.equal(specialtyProfileFor('auto-repair-v1')?.hero.primaryCta, 'Request Auto Repair')
assert.equal(specialtyProfileFor('auto-repair-v1')?.hero.secondaryCta, 'Call Now')
assert.equal(specialtyProfileFor('auto-repair-v1')?.hero.tertiaryCta, 'Get a Quote')
assert.equal(specialtyProfileFor('auto-repair-v1')?.hero.directionsCta, 'Get Directions')
assert.equal(specialtyProfileFor('auto-repair-v1')?.quote.fields.some((field) => field.key === 'year'), true)
assert.equal(specialtyProfileFor('auto-repair-v1')?.quote.fields.some((field) => field.key === 'notes'), true)
assert.equal(checkTemplateFit({ templateId: 'auto-repair-v1', businessName: 'Totally Automotive', gbpCategory: 'Auto repair shop', services: ['General Automotive Repair'] }).issues.length, 0)
assert.equal(/24\s*\/\s*7|warranty|certified|5-star/i.test(JSON.stringify({ quote: specialtyProfileFor('auto-repair-v1')?.quote, copy: specialtyProfileFor('auto-repair-v1')?.copy, services: specialtyProfileFor('auto-repair-v1')?.services, mobileCheck: specialtyProfileFor('auto-repair-v1')?.mobileCheck, paths: specialtyProfileFor('auto-repair-v1')?.paths, gallery: specialtyProfileFor('auto-repair-v1')?.gallery })), false)

const wolfe = resolveSpecialtyPresentation(
  base('wolfe-automotive-v1', {
    business: { name: 'Wolfe Automotive LLC', city: 'Fort Wayne', state: 'IN', phone: '+12604424028', address: '9030 Wheelock Rd, Fort Wayne, IN 46835' },
    placeId: 'ChIJAYOVFhHlFYgRIXj_tcnj1Pk',
    googleBusinessProfile: { placeId: 'ChIJAYOVFhHlFYgRIXj_tcnj1Pk', primaryCategory: 'Automotive Repair Shop' },
    offer: { shortText: 'Send the vehicle details, requested services and photographs for a quote', badge: 'Quote requests' },
    hero: { headline: 'Repair. Refinish. Make it yours.', subheadline: 'Auto repair, auto body repair, custom automotive painting and powder coating in Fort Wayne, Indiana.' },
    services: [
      { name: 'General Automotive Repair and Diagnostics', description: '' },
      { name: 'Auto Body and Collision-Related Repairs', description: '' },
      { name: 'Custom Automotive Painting and Refinishing', description: '' },
      { name: 'Automotive Panel, Hood and Bumper Repairs', description: '' },
      { name: 'Powder Coating for Wheels, Rims and Components', description: '' },
      { name: 'Sandblasting and Surface Preparation', description: '' },
      { name: 'Brake Repairs and Brake Line Replacement', description: '' },
      { name: 'Steering and Suspension Diagnostics', description: '' },
      { name: 'European and Imported Vehicle Repairs', description: '' },
      { name: 'Automotive Customization and Aftermarket Installation', description: '' },
    ],
    areasServed: ['Fort Wayne', 'New Haven', 'Huntertown', 'Leo-Cedarville', 'Grabill', 'Woodburn', 'Auburn'],
    features: { mobileService: false, insuranceHelp: false, showReviews: true, enableChat: true },
  }),
  specialtyProfileFor('wolfe-automotive-v1')!,
)
assert.equal(wolfe.headline, 'Repair. Refinish. Make it yours.')
assert.deepEqual(wolfe.services.map((service) => service.key), ['repair', 'body', 'paint', 'panel', 'powder', 'sandblast', 'brakes', 'suspension', 'european', 'custom'])
assert.equal(new Set(wolfe.services.map((service) => service.image)).size, wolfe.services.length, 'service photos repeat')
assert.deepEqual(wolfe.modules, ['body-map', 'mobile-check', 'panel-selector', 'before-after', 'paths', 'paint', 'coverage', 'gallery'])
assert.equal(specialtyProfileFor('wolfe-automotive-v1')?.paths?.length, 4)
assert.equal(specialtyProfileFor('wolfe-automotive-v1')?.bodyMap?.zones.length, 4)
assert.equal(wolfe.rating, undefined)
assert.equal(wolfe.hours, null)
assert.equal(wolfe.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJAYOVFhHlFYgRIXj_tcnj1Pk')
assert.match(wolfe.directionsUrl, /destination_place_id=ChIJAYOVFhHlFYgRIXj_tcnj1Pk/)
assert.deepEqual(wolfe.areas.map((area) => area.slug), ['new-haven-in', 'huntertown-in', 'leo-cedarville-in', 'grabill-in', 'woodburn-in', 'auburn-in'])
assert.equal(specialtyProfileFor('wolfe-automotive-v1')?.hero.primaryCta, 'Request a Quote')
assert.equal(specialtyProfileFor('wolfe-automotive-v1')?.hero.secondaryCta, 'Call Now')
assert.equal(specialtyProfileFor('wolfe-automotive-v1')?.hero.tertiaryCta, 'Discuss Your Project')
assert.equal(specialtyProfileFor('wolfe-automotive-v1')?.quote.fields.some((field) => field.key === 'year'), true)
assert.equal(specialtyProfileFor('wolfe-automotive-v1')?.quote.fields.some((field) => field.key === 'notes'), true)
assert.equal(specialtyProfileFor('wolfe-automotive-v1')?.quote.photo, true)
assert.equal(checkTemplateFit({ templateId: 'wolfe-automotive-v1', businessName: 'Wolfe Automotive LLC', gbpCategory: 'Automotive Repair Shop', services: ['General Automotive Repair and Diagnostics', 'Powder coating'] }).issues.length, 0)
assert.equal(/24\s*\/\s*7|warranty|certified|5-star|insurance/i.test(JSON.stringify({ quote: specialtyProfileFor('wolfe-automotive-v1')?.quote, copy: specialtyProfileFor('wolfe-automotive-v1')?.copy, services: specialtyProfileFor('wolfe-automotive-v1')?.services, mobileCheck: specialtyProfileFor('wolfe-automotive-v1')?.mobileCheck, bodyMap: specialtyProfileFor('wolfe-automotive-v1')?.bodyMap, paths: specialtyProfileFor('wolfe-automotive-v1')?.paths, gallery: specialtyProfileFor('wolfe-automotive-v1')?.gallery })), false)

const jrTires = resolveSpecialtyPresentation(
  base('jr-tires-v1', {
    business: { name: 'JR Tires & Mobile Truck And Trailer Repair', city: 'Childress', state: 'TX', phone: '+18064020938', email: 'jrh600@yahoo.com', address: '601 Ave F NE, Childress, TX 79201' },
    placeId: 'ChIJTZ8C4snBqocRBdDiT560vYA',
    hours: 'Monday–Sunday Open 24 hours',
    googleBusinessProfile: { placeId: 'ChIJTZ8C4snBqocRBdDiT560vYA', primaryCategory: 'Truck repair shop' },
    offer: { shortText: 'Call with the vehicle type, location and a description of the problem', badge: '24/7 roadside help' },
    hero: { headline: 'Broke down near Childress? Call now.', subheadline: '24/7 mobile truck repair, roadside tire repair, diesel mechanics and trailer repair around Childress, Texas.' },
    services: [
      { name: '24/7 Emergency Roadside Assistance', description: '' },
      { name: 'Mobile Truck and Semi-Truck Repair', description: '' },
      { name: 'Mobile Trailer Repair', description: '' },
      { name: 'Diesel Engine Diagnostics and Mechanical Repairs', description: '' },
      { name: 'Roadside Tire Changes and Blowout Assistance', description: '' },
      { name: 'Used Tires and Replacement Tire Services', description: '' },
      { name: 'Truck and Trailer Brake Repair', description: '' },
      { name: 'Transmission Services', description: '' },
      { name: 'Battery, Jump Start, Fuel Delivery and Lockout Assistance', description: '' },
      { name: 'Maintenance, Exhaust, AC and On-Site Mechanical Assistance', description: '' },
    ],
    areasServed: ['Childress', 'Memphis', 'Clarendon', 'Wellington', 'Quanah', 'Paducah', 'Shamrock'],
    features: { mobileService: true, insuranceHelp: false, showReviews: true, enableChat: true },
  }),
  specialtyProfileFor('jr-tires-v1')!,
)
assert.equal(jrTires.headline, 'Broke down near Childress? Call now.')
assert.deepEqual(jrTires.services.map((service) => service.key), ['roadside', 'truck', 'trailer', 'diesel', 'blowout', 'tires', 'brakes', 'transmission', 'support', 'onsite'])
assert.equal(new Set(jrTires.services.map((service) => service.image)).size, jrTires.services.length, 'service photos repeat')
assert.deepEqual(jrTires.modules, ['truck-check', 'dispatch', 'fleet', 'coverage', 'gallery'])
assert.equal(specialtyProfileFor('jr-tires-v1')?.truckCheck?.systems.length, 5)
assert.equal(specialtyProfileFor('jr-tires-v1')?.truckCheck?.cta, 'Send this truck check')
assert.equal(jrTires.open24, true)
assert.equal(jrTires.rating, undefined)
assert.equal(jrTires.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJTZ8C4snBqocRBdDiT560vYA')
assert.equal(jrTires.mapEmbedQuery, encodeURIComponent('601 Ave F NE, Childress, TX 79201'))
assert.match(jrTires.directionsUrl, /destination_place_id=ChIJTZ8C4snBqocRBdDiT560vYA/)
assert.deepEqual(jrTires.areas.map((area) => area.slug), ['memphis-tx', 'clarendon-tx', 'wellington-tx', 'quanah-tx', 'paducah-tx', 'shamrock-tx'])
assert.equal(specialtyProfileFor('jr-tires-v1')?.emergency?.callCta, 'Call for Roadside Assistance')
assert.equal(specialtyProfileFor('jr-tires-v1')?.emergency?.requestCta, 'Request Mobile Repair')
assert.equal(specialtyProfileFor('jr-tires-v1')?.emergency?.secondaryCta, 'Get a Quote')
assert.equal(specialtyProfileFor('jr-tires-v1')?.quote.fields.some((field) => field.key === 'location' && field.type === 'geo'), true)
assert.equal(specialtyProfileFor('jr-tires-v1')?.quote.fields.some((field) => field.key === 'vehicle'), true)
assert.equal(specialtyProfileFor('jr-tires-v1')?.quote.fields.some((field) => field.key === 'notes'), true)
assert.equal(checkTemplateFit({ templateId: 'jr-tires-v1', businessName: 'JR Tires & Mobile Truck And Trailer Repair', gbpCategory: 'Truck repair shop', services: ['24/7 Emergency Roadside Assistance'] }).issues.length, 0)
assert.equal(family('J&R Diesel', 'Transmission shop', ['Transmission repair']), 'jr-diesel')
assert.equal(family('Roadside Rescue Crew LLC', 'Diesel engine repair service', ['24/7 Emergency Roadside Assistance']), 'roadside')

const rrMobile = resolveSpecialtyPresentation(
  base('rr-mobile-truck-v1', {
    business: { name: 'R&R Mobile Truck Service', city: 'Okarche', state: 'OK', phone: '+14052993498', address: '323 Kansas Ave, Okarche, OK 73762' },
    placeId: 'ChIJXWt9s_MJrocRFjORYv7qkfc',
    hours: 'Listed hours: 24/7',
    googleBusinessProfile: { placeId: 'ChIJXWt9s_MJrocRFjORYv7qkfc', primaryCategory: 'Truck repair shop' },
    offer: { shortText: 'Call with the vehicle type, location and a description of the fault', badge: 'Listed 24/7' },
    hero: { headline: 'Truck down near Okarche? Call now.', subheadline: 'Mobile truck repair, diesel mechanical assistance and roadside breakdown support around Okarche, Oklahoma. The crew comes to the vehicle.' },
    branding: { logoUrl: '/brands/rr-mobile-truck-logo.png', logoAlt: 'R&R Mobile Truck Service' },
    services: [
      { name: 'Mobile Truck Repair', description: '' },
      { name: 'Mobile Diesel Mechanic Services', description: '' },
      { name: 'Roadside Breakdown Assistance', description: '' },
      { name: 'On-Site Mechanical Troubleshooting', description: '' },
      { name: 'Commercial Vehicle Repair Inquiries', description: '' },
      { name: 'Fleet and Owner-Operator Maintenance Inquiries', description: '' },
      { name: 'Engine Diagnostic Inquiries', description: '' },
      { name: 'Electrical and Starting Inquiries', description: '' },
      { name: 'Brake and Air System Inquiries', description: '' },
      { name: 'Cooling and Preventive Maintenance Inquiries', description: '' },
    ],
    areasServed: ['Okarche', 'El Reno', 'Kingfisher', 'Calumet', 'Piedmont', 'Yukon', 'Geary'],
    features: { mobileService: true, insuranceHelp: false, showReviews: true, enableChat: true },
  }),
  specialtyProfileFor('rr-mobile-truck-v1')!,
)
assert.equal(rrMobile.headline, 'Truck down near Okarche? Call now.')
assert.deepEqual(rrMobile.services.map((service) => service.key), ['truck', 'diesel', 'roadside', 'onsite', 'commercial', 'fleet', 'diagnostic', 'electrical', 'brakes', 'cooling'])
assert.equal(new Set(rrMobile.services.map((service) => service.image)).size, rrMobile.services.length, 'service photos repeat')
assert.deepEqual(rrMobile.modules, ['truck-check', 'dispatch', 'fleet', 'coverage', 'gallery'])
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.truckCheck?.cta, 'Send this truck check')
assert.equal(rrMobile.open24, true)
assert.equal(rrMobile.rating, undefined)
assert.equal(rrMobile.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJXWt9s_MJrocRFjORYv7qkfc')
assert.equal(rrMobile.mapEmbedQuery, encodeURIComponent('Okarche, OK'))
assert.doesNotMatch(rrMobile.mapEmbedQuery, /Kansas/)
assert.deepEqual(rrMobile.areas.map((area) => area.slug), ['el-reno-ok', 'kingfisher-ok', 'calumet-ok', 'piedmont-ok', 'yukon-ok', 'geary-ok'])
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.emergency?.callCta, 'Call for Mobile Repair')
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.emergency?.requestCta, 'Request Truck Service')
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.emergency?.secondaryCta, 'Get Assistance')
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.quote.fields.some((field) => field.key === 'location' && field.type === 'geo'), true)
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.quote.fields.some((field) => field.key === 'vehicle'), true)
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.quote.fields.some((field) => field.key === 'year'), true)
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.quote.fields.some((field) => field.key === 'notes'), true)
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.quote.photo, true)
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.logoPlate, 'light')
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.visit?.hideAddress, true)
assert.equal(specialtyProfileFor('rr-mobile-truck-v1')?.visit?.hideDirections, true)
assert.equal(checkTemplateFit({ templateId: 'rr-mobile-truck-v1', businessName: 'R&R Mobile Truck Service', gbpCategory: 'Truck repair shop', services: ['Mobile Truck Repair'] }).issues.length, 0)
assert.equal(family('JR Tires & Mobile Truck And Trailer Repair', 'Truck repair shop', ['Mobile truck repair']), 'jr-tires')
assert.equal(family('Gulf Coast Mobile Diesel', 'Truck repair shop', ['Mobile diesel repair']), 'roadside')

const farside = resolveSpecialtyPresentation(
  base('farside-auto-v1', {
    business: { name: 'Farside Auto Repair', city: 'Tahlequah', state: 'OK', phone: '+19187184349', address: '14371 OK-51, Tahlequah, OK 74464' },
    placeId: 'ChIJKR_xu_X9yYcRpHneXD__gpU',
    hours: 'Monday–Friday 8 AM–7 PM, Saturday 8 AM–5 PM, Sunday Closed',
    googleBusinessProfile: { placeId: 'ChIJKR_xu_X9yYcRpHneXD__gpU', primaryCategory: 'Auto repair shop' },
    offer: { shortText: 'Send the year, make, model and a description of the problem', badge: 'Highway 51 shop' },
    hero: { headline: 'Dependable Auto Repair in Tahlequah, Oklahoma.', subheadline: 'Independent automotive repair at 14371 OK-51 in Tahlequah. Call the shop, ask for directions, or send the year, make, model and what the vehicle is doing.' },
    branding: { logoUrl: '/brands/farside-auto-wordmark.png', logoAlt: 'Farside Auto Repair' },
    services: [
      { name: 'General Automotive Repair', description: '' },
      { name: 'Engine Diagnostics and Mechanical Repairs', description: '' },
      { name: 'Brakes and Suspension', description: '' },
      { name: 'Exhaust System Repairs', description: '' },
      { name: 'Electrical and Lighting Repairs', description: '' },
      { name: 'Wheel Bearings and Hub Assemblies', description: '' },
      { name: 'Oil Changes and Preventive Maintenance', description: '' },
      { name: 'Car and Pickup Truck Repairs', description: '' },
    ],
    areasServed: ['Tahlequah', 'Park Hill', 'Hulbert', 'Keys', 'Welling', 'Peggs', 'Fort Gibson'],
    features: { mobileService: false, insuranceHelp: false, showReviews: true, enableChat: true },
  }),
  specialtyProfileFor('farside-auto-v1')!,
)
assert.equal(farside.headline, 'Dependable Auto Repair in Tahlequah, Oklahoma.')
assert.deepEqual(farside.services.map((service) => service.key), ['repair', 'engine', 'brakes', 'exhaust', 'electrical', 'hubs', 'maintenance', 'trucks'])
assert.equal(new Set(farside.services.map((service) => service.image)).size, farside.services.length, 'service photos repeat')
assert.deepEqual(farside.modules, ['mobile-check', 'paths', 'coverage', 'gallery'])
assert.equal(specialtyProfileFor('farside-auto-v1')?.mobileCheck?.systems.length, 5)
assert.equal(specialtyProfileFor('farside-auto-v1')?.theme.bg, '#172738')
assert.equal(specialtyProfileFor('farside-auto-v1')?.theme.brand, '#D4A340')
assert.equal(specialtyProfileFor('farside-auto-v1')?.theme.accent, '#F5F1E8')
assert.equal(specialtyProfileFor('farside-auto-v1')?.theme.surface2, '#34383C')
assert.equal(farside.rating, undefined)
assert.equal(farside.hours?.[0]?.hours, '8 AM – 7 PM')
assert.equal(farside.hours?.find((row) => row.day === 6)?.hours, '8 AM – 5 PM')
assert.equal(farside.hours?.find((row) => row.day === 0)?.hours, 'Closed')
assert.equal(farside.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJKR_xu_X9yYcRpHneXD__gpU')
assert.equal(farside.mapEmbedQuery, encodeURIComponent('14371 OK-51, Tahlequah, OK 74464'))
assert.match(farside.directionsUrl, /destination_place_id=ChIJKR_xu_X9yYcRpHneXD__gpU/)
assert.deepEqual(farside.areas.map((area) => area.slug), ['park-hill-ok', 'hulbert-ok', 'keys-ok', 'welling-ok', 'peggs-ok', 'fort-gibson-ok'])
assert.equal(specialtyProfileFor('farside-auto-v1')?.hero.primaryCta, 'Request a Repair Estimate')
assert.equal(specialtyProfileFor('farside-auto-v1')?.hero.secondaryCta, 'Call (918) 718-4349')
assert.equal(specialtyProfileFor('farside-auto-v1')?.hero.directionsCta, 'Get Directions')
assert.equal(specialtyProfileFor('farside-auto-v1')?.quote.fields.some((field) => field.key === 'year'), true)
assert.equal(specialtyProfileFor('farside-auto-v1')?.quote.fields.some((field) => field.key === 'notes'), true)
assert.equal(checkTemplateFit({ templateId: 'farside-auto-v1', businessName: 'Farside Auto Repair', gbpCategory: 'Auto repair shop', services: ['General Automotive Repair'] }).issues.length, 0)
const parkers = resolveSpecialtyPresentation(
  base('parkers-garage-v1', {
    business: { name: 'Parkers Garage LLC', city: 'Stratford', state: 'OK', phone: '+15806182324', address: '19379 N County Rd 3360, Stratford, OK 74872' },
    placeId: 'ChIJbc8xPGofs4cRO6SDQ_1CqXY',
    hours: 'Monday–Thursday 8 AM–5 PM, Friday 8 AM–4:30 PM, Saturday 8 AM–12 PM, Sunday Closed',
    googleBusinessProfile: { placeId: 'ChIJbc8xPGofs4cRO6SDQ_1CqXY', primaryCategory: 'Auto repair shop' },
    offer: { shortText: 'Send the year, make, model and a description of the vehicle', badge: 'Stratford garage' },
    hero: { headline: 'Restoration Is Our Passion. Quality Is Our Standard.', subheadline: 'Independent automotive repair and restoration inquiries at 19379 N County Rd 3360 in Stratford. Call the garage or send the year, make, model and what the vehicle needs.' },
    branding: { logoUrl: '/brands/parkers-garage-emblem.png', logoAlt: 'Parkers Garage LLC' },
    services: [
      { name: 'General Automotive Repair and Maintenance', description: '' },
      { name: 'Engine Diagnostics and Mechanical Repairs', description: '' },
      { name: 'Timing Belts and Water Pumps', description: '' },
      { name: 'Cooling System Repairs', description: '' },
      { name: 'Ignition Systems', description: '' },
      { name: 'Suspension and Front-End Repairs', description: '' },
      { name: 'Brake and Wheel Hub Repairs', description: '' },
      { name: 'Oil Changes and Routine Maintenance', description: '' },
      { name: 'Vehicle Restoration Inquiries', description: '' },
      { name: 'Trailer and Camper Repair Inquiries', description: '' },
    ],
    areasServed: ['Stratford', 'Ada', 'Wynnewood', 'Pauls Valley', 'Roff', 'Stonewall'],
    features: { mobileService: false, insuranceHelp: false, showReviews: true, enableChat: true },
  }),
  specialtyProfileFor('parkers-garage-v1')!,
)
assert.equal(parkers.headline, 'Restoration Is Our Passion. Quality Is Our Standard.')
assert.deepEqual(parkers.services.map((service) => service.key), ['repair', 'engine', 'timing', 'cooling', 'ignition', 'suspension', 'brakes', 'maintenance', 'restoration', 'trailer'])
assert.equal(new Set(parkers.services.map((service) => service.image)).size, parkers.services.length, 'service photos repeat')
assert.deepEqual(parkers.modules, ['paths', 'before-after', 'mobile-check', 'gallery', 'coverage'])
assert.deepEqual(parkers.areas.map((area) => area.slug), ['ada-ok', 'wynnewood-ok', 'pauls-valley-ok', 'roff-ok', 'stonewall-ok'])
assert.equal(specialtyProfileFor('parkers-garage-v1')?.mobileCheck?.systems.length, 5)
assert.equal(specialtyProfileFor('parkers-garage-v1')?.paths?.[1]?.title, 'Restoration Is Our Passion')
assert.equal(specialtyProfileFor('parkers-garage-v1')?.logoFit, 'emblem')
assert.equal(specialtyProfileFor('parkers-garage-v1')?.theme.bg, '#111111')
assert.equal(specialtyProfileFor('parkers-garage-v1')?.theme.brand, '#A36B32')
assert.equal(specialtyProfileFor('parkers-garage-v1')?.theme.accent, '#EDE5D9')
assert.equal(specialtyProfileFor('parkers-garage-v1')?.theme.surface2, '#303030')
assert.equal(parkers.rating, undefined)
assert.equal(parkers.hours?.[0]?.hours, '8 AM – 5 PM')
assert.equal(parkers.hours?.find((row) => row.day === 5)?.hours, '8 AM – 4:30 PM')
assert.equal(parkers.hours?.find((row) => row.day === 6)?.hours, '8 AM – 12 PM')
assert.equal(parkers.hours?.find((row) => row.day === 0)?.hours, 'Closed')
assert.equal(parkers.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJbc8xPGofs4cRO6SDQ_1CqXY')
assert.equal(parkers.mapEmbedQuery, encodeURIComponent('19379 N County Rd 3360, Stratford, OK 74872'))
assert.match(parkers.directionsUrl, /destination_place_id=ChIJbc8xPGofs4cRO6SDQ_1CqXY/)
assert.equal(specialtyProfileFor('parkers-garage-v1')?.hero.primaryCta, 'Request an Estimate')
assert.equal(specialtyProfileFor('parkers-garage-v1')?.hero.secondaryCta, 'Call the Garage')
assert.equal(checkTemplateFit({ templateId: 'parkers-garage-v1', businessName: 'Parkers Garage LLC', gbpCategory: 'Auto repair shop', services: ['General Automotive Repair and Maintenance'] }).issues.length, 0)
assert.equal(family('C & T Motorsports LLC', 'Automotive Repair Shop', ['Classic car restoration', 'LS engine swaps', 'Restomod projects']), 'restoration')
assert.equal(/24\s*\/\s*7|warranty|certified|5-star/i.test(JSON.stringify({ quote: specialtyProfileFor('parkers-garage-v1')?.quote, copy: specialtyProfileFor('parkers-garage-v1')?.copy, services: specialtyProfileFor('parkers-garage-v1')?.services, gallery: specialtyProfileFor('parkers-garage-v1')?.gallery, beforeAfter: specialtyProfileFor('parkers-garage-v1')?.beforeAfter })), false)

const cenKan = resolveSpecialtyPresentation(
  base('cen-kan-v1', {
    business: { name: 'Cen-Kan Services', city: 'Minneola', state: 'KS', phone: '+16208855543', address: '420 E Front St, Minneola, KS 67865' },
    placeId: 'ChIJcdnqfVOvp4cRnVF1NtXve1k',
    hours: 'Monday–Sunday Open 24 hours',
    googleBusinessProfile: { placeId: 'ChIJcdnqfVOvp4cRnVF1NtXve1k', primaryCategory: 'Truck repair shop' },
    offer: { shortText: 'Call with the vehicle type, current location and mechanical issue', badge: 'Listed 24/7' },
    hero: { headline: '24/7 Truck & Trailer Repair in Minneola, Kansas.', subheadline: 'Listed 24 hours, seven days a week at 420 E Front St in Minneola. Call for service, or send the vehicle type, current location and mechanical issue. Call ahead to confirm service and parts availability.' },
    branding: { logoUrl: '/brands/cen-kan-wordmark.png', logoAlt: 'Cen-Kan Services' },
    services: [
      { name: 'Heavy-Duty Diesel Engine Repair', description: '' },
      { name: 'Truck and Trailer Diagnostics', description: '' },
      { name: 'Electrical System and Battery Repairs', description: '' },
      { name: 'Brake and Suspension Repairs', description: '' },
      { name: 'Commercial Tire Services', description: '' },
      { name: 'Transmission Repairs', description: '' },
      { name: 'Cooling, Radiator, AC and Heating Repairs', description: '' },
      { name: 'Aftertreatment and Emissions System Repairs', description: '' },
      { name: 'Trailer, Refrigerated Trailer and DOT Inspection Inquiries', description: '' },
      { name: 'Maintenance, Welding, Hydraulics, Alignment and Towing Inquiries', description: '' },
    ],
    areasServed: ['Minneola', 'Dodge City', 'Fowler', 'Meade', 'Bucklin', 'Ashland'],
    features: { mobileService: false, insuranceHelp: false, showReviews: true, enableChat: true },
  }),
  specialtyProfileFor('cen-kan-v1')!,
)
assert.equal(cenKan.headline, '24/7 Truck & Trailer Repair in Minneola, Kansas.')
assert.deepEqual(cenKan.services.map((service) => service.key), ['diesel', 'diagnostics', 'electrical', 'brakes', 'tires', 'transmission', 'cooling', 'emissions', 'trailer', 'shop'])
assert.equal(new Set(cenKan.services.map((service) => service.image)).size, cenKan.services.length, 'service photos repeat')
assert.deepEqual(cenKan.modules, ['truck-check', 'dispatch', 'fleet', 'coverage', 'gallery'])
assert.equal(specialtyProfileFor('cen-kan-v1')?.truckCheck?.systems.length, 5)
assert.equal(cenKan.open24, true)
assert.equal(cenKan.rating, undefined)
assert.equal(specialtyProfileFor('cen-kan-v1')?.theme.bg, '#142B3A')
assert.equal(specialtyProfileFor('cen-kan-v1')?.theme.brand, '#E8B634')
assert.equal(specialtyProfileFor('cen-kan-v1')?.theme.surface2, '#30363B')
assert.equal(specialtyProfileFor('cen-kan-v1')?.theme.accent, '#F4F4F4')
assert.equal(cenKan.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJcdnqfVOvp4cRnVF1NtXve1k')
assert.equal(cenKan.mapEmbedQuery, encodeURIComponent('420 E Front St, Minneola, KS 67865'))
assert.match(cenKan.directionsUrl, /destination_place_id=ChIJcdnqfVOvp4cRnVF1NtXve1k/)
assert.deepEqual(cenKan.areas.map((area) => area.slug), ['dodge-city-ks', 'fowler-ks', 'meade-ks', 'bucklin-ks', 'ashland-ks'])
assert.equal(specialtyProfileFor('cen-kan-v1')?.emergency?.callCta, 'Call for Service')
assert.equal(specialtyProfileFor('cen-kan-v1')?.emergency?.requestCta, 'Request Repair Assistance')
assert.equal(specialtyProfileFor('cen-kan-v1')?.hero.directionsCta, 'Get Directions')
assert.equal(specialtyProfileFor('cen-kan-v1')?.quote.fields.some((field) => field.key === 'location' && field.type === 'geo'), true)
assert.equal(specialtyProfileFor('cen-kan-v1')?.quote.fields.some((field) => field.key === 'vehicle'), true)
assert.equal(specialtyProfileFor('cen-kan-v1')?.quote.fields.some((field) => field.key === 'problem'), true)
assert.equal(checkTemplateFit({ templateId: 'cen-kan-v1', businessName: 'Cen-Kan Services', gbpCategory: 'Truck repair shop', services: ['Heavy-Duty Diesel Engine Repair'] }).issues.length, 0)
assert.equal(family('JR Tires & Mobile Truck And Trailer Repair', 'Truck repair shop', ['Mobile truck repair']), 'jr-tires')
assert.equal(family('Parkers Garage LLC', 'Auto repair shop', ['General automotive repair and maintenance']), 'parkers-garage')

const jims = resolveSpecialtyPresentation(
  base('jims-collision-v1', {
    business: { name: "Jim's Collision", city: 'Salem', state: 'MA', phone: '+19787414636', address: '22 Hersey St, Salem, MA 01970' },
    placeId: 'ChIJ9095fY8U44kRKxidVOpu9Es',
    googleBusinessProfile: { placeId: 'ChIJ9095fY8U44kRKxidVOpu9Es', primaryCategory: 'Auto body shop' },
    offer: { shortText: 'Request a collision estimate with the vehicle details and photographs of the damage', badge: 'Collision estimates' },
    hero: { headline: 'Restoring Your Vehicle. Restoring Your Confidence.', subheadline: 'Professional Collision & Auto Body Repair in Salem, Massachusetts.' },
    branding: { logoUrl: '/brands/jims-collision-wordmark.png', logoAlt: "Jim's Collision" },
    services: [
      { name: 'Automotive Collision Repair', description: '' },
      { name: 'Accident-Related Body Damage', description: '' },
      { name: 'Dent and Body Panel Repairs', description: '' },
      { name: 'Bumper Repair and Replacement', description: '' },
      { name: 'Automotive Painting and Refinishing', description: '' },
      { name: 'Paint Matching and Scratch Repairs', description: '' },
      { name: 'Vehicle Damage Assessment', description: '' },
      { name: 'Insurance-Related Repair Inquiries', description: '' },
    ],
    areasServed: ['Salem', 'Peabody', 'Beverly', 'Danvers', 'Marblehead', 'Lynn', 'Swampscott'],
    features: { mobileService: false, insuranceHelp: false, showReviews: true, enableChat: true },
  }),
  specialtyProfileFor('jims-collision-v1')!,
)
assert.equal(jims.headline, 'Restoring Your Vehicle. Restoring Your Confidence.')
assert.equal(jims.subheadline, 'Professional Collision & Auto Body Repair in Salem, Massachusetts.')
assert.deepEqual(jims.services.map((service) => service.key), ['collision', 'body', 'dent', 'bumper', 'paint', 'scratch', 'assessment', 'insurance'])
assert.equal(new Set(jims.services.map((service) => service.image)).size, jims.services.length, 'service photos repeat')
assert.deepEqual(jims.modules, ['panel-selector', 'before-after', 'gallery', 'paint'])
assert.equal(jims.rating, undefined)
assert.equal(jims.hours, null)
assert.equal(jims.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJ9095fY8U44kRKxidVOpu9Es')
assert.equal(jims.mapEmbedQuery, encodeURIComponent('22 Hersey St, Salem, MA 01970'))
assert.match(jims.directionsUrl, /destination_place_id=ChIJ9095fY8U44kRKxidVOpu9Es/)
assert.deepEqual(jims.areas.map((area) => area.slug), ['peabody-ma', 'beverly-ma', 'danvers-ma', 'marblehead-ma', 'lynn-ma', 'swampscott-ma'])
assert.equal(specialtyProfileFor('jims-collision-v1')?.theme.bg, '#17191D')
assert.equal(specialtyProfileFor('jims-collision-v1')?.theme.brand, '#781F36')
assert.equal(specialtyProfileFor('jims-collision-v1')?.theme.accent, '#BFC5CB')
assert.equal(specialtyProfileFor('jims-collision-v1')?.theme.mark, '#F6F5F2')
assert.equal(specialtyProfileFor('jims-collision-v1')?.theme.onBrand, '#F6F5F2')
assert.equal(specialtyProfileFor('jims-collision-v1')?.hero.primaryCta, 'Request a Collision Estimate')
assert.equal(specialtyProfileFor('jims-collision-v1')?.hero.secondaryCta, 'Call the Shop')
assert.equal(specialtyProfileFor('jims-collision-v1')?.quote.fields.some((field) => field.key === 'year'), true)
assert.equal(specialtyProfileFor('jims-collision-v1')?.quote.fields.some((field) => field.key === 'make'), true)
assert.equal(specialtyProfileFor('jims-collision-v1')?.quote.fields.some((field) => field.key === 'model'), true)
assert.equal(specialtyProfileFor('jims-collision-v1')?.quote.fields.some((field) => field.key === 'notes'), true)
assert.equal(specialtyProfileFor('jims-collision-v1')?.quote.photo, true)
assert.equal(specialtyProfileFor('jims-collision-v1')?.modules.includes('insurance'), false)
assert.equal(checkTemplateFit({ templateId: 'jims-collision-v1', businessName: "Jim's Collision", gbpCategory: 'Auto body shop', services: ['Automotive Collision Repair'] }).issues.length, 0)
assert.equal(/978-745-4400|on point|temporarily closed|preferred|direct repair|geico|mapfre|vermont mutual|5\.0|warranty|certified/i.test(JSON.stringify({ quote: specialtyProfileFor('jims-collision-v1')?.quote, copy: specialtyProfileFor('jims-collision-v1')?.copy, services: specialtyProfileFor('jims-collision-v1')?.services, gallery: specialtyProfileFor('jims-collision-v1')?.gallery, beforeAfter: specialtyProfileFor('jims-collision-v1')?.beforeAfter, hero: specialtyProfileFor('jims-collision-v1')?.hero })), false)

const eastEnd = resolveSpecialtyPresentation(
  base('east-end-muffler-v1', {
    business: { name: 'East End Muffler', city: 'Richmond', state: 'VA', phone: '+1 (804) 218-9419', address: '3004 Williamsburg Rd, Richmond, VA 23231' },
    placeId: 'ChIJ2d1BoHkasYkRQ4d1E53PRnU',
    googleBusinessProfile: { placeId: 'ChIJ2d1BoHkasYkRQ4d1E53PRnU', primaryCategory: 'Muffler shop' },
    offer: { shortText: 'Request an exhaust estimate with the vehicle details, symptoms and optional photographs', badge: 'Exhaust estimates' },
    hero: { headline: "Richmond's Local Muffler & Exhaust Specialists.", subheadline: 'Muffler repair, exhaust repair and exhaust welding at 3004 Williamsburg Rd in Richmond, VA. Call, text, or send the vehicle and symptoms for an estimate.' },
    branding: { logoUrl: '/brands/east-end-muffler-wordmark.png', logoAlt: 'East End Muffler' },
    services: [
      { name: 'Muffler Repair and Replacement', description: '' },
      { name: 'Exhaust System Diagnostics and Repairs', description: '' },
      { name: 'Exhaust Leak Repairs', description: '' },
      { name: 'Exhaust Pipe Replacement', description: '' },
      { name: 'Exhaust Welding and Fabrication', description: '' },
      { name: 'Flex Pipe Repairs', description: '' },
      { name: 'Catalytic Converter Replacement', description: '' },
      { name: 'Exhaust Manifold Repairs', description: '' },
      { name: 'Oxygen Sensor-Related Exhaust Work', description: '' },
      { name: 'Custom Exhaust Fabrication', description: '' },
    ],
    areasServed: ['Richmond', 'Henrico', 'Varina', 'Sandston', 'Highland Springs', 'Montrose', 'Mechanicsville'],
    features: { mobileService: false, insuranceHelp: false, showReviews: true, enableChat: true },
  }),
  specialtyProfileFor('east-end-muffler-v1')!,
)
assert.equal(eastEnd.headline, "Richmond's Local Muffler & Exhaust Specialists.")
assert.deepEqual(eastEnd.services.map((service) => service.key), ['muffler', 'diagnostics', 'leak', 'pipe', 'weld', 'flex', 'converter', 'manifold', 'oxygen', 'custom'])
assert.equal(new Set(eastEnd.services.map((service) => service.image)).size, eastEnd.services.length, 'service photos repeat')
assert.deepEqual(eastEnd.modules, ['exhaust-check', 'exhaust-request', 'paths', 'gallery', 'coverage'])
assert.equal(eastEnd.rating, undefined)
assert.equal(eastEnd.hours, null)
assert.equal(eastEnd.reviewUrl, 'https://search.google.com/local/writereview?placeid=ChIJ2d1BoHkasYkRQ4d1E53PRnU')
assert.equal(eastEnd.mapEmbedQuery, encodeURIComponent('3004 Williamsburg Rd, Richmond, VA 23231'))
assert.match(eastEnd.directionsUrl, /destination_place_id=ChIJ2d1BoHkasYkRQ4d1E53PRnU/)
assert.deepEqual(eastEnd.areas.map((area) => area.slug), ['henrico-va', 'varina-va', 'sandston-va', 'highland-springs-va', 'montrose-va', 'mechanicsville-va'])
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.theme.bg, '#121416')
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.theme.brand, '#C45C26')
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.theme.accent, '#C5CDD6')
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.hero.primaryCta, 'Request an Exhaust Estimate')
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.hero.secondaryCta, 'Call the Shop')
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.hero.textCta, 'Text the Shop')
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.quote.fields.some((field) => field.key === 'symptom' && field.type === 'multi'), true)
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.quote.fields.some((field) => field.key === 'year'), true)
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.quote.fields.some((field) => field.key === 'make'), true)
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.quote.fields.some((field) => field.key === 'model'), true)
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.quote.fields.some((field) => field.key === 'notes'), true)
assert.equal(specialtyProfileFor('east-end-muffler-v1')?.quote.photo, true)
assert.equal(checkTemplateFit({ templateId: 'east-end-muffler-v1', businessName: 'East End Muffler', gbpCategory: 'Muffler shop', services: ['Muffler Repair and Replacement'] }).issues.length, 0)
assert.equal(/4\.6|125 reviews|86 reviews|cash only|rarely answer|same-day|30 minutes|warranty|muffler delete|straight pipe|reopen|9 AM|9am/i.test(JSON.stringify({ quote: specialtyProfileFor('east-end-muffler-v1')?.quote, copy: specialtyProfileFor('east-end-muffler-v1')?.copy, services: specialtyProfileFor('east-end-muffler-v1')?.services, gallery: specialtyProfileFor('east-end-muffler-v1')?.gallery, hero: specialtyProfileFor('east-end-muffler-v1')?.hero, exhaustRequest: specialtyProfileFor('east-end-muffler-v1')?.exhaustRequest, coverage: specialtyProfileFor('east-end-muffler-v1')?.coverage })), false)
assert.equal(family("Charlie's Muffler", 'Muffler shop', ['Muffler repair', 'Exhaust system repair']), 'muffler')

assert.equal(family('Totally Automotive', 'Auto repair shop', ['General Automotive Repair']), 'auto')
assert.equal(family('Ace Auto Repair', 'Auto repair shop', ['Brake repair', 'Oil change']), 'auto')
assert.equal(/24\s*\/\s*7|warranty|certified|5-star/i.test(JSON.stringify({ quote: specialtyProfileFor('farside-auto-v1')?.quote, copy: specialtyProfileFor('farside-auto-v1')?.copy, services: specialtyProfileFor('farside-auto-v1')?.services, mobileCheck: specialtyProfileFor('farside-auto-v1')?.mobileCheck, paths: specialtyProfileFor('farside-auto-v1')?.paths, gallery: specialtyProfileFor('farside-auto-v1')?.gallery })), false)

assert.deepEqual(parseTireSize('225/65R17 102H'), { type: undefined, width: 225, ratio: 65, construction: 'R', rim: 17, load: 102, speed: 'H', text: '225/65R17 102H' })
assert.equal(parseTireSize('p265/70 r17')?.text, '265/70R17')
assert.equal(parseTireSize('p265/70 r17')?.type, 'P')
assert.equal(parseTireSize('LT275/65R18 123/120S')?.text, 'LT275/65R18 123S')
assert.equal(parseTireSize('st225/75r15 117/112m')?.text, 'ST225/75R15 117M')
assert.match(explainTirePart('type', parseTireSize('ST225/75R15')!).text, /trailer/)
assert.equal(parseTireSize('225/65'), null)
assert.equal(parseTireSize('999/65R17'), null)
assert.match(explainTirePart('speed', parseTireSize('225/65R17 102H')!).text, /130 mph/)

const cotton = specialtyProfileFor('cotton-salvage-v1')!
assert.equal(family('Cotton Salvage', 'Auto repair shop', ['Wheels']), 'cotton-salvage')
assert.equal(checkTemplateFit({ templateId: 'cotton-salvage-v1', businessName: 'Cotton Salvage', gbpCategory: 'Auto repair shop', services: ['Doors, Hoods & Fenders'] }).issues.length, 0)
assert.equal(/in stock|guarantee|24\s*\/\s*7|warranty|free tow|same.day|we buy|since (19|20)|\best\.? (19|20)/i.test(JSON.stringify({ ...cotton, ai: undefined })), false)
for (const key of ['parts', 'year', 'make', 'model', 'trim', 'engine', 'notes']) assert.equal(cotton.quote.fields.some((field) => field.key === key), true, key)
for (const key of [cotton.partsExplorer!.option, cotton.partsExplorer!.severalOption, ...cotton.quickMatch.items.map((item) => item.option), ...cotton.services.map((item) => item.option)]) assert.equal(cotton.quote.options.some((option) => option.key === key), true, key)
// Every "show me this part" link has to land on a part that exists in that view.
for (const { explore } of [...cotton.services, ...cotton.quickMatch.items]) {
  if (explore?.part) assert.equal(PARTS_SCENES[explore.vehicle || 'truck'][explore.view || 'driver'].parts.some((part) => part.key === explore.part), true, explore.part)
}
for (const scenes of Object.values(PARTS_SCENES)) {
  const all = Object.values(scenes).flatMap((scene) => scene.parts)
  for (const key of ['headlight-l', 'mirror-l', 'wheel-fl', 'windshield', 'grille', 'hood', 'engine', 'radiator', 'alternator', 'battery']) assert.equal(all.some((part) => part.key === key), true, key)
  for (const scene of Object.values(scenes)) assert.equal(new Set(scene.parts.map((part) => part.key)).size, scene.parts.length, 'part repeats in one view')
  for (const part of all) assert.equal(Boolean(part.label && part.tip && /^M.*Z$/.test(part.d)), true, part.key)
}

const whites = specialtyProfileFor('whites-auto-shop-v1')!
assert.equal(family("White's Auto Shop Mill Creek OK", 'Auto repair shop', ['Brakes']), 'whites-auto-shop')
assert.equal(family("White's Auto Shop Richmond MO", 'Auto repair shop', ['Brakes']) === 'whites-auto-shop', false)
assert.equal(/guarantee|24\s*\/\s*7|warranty|same.day|since (19|20)|\best\.? (19|20)|certified|safe to drive(?!\. A mechanic)/i.test(JSON.stringify({ ...whites, ai: undefined })), false)
for (const key of ['concerns', 'year', 'make', 'model', 'mileage', 'started', 'notes']) assert.equal(whites.quote.fields.some((field) => field.key === key), true, key)
const whitesOptions = [whites.symptomExplorer!.option, whites.symptomExplorer!.severalOption, 'light', 'unsure', ...SYMPTOM_REGIONS.map((item) => item.option), ...whites.quickMatch.items.map((item) => item.option), ...whites.services.map((item) => item.option)]
for (const key of whitesOptions) assert.equal(whites.quote.options.some((option) => option.key === key), true, key)
// Every "show me" link has to land on a real place, light or symptom.
for (const { symptoms } of [...whites.services, ...whites.quickMatch.items]) {
  if (symptoms?.region) assert.equal(Boolean(regionById(symptoms.region)), true, symptoms.region)
  if (symptoms?.symptom) assert.equal(Boolean(regionById(symptoms.region)?.symptoms.some((item) => item.id === symptoms.symptom)), true, symptoms.symptom)
  for (const id of symptoms?.among || []) assert.equal(Boolean(regionById(id)), true, id)
}
assert.equal(SYMPTOM_REGIONS.length, 10)
assert.deepEqual(WARNING_LIGHTS.map((item) => item.id).sort(), ['abs', 'airbag', 'battery', 'brake', 'check-engine', 'coolant', 'oil', 'tpms', 'traction'])
for (const region of SYMPTOM_REGIONS) {
  assert.equal(/^M.*Z$/.test(region.outside) && /^M.*Z$/.test(region.xray) && (!region.hood || /^M.*Z$/.test(region.hood.d)), true, region.id)
  assert.equal(region.id === 'dashboard' || (region.symptoms.length >= 4 && Boolean(region.tip)), true, region.id)
}
// Dangerous signs always come with what to do, and nothing diagnoses, prices or clears a vehicle to drive.
for (const [region, symptom] of [['cooling', 'gauge'], ['cooling', 'steam'], ['front-brakes', 'pedal'], ['rear-brakes', 'grind'], ['exhaust', 'smoke'], ['engine', 'knock']]) assert.equal(Boolean(regionById(region)?.symptoms.find((item) => item.id === symptom)?.stop), true, symptom)
for (const light of WARNING_LIGHTS) assert.equal(Boolean(light.stop || (light.modes?.steady && light.modes.flashing)), true, light.id)
assert.equal(/\$|you need a new|is safe to drive|ok to drive|okay to drive|fine to drive|keep driving|guarantee|estimate/i.test(JSON.stringify([SYMPTOM_REGIONS, WARNING_LIGHTS])), false)
// The tool stays on White's until it is rolled out on purpose.
assert.deepEqual(SPECIALTY_PROFILES.filter((item) => item.modules.includes('symptom-explorer')).map((item) => item.key), ['whites-auto-shop'])

console.log('specialty tests passed')

// Previews never call their own content an example or a placeholder.
for (const profile of Object.values(SPECIALTY_PROFILES)) {
  const { tireFinder: _finder, tireSize: _size, ...rest } = profile as typeof profile & Record<string, unknown>
  delete (rest as Record<string, unknown>).ai
  const text = JSON.stringify(rest).replace(/"examples?":/g, '')
  assert.doesNotMatch(text, /\bexample|before launch|on the live site|go(es)? here\b/i, `${profile.key} still labels itself as an example`)
}
