import type { DrawnPlan } from '@/lib/fence/request'
import { feet } from '@/lib/fence/route'
import p from './planner.module.css'

/**
 * The drawn line as a plain dimensioned outline, north up. Made from the numbers in the request alone: no map, no
 * picture, no place. The installer sees it, and so does anyone whose browser can't show the 3D.
 */
export function PlanDrawing({ plan, small = false }: { plan: DrawnPlan; small?: boolean }) {
  const [wide, tall] = small ? [220, 160] : [640, 460]
  const room = small ? { x: 26, y: 22 } : { x: 88, y: 58 }
  const [e, n] = [plan.points.map((point) => point.eastFt), plan.points.map((point) => point.northFt)]
  const [west, east, south, north] = [Math.min(...e), Math.max(...e), Math.min(...n), Math.max(...n)]
  const scale = Math.min((wide - room.x * 2) / Math.max(east - west, 1), (tall - room.y * 2) / Math.max(north - south, 1))
  const spot = (at: { eastFt: number; northFt: number }) => [wide / 2 + (at.eastFt - (west + east) / 2) * scale, tall / 2 - (at.northFt - (south + north) / 2) * scale] as const
  const points = plan.points.map(spot)
  const middle = points.reduce(([x, y], [px, py]) => [x + px / points.length, y + py / points.length], [0, 0])

  const runs = plan.runs.map((run, i) => {
    const [a, b] = [points[i], points[(i + 1) % points.length]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const [ux, uy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    // Labels go on the side away from the middle of the drawing.
    const center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    const side = (center[0] - middle[0]) * -uy + (center[1] - middle[1]) * ux >= 0 ? 1 : -1
    return { ...run, a, b, ux, uy, nx: -uy * side, ny: ux * side, center, length }
  })
  const position = plan.gate?.position
  const gated = position && runs.find((run) => run.name === position.run)
  const along = (run: (typeof runs)[number], ft: number) => [run.a[0] + run.ux * ft * scale, run.a[1] + run.uy * ft * scale]
  const [from, to] = gated && position ? [along(gated, position.fromFt), along(gated, position.toFt)] : [null, null]
  const words = `Outline of the drawn fence, north up. ${plan.runs.map((run) => `${run.name} ${feet(run.lengthFt)}`).join(', ')}. ${position ? `Gate on ${position.run}, ${feet(position.centerFt)} from ${position.from}.` : ''}`

  return (
    <svg className={p.drawing} viewBox={`0 0 ${wide} ${tall}`} role="img" aria-label={words}>
      {runs.map((run) => <line key={run.name} x1={run.a[0]} y1={run.a[1]} x2={run.b[0]} y2={run.b[1]} stroke="#135544" strokeWidth={small ? 4 : 6} strokeLinecap="round" />)}
      {gated && from && to && (
        <g>
          <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="#fff" strokeWidth={small ? 5 : 8} />
          <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="#d98a1f" strokeWidth={small ? 4 : 6} strokeDasharray={small ? '3 2' : '5 4'} />
          {[from, to].map((end, i) => <line key={i} x1={end[0] - gated.nx * (small ? 5 : 9)} y1={end[1] - gated.ny * (small ? 5 : 9)} x2={end[0] + gated.nx * (small ? 5 : 9)} y2={end[1] + gated.ny * (small ? 5 : 9)} stroke="#8a5207" strokeWidth={small ? 2 : 3} />)}
        </g>
      )}
      {!small && runs.map((run) => run.length > 26 && (
        <text key={run.name} x={run.center[0] + run.nx * 26} y={run.center[1] + run.ny * 22 + 5} textAnchor={Math.abs(run.nx) > 0.5 ? (run.nx > 0 ? 'start' : 'end') : 'middle'} className={p.drawingLength}>{feet(run.lengthFt)}</text>
      ))}
      {!small && gated && from && to && (
        <text x={(from[0] + to[0]) / 2 - gated.nx * 20} y={(from[1] + to[1]) / 2 - gated.ny * 22 + 5} textAnchor={Math.abs(gated.nx) > 0.5 ? (gated.nx > 0 ? 'end' : 'start') : 'middle'} className={p.drawingGate}>{plan.gate!.widthFt} ft gate</text>
      )}
      {points.map(([x, y], i) => (
        <g key={plan.points[i].name}>
          <circle cx={x} cy={y} r={small ? 5 : 13} fill={i ? '#fff' : '#135544'} stroke="#135544" strokeWidth={small ? 2 : 2.5} />
          {!small && <text x={x} y={y + 5} textAnchor="middle" className={p.drawingPoint} fill={i ? '#142f2a' : '#fff'}>{plan.points[i].name}</text>}
        </g>
      ))}
      {!small && (
        <g transform={`translate(${wide - 30} 34)`} aria-hidden>
          <path d="M0-20 7 6 0 1-7 6z" fill="#142f2a" />
          <text y="24" textAnchor="middle" className={p.drawingPoint} fill="#142f2a">N</text>
        </g>
      )}
    </svg>
  )
}
