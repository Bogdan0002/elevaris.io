import { cache } from 'react'
import { demoByPath } from '@/lib/ai-chat/store'

/** The approved demo behind an address, or nothing. */
export const load = cache(async (id: string) => {
  const demo = await demoByPath(id)
  return demo?.status === 'approved' && demo.knowledge ? { ...demo, knowledge: demo.knowledge } : undefined
})
