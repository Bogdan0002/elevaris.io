import { bodyProfile } from './profiles/body'
import { agEquipmentProfile } from './profiles/ag-equipment'
import { autoRepairProfile } from './profiles/auto-repair'
import { autoDealerProfile } from './profiles/auto-dealer'
import { autosportsProfile } from './profiles/autosports'
import { cottonSalvageProfile } from './profiles/cotton-salvage'
import { customWheelsProfile } from './profiles/custom-wheels'
import { twoLMotorsportsProfile } from './profiles/2l-motorsports'
import { discountAutoHubProfile } from './profiles/discount-auto-hub'
import { straightshootersProfile } from './profiles/straightshooters'
import { doctorsCollisionProfile } from './profiles/doctors-collision'
import { engineProfile } from './profiles/engine'
import { farsideAutoProfile } from './profiles/farside-auto'
import { parkersGarageProfile } from './profiles/parkers-garage'
import { cenKanProfile } from './profiles/cen-kan'
import { jimsCollisionProfile } from './profiles/jims-collision'
import { eastEndMufflerProfile } from './profiles/east-end-muffler'
import { gremillionProfile } from './profiles/gremillion'
import { hawgFarmProfile } from './profiles/hawg-farm'
import { jrDieselProfile } from './profiles/jr-diesel'
import { jrTiresProfile } from './profiles/jr-tires'
import { rrMobileTruckProfile } from './profiles/rr-mobile-truck'
import { machineShopProfile } from './profiles/machine-shop'
import { mufflerProfile } from './profiles/muffler'
import { glassProfile } from './profiles/glass'
import { performanceProfile } from './profiles/performance'
import { restorationProfile } from './profiles/restoration'
import { roadsideProfile } from './profiles/roadside'
import { tireAutoProfile } from './profiles/tire-auto'
import { tireTrailerProfile } from './profiles/tire-trailer'
import { transmissionProfile } from './profiles/transmission'
import { whitesAutoShopProfile } from './profiles/whites-auto-shop'
import { wolfeAutomotiveProfile } from './profiles/wolfe-automotive'
import type { SpecialtyProfile } from './types'

/** Adding a niche = writing one profile file and listing it here. Order is detection priority. */
export const SPECIALTY_PROFILES: SpecialtyProfile[] = [whitesAutoShopProfile, cottonSalvageProfile, straightshootersProfile, discountAutoHubProfile, twoLMotorsportsProfile, doctorsCollisionProfile, gremillionProfile, wolfeAutomotiveProfile, jrTiresProfile, rrMobileTruckProfile, farsideAutoProfile, parkersGarageProfile, cenKanProfile, jimsCollisionProfile, eastEndMufflerProfile, hawgFarmProfile, glassProfile, bodyProfile, customWheelsProfile, autosportsProfile, agEquipmentProfile, autoDealerProfile, machineShopProfile, jrDieselProfile, tireAutoProfile, tireTrailerProfile, roadsideProfile, transmissionProfile, engineProfile, mufflerProfile, restorationProfile, performanceProfile, autoRepairProfile]

export function specialtyProfileFor(templateId?: string): SpecialtyProfile | undefined {
  return SPECIALTY_PROFILES.find((profile) => profile.templateId === templateId)
}

export function isSpecialtyTemplate(templateId?: string): boolean {
  return Boolean(specialtyProfileFor(templateId))
}

/** Matches on what the business *is* (name + Google category), not on every service it mentions. */
export function detectSpecialty(identity: string, context = identity): SpecialtyProfile | undefined {
  if (!identity.trim()) return undefined
  return SPECIALTY_PROFILES.find(
    (profile) =>
      profile.detect.identity.test(identity) &&
      !profile.detect.exclude?.test(identity) &&
      (!profile.detect.context || profile.detect.context.test(`${identity} ${context}`)),
  )
}

export type { SpecialtyProfile } from './types'
