import { drawPlan as layOut } from '@/lib/fence/plan-drawing'
import { drawPlan, type FenceRequest } from '@/lib/fence/request'
import { gateMotion, gateLabel } from '@/lib/fence/gates'
import { readRoute, type Sketch } from '@/lib/fence/route'
import p from './plan.module.css'

/** About right for the sans we use. The layout only needs to know how much room a label takes. */
const measure = (text: string, size: number) => text.length * size * 0.58
const LOOK = {
  fence: { stroke: 'var(--action)', strokeWidth: 2.6 },
  open: { stroke: 'var(--edge)', strokeWidth: 1, strokeDasharray: '2 4' },
  gate: { stroke: 'var(--accent)', strokeWidth: 2.2, strokeDasharray: '3 2' },
  leaf: { stroke: 'var(--accent)', strokeWidth: 1.4 },
  swing: { stroke: 'var(--accent)', strokeWidth: 0.7, strokeDasharray: '2 2' },
  slide: { stroke: 'var(--accent)', strokeWidth: 1.2 },
  leader: { stroke: 'var(--edge)', strokeWidth: 0.6 },
} as const

/** The same drawing the PDF has: corners, lengths and gates, north up. */
export function PlanDrawing({ request, label }: { request: Pick<FenceRequest, 'plan' | 'gates'>; label?: string }) {
  const plan = layOut(request, 460, 380, measure)
  if (!plan) return null
  const { width, height } = plan
  const up = (y: number) => height - y
  return (
    <svg className={p.drawing} viewBox={`0 0 ${width} ${height.toFixed(1)}`} role="img" aria-label={label ?? 'Drawing of the fence line. All lengths are listed beside it.'}>
      {plan.lines.map((line, i) => <polyline key={i} points={line.points.map(([x, y]) => `${x.toFixed(1)},${up(y).toFixed(1)}`).join(' ')} fill="none" strokeLinecap="round" strokeLinejoin="round" {...LOOK[line.kind]} />)}
      {plan.posts.map(([x, y], i) => <rect key={i} x={x - 2.8} y={up(y) - 2.8} width="5.6" height="5.6" fill="var(--ink)" />)}
      {plan.labels.map((item) => <text key={`${item.kind}${item.text}${item.x}`} x={item.x + item.width / 2} y={up(item.y)} textAnchor="middle" fontSize={item.size * 1.18} fontWeight={item.kind === 'corner' ? 800 : 650} style={item.kind === 'gate' ? { fill: 'color-mix(in srgb, var(--accent) 82%, #000)' } : undefined}>{item.text}</text>)}
      <g transform={`translate(8 ${height - 8})`}>
        <path d={`M0 -5V0H${plan.scale.width.toFixed(1)}V-5`} fill="none" stroke="var(--ink)" strokeWidth="1" />
        <text x={plan.scale.width + 5} fontSize="9" fontWeight="600">{plan.scale.feet} ft</text>
      </g>
    </svg>
  )
}

/** A sketch that hasn't been sent yet. Nothing to draw while a run is broken. */
export function SketchDrawing({ sketch }: { sketch: Sketch }) {
  const route = readRoute(sketch)
  if (!route.ok) return null
  const gates = sketch.gates.map((gate) => {
    const spot = route.gates.find((item) => item.gate.id === gate.id)
    return { ...gate, label: gateLabel(gate), motion: gateMotion(gate), position: spot ? { run: spot.run.name, from: spot.run.fromName, centerFt: spot.centerFt, fromFt: spot.fromFt, toFt: spot.toFt } : null }
  })
  return <PlanDrawing request={{ plan: drawPlan(sketch), gates }} />
}
