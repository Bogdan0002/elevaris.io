import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { demoJourney } from '@/lib/ai-chat/journey'
import { ghlInstructions, ghlKnowledge } from '@/lib/ai-chat/ghl'
import { demoById, demoPath } from '@/lib/ai-chat/store'
import { assertOpsAccess } from '@/lib/ops/guard'
import { Locked, box, soft } from '../../ui'
import { CopyText } from './CopyText'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'What happened on this demo' }, robots: { index: false, follow: false } }

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
const when = (value: string) => new Date(value).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' })

export default async function ActivityPage({ params }: { params: { id: string } }) {
  try { await assertOpsAccess() } catch { return <Locked /> }
  const demo = await demoById(params.id)
  if (!demo) notFound()
  const journey = await demoJourney(demo.id)
  const name = demo.knowledge?.business.name || demo.domain

  return (
    <main className="min-h-screen bg-[#0C0B0E] px-4 py-8 text-white sm:px-8">
      <div className="mx-auto grid max-w-4xl gap-5">
        <p className={soft}><Link href="/preview/ai-chat" className="underline underline-offset-4">All demos</Link> · <Link href={`/preview/ai-chat/${demo.id}`} className="underline underline-offset-4">Edit this demo</Link></p>
        <header>
          <h1 className="text-3xl font-semibold">{name}</h1>
          <p className={`mt-1 ${soft}`}>{demo.domain}{demo.is_test ? ' · marked as a test' : ''}</p>
          {demo.status === 'approved' ? <a className="mt-2 inline-block underline underline-offset-4" href={demoPath(demo)} target="_blank" rel="noreferrer">Open the demo</a> : null}
        </header>

        <section className={box}>
          <h2 className="text-lg font-semibold">In short</h2>
          <p className={`mt-2 ${soft}`}>
            {journey.outside
              ? `${journey.outside} ${journey.outside === 1 ? 'visit' : 'visits'} from outside. ${journey.opened ? 'The link was opened.' : 'The link was not opened yet.'} ${journey.wrote ? `They wrote ${journey.messages} ${journey.messages === 1 ? 'message' : 'messages'} and stayed active for ${clock(journey.seconds)}.` : 'Nobody wrote yet.'}`
              : journey.own
                ? `No outside visit yet. Your own browser opened it ${journey.own} ${journey.own === 1 ? 'time' : 'times'}, wrote ${journey.messages} messages and stayed ${clock(journey.seconds)}. Those stay out of the main numbers.`
                : 'Nobody has opened this link yet.'}
          </p>
          <p className={`mt-3 ${soft}`}>Engaged means they wrote at least one message. Time is the seconds the page was on screen and they were doing something, not the time the tab sat forgotten.</p>
        </section>

        {journey.visits.map((visit) => (
          <section key={visit.id} className={box}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">{when(visit.started)}</h2>
              <p className={soft}>{visit.device || 'Unknown device'} · {clock(visit.seconds)} active · {visit.messages} {visit.messages === 1 ? 'message' : 'messages'}{visit.internal ? ' · your browser or a test' : ''}</p>
            </div>
            {visit.steps.length ? <ol className="mt-3 grid gap-1 text-sm">{visit.steps.map((step) => <li key={step}>{step}</li>)}</ol> : <p className={`mt-3 ${soft}`}>Opened, then left without doing more.</p>}
            {visit.clicks.length ? <p className={`mt-3 ${soft}`}>{visit.clicks.join(' · ')}</p> : null}
            {visit.installer ? <p className="mt-2 text-sm">Wants it installed by: {visit.installer}</p> : null}
            {visit.closed ? <p className={`mt-2 ${soft}`}>{visit.closed}</p> : null}
            {visit.reason ? <p className="mt-2 text-sm">Said no: {visit.reason}</p> : null}
            {visit.talk.length ? (
              <div className="mt-4 grid gap-3 border-t border-white/10 pt-3">
                <h3 className="text-sm font-semibold">What was written</h3>
                {visit.talk.map((line, index) => <div key={index} className="text-sm"><p><b>They wrote:</b> {line.asked}</p><p className={soft}><b>The assistant:</b> {line.answered || 'No answer saved'}</p></div>)}
              </div>
            ) : visit.messages ? <p className={`mt-3 ${soft}`}>Messages from before this page started saving the words. The count is still here.</p> : null}
          </section>
        ))}

        {demo.knowledge ? (
          <section className={box}>
            <h2 className="text-lg font-semibold">For GoHighLevel</h2>
            <p className={`mt-1 ${soft}`}>Paste these into the assistant when you set up their account. The live chat should ask for a name and phone number. This demo does not.</p>
            <CopyText label="Copy the instructions" text={ghlInstructions(demo.knowledge, demo.industry)} />
            <CopyText label="Copy what it knows" text={ghlKnowledge(demo.knowledge, demo.brand.extra)} />
          </section>
        ) : null}
      </div>
    </main>
  )
}
