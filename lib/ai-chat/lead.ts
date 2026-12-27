import { withoutWrongDate, type Today } from './dates'
import type { Industry } from './industries'

/** What the owner sees. Always in English, whatever language the customer writes in. */
export interface Lead {
  fields: Record<string, string>
  /** One line for the owner. */
  summary: string
  /** Something the customer asked that the website doesn't answer. */
  question: string
  /** The customer asked for a person. */
  person: boolean
}

export type LeadStatus = 'new' | 'collecting' | 'qualified'

export const EMPTY_LEAD: Lead = { fields: {}, summary: '', question: '', person: false }

/** Worked out here and not by the AI, so the same conversation always gets the same status. */
export function leadStatus(lead: Lead, industry: Pick<Industry, 'fields'>): { status: LeadStatus; known: number; missing: string[] } {
  const known = industry.fields.filter((field) => lead.fields[field.key]).length
  const missing = industry.fields.filter((field) => field.needed && !lead.fields[field.key]).map((field) => field.label.toLowerCase())
  return { status: !known ? 'new' : missing.length ? 'collecting' : 'qualified', known, missing }
}

const words = (value: string) => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((word) => word.length > 1)

/** Takes over what the AI noted, as long as the customer really said it. */
export function settleLead(before: Lead, noted: Lead, visitorSaid: string, industry: Pick<Industry, 'fields'>, today?: Today): Lead {
  const said = new Set(words(visitorSaid))
  const fields: Record<string, string> = {}
  for (const { key } of industry.fields) {
    let value = (noted.fields[key] || '').trim().slice(0, 160)
    if (/^(unknown|not (given|specified|provided|mentioned|stated)|n\/?a|none|-)\.?$/i.test(value)) value = ''
    if (key === 'year' && value && !(said.has(value) || said.has(value.slice(2)))) value = ''
    if (key === 'vehicle' && value && !words(value).some((word) => said.has(word))) value = ''
    if (today && value) value = withoutWrongDate(value, today)
    fields[key] = value || before.fields[key] || ''
  }
  return { fields, summary: noted.summary.trim().slice(0, 240) || before.summary, question: noted.question.trim().slice(0, 200) || before.question, person: before.person || noted.person }
}
