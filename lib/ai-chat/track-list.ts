// What the sale page may report, and how each thing reads for a person. Shared by the browser and the server.

export const BROWSER_EVENTS = [
  'chat_demo_opened', 'chat_first_interaction', 'chat_suggestion_clicked', 'chat_message', 'chat_business_view_opened', 'chat_lead_populated', 'chat_assistance_clicked',
  'chat_active_time', 'chat_pricing_viewed', 'chat_activation_clicked', 'chat_section_seen', 'chat_clicked', 'chat_installer_chosen', 'chat_start_closed', 'chat_declined',
] as const
export type BrowserEvent = typeof BROWSER_EVENTS[number]

export const SECTIONS = { math: 'Got to the money part', days: 'Got to the 30-day plan', questions: 'Got to the questions', end: 'Read to the end' } as const
export const FROM = { start: 'first questions', followup: 'follow-up answers', bar: 'below the chat', sticky: 'bar at the bottom', offer: 'the offer', end: 'end of the page', limit: 'full chat' } as const
export const CLICKS = {
  math: 'Tried their own numbers in the money part', call: 'Tapped to call Elevaris', share: 'Shared the demo', spanish: 'Switched the chat to Spanish', restart: 'Started the chat over',
  wrong: 'Opened “What if it says something wrong?”', change: 'Opened “Do I have to change my website?”', after: 'Opened “What happens after 30 days?”',
  myself: 'Opened “Can I answer customers myself?”', booking: 'Opened “Does it book jobs on its own?”', nobody: 'Opened “What if nobody writes?”',
} as const
export const INSTALLERS = { us: 'Elevaris installs it', helper: 'Their website person installs it', self: 'They install it themselves', unsure: 'Not sure yet who installs it' } as const
export const REASONS = { price: 'Costs too much', work: 'Has enough work', visitors: 'Few people visit the website', self: 'Answers customers personally', later: 'Maybe later' } as const
export type Section = keyof typeof SECTIONS
export type From = keyof typeof FROM
export type Click = keyof typeof CLICKS
export type Installer = keyof typeof INSTALLERS
export type Reason = keyof typeof REASONS
