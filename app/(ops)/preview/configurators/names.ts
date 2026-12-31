/** Words for people, shared by the server and the browser. */
export const CHANNELS = { email: 'Email to the company', webhook: 'Webhook', leadconnector: 'LeadConnector', 'estimate-email': 'Price range to the homeowner' } as const
export const DELIVERY = { pending: ['Waiting for the next try', 'text-[#F5C26B]'], sending: ['Being sent', 'text-[#F5C26B]'], sent: ['Sent', 'text-[#6FDC9C]'], failed: ['Not delivered', 'text-[#FF8F7E]'], held: ['Held back', 'text-[#F5C26B]'] } as const
