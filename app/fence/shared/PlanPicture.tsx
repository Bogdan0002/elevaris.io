import type { ReactNode } from 'react'
import { drawPlan } from '@/lib/fence/plan-drawing'
import { gateRow, planLines, requestRows, type FenceRequest } from '@/lib/fence/request'

const LINE = {
  fence: { stroke: '#135544', strokeWidth: 3 }, open: { stroke: '#8b958f', strokeWidth: 1, strokeDasharray: '4 4' }, gate: { stroke: '#d98a1f', strokeWidth: 3 },
  leaf: { stroke: '#8a5207', strokeWidth: 1.2 }, swing: { stroke: '#8a5207', strokeWidth: 0.8, strokeDasharray: '2 2' }, slide: { stroke: '#8a5207', strokeWidth: 1.2 }, leader: { stroke: '#8b958f', strokeWidth: 0.6 },
} as const

/** The same drawing as in the PDF, on white. No map, no address, north up. */
export function PlanPicture({ request }: { request: Pick<FenceRequest, 'plan' | 'gates'> }) {
  const [width, height] = [460, 330]
  // A server can't measure text. Half the size per letter, a little more, is close enough for short labels.
  const plan = drawPlan(request, width, height, (text, size) => text.length * size * 0.58)
  if (!plan) return null
  const flip = (y: number) => height - y
  return (
    <figure className="rounded-lg bg-white p-3 text-[#142f2a]">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Drawing of the fence line, north up. ${request.plan!.runs.map((run) => `${run.name} ${run.lengthFt.toFixed(1)} ft`).join(', ')}.`} className="block h-auto w-full" fontFamily="inherit">
        {plan.lines.map((line, i) => <polyline key={i} points={line.points.map(([x, y]) => `${x.toFixed(1)},${flip(y).toFixed(1)}`).join(' ')} fill="none" strokeLinecap="round" strokeLinejoin="round" {...LINE[line.kind]} />)}
        {plan.posts.map(([x, y], i) => <circle key={i} cx={x} cy={flip(y)} r={3} fill="#135544" />)}
        {plan.labels.map((label) => <text key={`${label.kind}${label.text}${label.x}`} x={label.x + label.width / 2} y={flip(label.y)} textAnchor="middle" fontSize={label.size + 1} fontWeight={label.kind === 'corner' ? 700 : 500} fill={label.kind === 'gate' ? '#8a5207' : '#142f2a'}>{label.text}</text>)}
        <g stroke="#142f2a" strokeWidth={1}><path fill="none" d={`M10 ${height - 12}v4h${plan.scale.width}v-4`} /></g>
        <text x={14 + plan.scale.width} y={height - 7} fontSize={8} fill="#142f2a">{plan.scale.feet} ft</text>
        <g transform={`translate(${width - 14} 16)`} fill="#142f2a"><path d="M0-10 4 4 0 1-4 4z" /><text y="14" textAnchor="middle" fontSize={8}>N</text></g>
      </svg>
      {plan.left.length ? <figcaption className="text-xs">No room in the drawing for the length of {plan.left.join(', ')}. The list has it.</figcaption> : null}
    </figure>
  )
}

/** Design, gates and yard as the person sent them. `label` sets the color of the small words, so it fits a dark and a light page. */
export function ProjectDetails({ request, label, picture }: { request: FenceRequest; label: string; picture: ReactNode }) {
  const lines = planLines(request)
  return (
    <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
      <div className="grid content-start gap-5">
        {picture}
        <dl className="grid gap-2 text-sm">{requestRows(request).map(([name, value]) => <div key={name} className="grid grid-cols-[8.5rem_1fr] gap-3"><dt className={label}>{name}</dt><dd className="min-w-0 break-words">{value}</dd></div>)}</dl>
        {request.yard.comments ? <div className="text-sm"><h3 className={label}>Comments</h3><p className="mt-1 whitespace-pre-wrap break-words">{request.yard.comments}</p></div> : null}
      </div>
      <div className="grid content-start gap-5">
        {request.plan ? <PlanPicture request={request} /> : null}
        {lines.length ? <ul className="grid gap-1.5 text-sm">{lines.map((line, i) => <li key={i} className="break-words">{line}</li>)}</ul>
          : request.gates.length ? <ul className="grid gap-1.5 text-sm">{request.gates.map((gate, i) => <li key={i}>{gateRow(gate, false)}</li>)}</ul> : <p className={`text-sm ${label}`}>No fence line was drawn.</p>}
      </div>
    </div>
  )
}
