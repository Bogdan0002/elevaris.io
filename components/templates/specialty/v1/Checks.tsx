'use client'

import { useState } from 'react'
import type { DrivetrainComponent } from '@/lib/previews/specialty/types'
import { GeoField } from './GeoField'
import { NO_TIRE, TireDetails, tireWords, type TireAnswer } from './TireDetails'
import { SystemCheck, checkChip, checkLabel, type CheckResult } from './SystemCheck'
import { radius, useSpecialty } from './shared'

/** One entry per trade. Each only says what it asks and what it sends to the form; SystemCheck does the rest. */

const listed = (result: CheckResult) => result.symptoms.map((item) => item.label).join(', ')
const starting = (result: CheckResult) => (result.shown ? `Starting point: ${result.shown.label}.` : '')
const summary = (result: CheckResult) => [listed(result), result.likely ? `starting point: ${result.likely.label.toLowerCase()}` : ''].filter(Boolean).join(' · ')
const sentence = (result: CheckResult) => [listed(result), starting(result)].filter(Boolean).join('. ')

export function MobileCheck() {
  const { profile, requestQuote } = useSpecialty()
  const data = profile.mobileCheck
  if (!data) return null
  return (
    <SystemCheck
      id="mobile-check" tool="mobile" copy={data} machines={data.vehicles} systems={data.systems} symptoms={data.symptoms} ask="What is it doing?" cta={data.cta}
      onSend={(result) => requestQuote(result.latest?.option || result.shown?.option || profile.quote.options[0].key, listed(result), undefined, { vehicle: result.machine, symptom: result.latest?.label || '', notes: sentence(result) })}
    />
  )
}

export function TruckCheck() {
  const { profile, requestQuote } = useSpecialty()
  const data = profile.truckCheck
  const [location, setLocation] = useState('')
  const [tire, setTire] = useState<TireAnswer>(NO_TIRE)
  if (!data) return null
  return (
    <SystemCheck
      id="truck-check" tool="truck" tone="bg" copy={data} machines={data.vehicles} systems={data.systems} symptoms={data.symptoms} cta={data.cta}
      hint={data.tires ? 'Tap the bad tire' : undefined}
      ask={(machine) => (!data.tires && /^trailer/i.test(machine) ? 'What is the trailer doing?' : data.ask || 'What is the truck doing?')}
      after={(result) => data.location && (
        <>
          {data.tires && <TireDetails result={result} value={tire} onChange={setTire} />}
          <div data-check-location>
            <p className={checkLabel}>{data.location}</p>
            <GeoField value={location} onChange={setLocation} placeholder="Highway, exit, dock or address" inputClassName={`${radius} h-12 border border-white/20 bg-black/40 px-4 text-sm text-white outline-none transition placeholder:text-white/45 focus:border-[var(--brand)]`} />
          </div>
        </>
      )}
      onSend={(result) => {
        const where = location.trim() ? { location: location.trim() } : undefined
        const option = result.latest?.option || result.shown?.option || profile.quote.options[0].key
        // The form has a field for every answer here, so nothing has to be said twice in the notes.
        if (data.tires) return requestQuote(option, undefined, undefined, { vehicle: result.machine, problem: result.latest?.label || '', ...tireWords(result, tire), ...where })
        requestQuote(option, sentence(result), undefined, { vehicle: result.machine, problem: result.latest?.label || '', notes: sentence(result), ...where })
      }}
    />
  )
}

export function AtvCheck() {
  const { profile, requestQuote } = useSpecialty()
  const data = profile.atvCheck
  if (!data) return null
  return (
    <SystemCheck
      id="atv-check" tool="atv" copy={data} machines={data.machines} systems={data.systems} symptoms={data.symptoms} ask="What is the machine doing?" cta={data.cta}
      onSend={(result) => requestQuote(result.latest?.option || result.shown?.option || profile.quote.options[0].key, listed(result), undefined, { vehicle: result.machine, notes: sentence(result) })}
    />
  )
}

