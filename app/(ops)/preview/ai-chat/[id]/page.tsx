import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { demoById, demoPath } from '@/lib/ai-chat/store'
import { assertOpsAccess } from '@/lib/ops/guard'
import { opsKeyMatches } from '@/lib/ops/session'
import { Locked } from '../ui'
import { Editor } from './Editor'

export const dynamic = 'force-dynamic'
export const maxDuration = 60
export const metadata: Metadata = { title: { absolute: 'AI Chat demo' }, robots: { index: false, follow: false } }

export default async function EditDemoPage({ params, searchParams }: { params: { id: string }; searchParams: { key?: string } }) {
  if (!opsKeyMatches(searchParams.key)) { try { await assertOpsAccess() } catch { return <Locked /> } }
  const demo = await demoById(params.id)
  if (!demo) notFound()
  return (
    <Editor
      key={`${demo.id}:${demo.knowledge ? 'ready' : demo.status}`} id={demo.id} status={demo.status} domain={demo.domain} source={demo.source_url} pages={demo.pages_read} knowledge={demo.knowledge} brand={{ ...demo.brand, colors: demo.brand.colors || [], plate: demo.brand.plate || 'light' }} notes={demo.notes || []}
      path={demoPath(demo)} approvedOnce={Boolean(demo.approved_at)} test={demo.is_test} budget={Number(demo.budget_usd)} used={{ messages: demo.messages_used, most: demo.max_messages, spent: Number(demo.spend_usd), reading: Number(demo.generation_cost_usd) }}
    />
  )
}
