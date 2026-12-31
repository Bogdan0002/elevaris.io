'use client'

import type { Dispatch } from 'react'
import { WALK_GATE_FT } from '@/lib/fence/catalog'
import type { Project, ProjectAction } from '@/lib/fence/project'
import { drawPlan } from '@/lib/fence/request'
import { feet, readRoute } from '@/lib/fence/route'
import { PlanDrawing } from './PlanDrawing'
import s from './fence.module.css'

/** The drawn line inside the estimate form. An accepted one is the length. Any other only offers itself. */
export function PlanLength({ project, dispatch, onEdit }: { project: Project; dispatch: Dispatch<ProjectAction>; onEdit: () => void }) {
  const { plan, yard } = project
  const route = readRoute(plan.sketch)
  if (!route.runs.length) return null
  const used = plan.status === 'accepted'
  const { gate } = plan.sketch
  const sample = plan.sketch.source === 'sample'
  const typed = Number(yard.length)
  const more = route.totalFt - typed
  const compare = yard.length.trim() && Number.isFinite(typed) && !yard.needsMeasuring && Math.abs(more) >= 0.05 ? `That is ${feet(Math.abs(more))} ${more > 0 ? 'more' : 'less'} than you typed.` : ''

  return (
    <div className={s.planLength} data-used={used || undefined}>
      <div className={s.planLengthTop}>
        {route.ok ? <PlanDrawing plan={drawPlan(plan.sketch)} small /> : <span />}
        <p>
          <strong>About {feet(route.totalFt)}{route.gate ? ', gate included' : ''}</strong>
          {route.gate && <span>{feet(route.netFt)} without the opening</span>}
          {gate && <span>{route.gate ? `${WALK_GATE_FT} ft walk gate on ${route.gate.run.name}, ${feet(route.gate.centerFt)} from ${route.gate.run.fromName}` : gate.onSite ? 'Walk gate, installer to recommend where' : 'Walk gate, no position yet'}</span>}
          <span>{used ? `From your drawing on ${sample ? 'the sample yard' : 'the map'}` : !route.ok ? 'Your drawing needs a fix before it can be used.' : `Your drawing${plan.status === 'review' ? ' changed and' : ''} is not in this request yet. ${compare}`}</span>
        </p>
      </div>
      <div className={s.planLengthButtons}>
        {!used && route.ok && <button type="button" className={s.button} onClick={() => dispatch({ type: 'plan', action: { type: 'accept' } })}>Use this plan</button>}
        <button type="button" className={s.textButton} onClick={onEdit}>Edit route</button>
        {used && <button type="button" className={s.textButton} onClick={() => dispatch({ type: 'yard', yard: { ...yard, needsMeasuring: true, length: '' } })}>I need help measuring instead</button>}
      </div>
    </div>
  )
}