export function FieldCheck() {
  const { profile, requestQuote } = useSpecialty()
  const data = profile.fieldCheck
  const [season, setSeason] = useState(data?.seasons[0]?.label || '')
  const [urgency, setUrgency] = useState(data?.urgency[0] || '')
  if (!data) return null
  const seasonCopy = data.seasons.find((item) => item.label === season)
  return (
    <SystemCheck
      id="field-check" tool="field" phone copy={data} machines={data.machines} systems={data.systems} symptoms={data.symptoms} ask="What is the machine doing?" cta={data.cta}
      before={(
        <div>
          <p className={checkLabel}>When does this matter?</p>
          <div className="flex flex-wrap gap-2">
            {data.seasons.map((item) => <button key={item.label} type="button" aria-pressed={season === item.label} onClick={() => setSeason(item.label)} className={checkChip(season === item.label)}>{item.label}</button>)}
          </div>
          {seasonCopy && <p className="mt-2.5 text-sm text-white/70">{seasonCopy.text}</p>}
        </div>
      )}
      after={(
        <div>
          <p className={checkLabel}>Is it down?</p>
          <div className="flex flex-wrap gap-2">
            {data.urgency.map((item) => <button key={item} type="button" aria-pressed={urgency === item} onClick={() => setUrgency(item)} className={checkChip(urgency === item)}>{item}</button>)}
          </div>
        </div>
      )}
      onSend={(result) => requestQuote(result.latest?.option || result.shown?.option || 'repair', listed(result), undefined, {
        equipment: result.machine,
        ...(result.latest && { symptom: result.latest.label }),
        urgency,
        season,
        notes: [seasonCopy?.text, starting(result)].filter(Boolean).join(' '),
      })}
    />
  )
}

export function EngineCheck() {
  const { profile, requestQuote } = useSpecialty()
  const data = profile.engineCheck
  if (!data) return null
  return (
    <SystemCheck
      id="engine-check" tool={data.picture || 'engine'} copy={data} systems={data.systems} symptoms={data.symptoms} ask={data.ask || 'What is the engine doing?'}
      machines={data.picture === 'charging' ? [{ label: 'Under the hood' }, { label: 'The starter' }] : []}
      machineFor={data.picture === 'charging' ? (item) => (item.systems[0] === 'starter' ? 1 : 0) : undefined}
      keepSymptoms={data.picture === 'charging'}
      cta={(picked) => (picked ? (data.cta || 'Send this with my request') : (data.emptyCta || 'Submit an engine request'))}
      onSend={(result) => requestQuote(result.shown?.option || profile.quote.options.find((item) => !item.hidden)?.key || profile.quote.options[0].key, summary(result), undefined, result.latest ? { symptom: result.latest.label } : undefined)}
    />
  )
}

export function DieselCheck() {
  const { profile, requestQuote } = useSpecialty()
  const data = profile.dieselCheck
  if (!data) return null
  return (
    <SystemCheck
      id="diesel-check" tool="diesel" copy={data} systems={data.systems} symptoms={data.symptoms} ask="What is the truck doing?" cta={data.cta}
      onSend={(result) => requestQuote(result.latest?.option || result.shown?.option || profile.quote.options[0].key, summary(result), undefined, result.latest ? { symptom: result.latest.label } : undefined)}
    />
  )
}

export function ExhaustCheck() {
  const { profile, requestQuote } = useSpecialty()
  const data = profile.exhaustCheck
  if (!data) return null
  return (
    <SystemCheck
      id="exhaust-check" tool="exhaust" copy={data} systems={data.parts} symptoms={data.symptoms.map((item) => ({ id: item.id, label: item.label, systems: item.parts }))} ask="What is the exhaust doing?"
      cta={(picked) => (picked ? 'Send this with my request' : 'Request an exhaust estimate')}
      onSend={(result) => requestQuote(result.shown?.option || 'estimate', summary(result), undefined, result.latest ? { symptom: result.latest.label } : undefined)}
    />
  )
}

const GEARBOXES = [{ label: 'Automatic' }, { label: 'Manual' }]

export function Drivetrain() {
  const { profile, requestQuote } = useSpecialty()
  const data = profile.drivetrain
  if (!data) return null
  // The coupling is a torque converter on automatics and a clutch on manuals.
  const named = (item: DrivetrainComponent, manual: boolean) => (manual && item.manual ? { ...item, ...item.manual } : item)
  return (
    <SystemCheck
      id="drivetrain" tool="drivetrain" copy={data} machines={GEARBOXES}
      systems={(machine) => data.components.map((item) => named(item, machine === 'Manual'))}
      symptoms={data.symptoms.map((item) => ({ id: item.id, label: item.label, systems: item.parts }))}
      machineFor={(symptom) => (data.symptoms.find((item) => item.id === symptom.id)?.manual ? 1 : undefined)}
      ask="What do you notice?"
      cta={(picked) => (picked ? 'Get an estimate for this' : profile.hero.primaryCta)}
      onSend={(result) => requestQuote(result.shown?.option || profile.quote.options[0].key, [listed(result), result.likely ? `likely ${result.likely.label.toLowerCase()}` : ''].filter(Boolean).join(' · '), undefined, { gearbox: result.machine })}
    />
  )
}
