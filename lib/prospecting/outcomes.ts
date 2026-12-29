import type { CallFacts, CallOutcome } from './types'

export const CALL_OUTCOMES: Array<{ id: CallOutcome; label: string; shortcut?: string }> = [
  { id: 'no_answer', label: 'No answer', shortcut: '1' },
  { id: 'voicemail', label: 'Voicemail', shortcut: '2' },
  { id: 'busy', label: 'Busy', shortcut: '3' },
  { id: 'gatekeeper', label: 'Gatekeeper', shortcut: '4' },
  { id: 'answered', label: 'Answered', shortcut: '5' },
  { id: 'not_interested', label: 'Not interested', shortcut: '6' },
  { id: 'interested', label: 'Interested', shortcut: '7' },
  { id: 'callback_requested', label: 'Callback', shortcut: '8' },
  { id: 'wrong_number', label: 'Wrong number', shortcut: '9' },
  { id: 'disconnected', label: 'Disconnected' },
  { id: 'invalid_number', label: 'Invalid number' },
  { id: 'do_not_contact', label: 'Do not contact' },
]

const empty = (): CallFacts => ({
  attempted: false, connectedHuman: false, decisionMaker: false, conversationStarted: false, pitchDelivered: false,
  priceDiscussed: false, demoOffered: false, demoAccepted: false, demoCreated: false, demoSent: false, smsSent: false,
  followUpScheduled: false, positiveInterest: false, negativeResponse: false, objectionReceived: false, customerWon: false,
})

/** Defaults for a logged outcome. Extra facts stay optional and independent. */
export function factsForOutcome(outcome: CallOutcome, extra: Partial<CallFacts> = {}): CallFacts {
  const facts = empty()
  facts.attempted = true
  if (outcome === 'no_answer' || outcome === 'voicemail' || outcome === 'busy' || outcome === 'wrong_number' || outcome === 'disconnected' || outcome === 'invalid_number') {
    return { ...facts, ...extra, attempted: true, connectedHuman: false, pitchDelivered: extra.pitchDelivered ?? false }
  }
  if (outcome === 'gatekeeper') {
    return { ...facts, ...extra, connectedHuman: true, decisionMaker: extra.decisionMaker ?? false, conversationStarted: true }
  }
  if (outcome === 'answered' || outcome === 'callback_requested') {
    return { ...facts, ...extra, connectedHuman: true, conversationStarted: true, decisionMaker: extra.decisionMaker ?? false }
  }
  if (outcome === 'not_interested') {
    return { ...facts, ...extra, connectedHuman: true, conversationStarted: true, negativeResponse: true, pitchDelivered: extra.pitchDelivered ?? false }
  }
  if (outcome === 'interested') {
    return { ...facts, ...extra, connectedHuman: true, conversationStarted: true, positiveInterest: true }
  }
  if (outcome === 'do_not_contact') {
    return { ...facts, ...extra, connectedHuman: extra.connectedHuman ?? false, negativeResponse: true }
  }
  return { ...facts, ...extra }
}

export function stageAfterOutcome(outcome: CallOutcome, current: string): string {
  if (outcome === 'do_not_contact' || outcome === 'wrong_number' || outcome === 'invalid_number' || outcome === 'disconnected') return 'disqualified'
  if (outcome === 'interested') return 'interested'
  if (outcome === 'not_interested') return current === 'won' ? current : 'lost'
  if (outcome === 'callback_requested') return 'follow_up_scheduled'
  if (outcome === 'gatekeeper' || outcome === 'answered') return current === 'new' || current === 'ready_to_call' || current === 'attempted' ? 'connected' : current
  if (['new', 'researched', 'ready_to_call'].includes(current)) return 'attempted'
  return current
}

export function firstAttemptCohort(outcome: string | null | undefined): 'answered' | 'unanswered' | 'invalid' | null {
  if (!outcome) return null
  if (['wrong_number', 'disconnected', 'invalid_number'].includes(outcome)) return 'invalid'
  if (['no_answer', 'voicemail', 'busy'].includes(outcome)) return 'unanswered'
  return 'answered'
}
