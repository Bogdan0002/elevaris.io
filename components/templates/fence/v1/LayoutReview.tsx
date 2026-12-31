'use client'

import { useEffect, useRef } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { gateLabel } from '@/lib/fence/gates'
import type { LayoutReview as Review, Project } from '@/lib/fence/project'
import { feet, readRoute } from '@/lib/fence/route'
import { SAMPLE_LABEL } from '@/lib/fence/request'
import { SketchDrawing } from './PlanDrawing'
import s from './fence.module.css'
import r from './request.module.css'

/** Whole feet are enough for a decision. The exact numbers are in the plan. */
const rounded = (ft: number) => `about ${Math.round(ft).toLocaleString('en-US')} ft`

/**
 * Asked once before any request, wherever it was started: there is a line that nobody has decided about. It comes
 * instead of the form, so a line can't get lost and can't sneak in either.
 */
export function LayoutReview({ project, review, onInclude, onSkip, onHelp, onEdit }: { project: Project; review: Review; onInclude: () => void; onSkip: () => void; onHelp: () => void; onEdit: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  const route = readRoute(project.sketch)
  const { problem, grossFt, netFt, example, changed } = review
  const waiting = route.unplaced
  return (
    <div className={r.review}>
      <div className={r.reviewBody}>
        <Dialog.Title ref={title} tabIndex={-1}>{problem ? 'Your layout isn’t finished' : 'Include this layout?'}</Dialog.Title>
        {problem ? <p>{problem} You can fix it, or send your design without it. Style, gates and everything you typed stay.</p> : (
          <>
            {changed && <p>You changed the line since you included it. This is how it looks now.</p>}
            <figure className={r.reviewPlan}>
              {example && <figcaption className={r.example}>{SAMPLE_LABEL}</figcaption>}
              <SketchDrawing sketch={project.sketch} />
            </figure>
            <dl className={r.numbers}>
              <div><dt>Fence line</dt><dd>{feet(grossFt)}</dd></div>
              {route.gates.length > 0 && <div><dt>Without gates</dt><dd>{feet(netFt)}</dd></div>}
              <div><dt>Gates</dt><dd>{project.sketch.gates.length ? project.sketch.gates.map(gateLabel).join(', ') : 'None'}</dd></div>
            </dl>
            {waiting.length > 0 && <p className={s.help}>{waiting.length === 1 ? `The ${gateLabel(waiting[0])} has no place on the line yet. It goes along as a wish.` : `${waiting.length} gates have no place on the line yet. They go along as a wish.`}</p>}
            {example && <p className={s.help}>It shows the installer what you have in mind. Your own yard still gets measured.</p>}
          </>
        )}
      </div>
      <div className={r.reviewEnd}>
        {problem
          ? <><button type="button" className={s.button} onClick={onEdit}>Keep editing</button><button type="button" className={s.buttonLine} onClick={onHelp}>Ask for help measuring</button></>
          : <button type="button" className={s.button} onClick={onInclude}>Include my layout · {rounded(grossFt)}</button>}
        <button type="button" className={problem ? s.link : s.buttonLine} onClick={onSkip}>Continue without measurements</button>
        {!problem && <button type="button" className={s.link} onClick={onEdit}>Keep editing</button>}
      </div>
    </div>
  )
}
