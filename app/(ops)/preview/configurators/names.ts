/** Words for people, shared by the server and the browser. */
export const CHANNELS = { email: 'Email to the company', webhook: 'Webhook', leadconnector: 'LeadConnector', 'estimate-email': 'Price range to the homeowner' } as const
const WAIT = 'text-[#F5C26B]', GOOD = 'text-[#6FDC9C]', BAD = 'text-[#FF8F7E]'
const DELIVERY = { pending: ['Queued', WAIT], sending: ['Being sent', WAIT], sent: ['Accepted', GOOD], failed: ['Not sent', BAD], held: ['Held back', WAIT] } as const
/** What came back from the email service after it took the email. "Accepted" alone says nothing about the mailbox. */
const OUTCOMES = { delivered: ['Delivered', GOOD], delayed: ['Accepted, but delayed', WAIT], bounced: ['Bounced', BAD], complained: ['Marked as spam', BAD], failed: ['Not delivered', BAD] } as const

export function stateOf(job: { channel: keyof typeof CHANNELS; status: keyof typeof DELIVERY; attempts: number; last_error: string | null; outcome: keyof typeof OUTCOMES | null }): readonly [string, string] {
  if (job.status === 'sent') return job.outcome ? OUTCOMES[job.outcome] : job.channel === 'email' || job.channel === 'estimate-email' ? ['Accepted by the email service', GOOD] : DELIVERY.sent
  if (job.status === 'pending' && job.attempts) return ['Waiting for the next try', WAIT]
  return job.last_error === 'maybe-sent' ? ['Unclear', BAD] : DELIVERY[job.status]
}
