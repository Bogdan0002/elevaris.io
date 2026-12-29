import { inCallingWindow, openState } from './hours'
import type { QueueLead } from './types'

export interface QueueSettings {
  uncontactedOnly?: boolean
  includeContacted?: boolean
  includeCallbacks?: boolean
  excludeContactedDays?: number
  excludeInvalid?: boolean
  excludeCustomers?: boolean
  localHoursOnly?: boolean
  callingWindowOnly?: boolean
  windowStart?: string
  windowEnd?: string
  sort?: 'priority' | 'reviews' | 'rating' | 'location' | 'traffic' | 'random'
  maxLeads?: number
}

const PRIORITY: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3 }

export function eligibleForQueue(lead: QueueLead, settings: QueueSettings, now = new Date(), suppressedPhones: Set<string> = new Set()): boolean {
  if (lead.archived || lead.doNotContact) return false
  if (lead.phoneE164 && suppressedPhones.has(lead.phoneE164)) return false
  if (settings.excludeInvalid !== false && (lead.invalidNumber || !lead.phoneE164)) return false
  if (settings.excludeCustomers !== false && lead.existingCustomer) return false
  if (settings.uncontactedOnly && lead.callAttempts > 0) return false
  if (!settings.includeContacted && !settings.uncontactedOnly && lead.callAttempts > 0 && !settings.includeCallbacks) return false
  if (settings.excludeContactedDays && lead.lastContactedAt) {
    const age = now.getTime() - Date.parse(lead.lastContactedAt)
    if (age < settings.excludeContactedDays * 86_400_000) return false
  }
  if (settings.includeCallbacks && lead.nextFollowUpAt && Date.parse(lead.nextFollowUpAt) <= now.getTime()) return true
  if (settings.localHoursOnly && openState(lead.businessHours, lead.timezone, now) !== 'open') return false
  if (settings.callingWindowOnly && inCallingWindow(lead.timezone, settings.windowStart || '09:00', settings.windowEnd || '17:00', now) !== true) return false
  return true
}

export function sortQueue(leads: QueueLead[], sort: QueueSettings['sort'] = 'priority'): QueueLead[] {
  const copy = [...leads]
  if (sort === 'random') {
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
  }
  copy.sort((left, right) => {
    if (sort === 'reviews') return (right.googleReviewCount || 0) - (left.googleReviewCount || 0)
    if (sort === 'rating') return (right.googleRating || 0) - (left.googleRating || 0)
    if (sort === 'traffic') return (right.estimatedMonthlyTraffic || 0) - (left.estimatedMonthlyTraffic || 0)
    if (sort === 'location') return `${left.stateCode || ''} ${left.city || ''}`.localeCompare(`${right.stateCode || ''} ${right.city || ''}`)
    return (PRIORITY[left.priority] ?? 9) - (PRIORITY[right.priority] ?? 9)
  })
  return copy
}

export function buildQueue(leads: QueueLead[], settings: QueueSettings, now = new Date(), suppressedPhones: Set<string> = new Set()): QueueLead[] {
  const eligible = leads.filter((lead) => eligibleForQueue(lead, settings, now, suppressedPhones))
  const sorted = sortQueue(eligible, settings.sort)
  return settings.maxLeads ? sorted.slice(0, settings.maxLeads) : sorted
}
