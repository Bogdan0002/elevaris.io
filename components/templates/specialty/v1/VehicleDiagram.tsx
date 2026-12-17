'use client'

type Kind = 'body' | 'glass'

const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`

// Top-down car, nose at the top. Glass ids match the glass profile's damage parts.
const SHAPES: Array<{ id: string; kind: Kind; d: string }> = [
  { id: 'front-bumper', kind: 'body', d: 'M44 30 Q100 6 156 30 L156 44 L44 44 Z' },
  { id: 'hood', kind: 'body', d: rect(48, 46, 104, 74) },
  { id: 'fl-fender', kind: 'body', d: 'M46 40 L46 122 L24 122 L24 62 Q26 44 46 40 Z' },
  { id: 'fr-fender', kind: 'body', d: 'M154 40 Q174 44 176 62 L176 122 L154 122 Z' },
  { id: 'fl-door', kind: 'body', d: rect(24, 124, 22, 74) },
  { id: 'rl-door', kind: 'body', d: rect(24, 200, 22, 70) },
  { id: 'fr-door', kind: 'body', d: rect(154, 124, 22, 74) },
  { id: 'rr-door', kind: 'body', d: rect(154, 200, 22, 70) },
  { id: 'roof', kind: 'body', d: rect(60, 162, 80, 100) },
  { id: 'rl-quarter', kind: 'body', d: 'M24 272 L46 272 L46 360 Q28 356 24 338 Z' },
  { id: 'rr-quarter', kind: 'body', d: 'M154 272 L176 272 L176 338 Q172 356 154 360 Z' },
  { id: 'trunk', kind: 'body', d: rect(48, 298, 104, 56) },
  { id: 'rear-bumper', kind: 'body', d: 'M44 358 L156 358 L156 372 Q100 396 44 372 Z' },
  { id: 'windshield', kind: 'glass', d: 'M52 122 L148 122 L138 160 L62 160 Z' },
  { id: 'front-left', kind: 'glass', d: rect(48, 164, 10, 48) },
  { id: 'rear-left', kind: 'glass', d: rect(48, 216, 10, 44) },
  { id: 'front-right', kind: 'glass', d: rect(142, 164, 10, 48) },
  { id: 'rear-right', kind: 'glass', d: rect(142, 216, 10, 44) },
  { id: 'sunroof', kind: 'glass', d: rect(78, 182, 44, 42) },
  { id: 'rear', kind: 'glass', d: 'M62 264 L138 264 L148 296 L52 296 Z' },
]

export const BODY_PANELS: Array<{ id: string; label: string }> = [
  { id: 'front-bumper', label: 'Front bumper' },
  { id: 'hood', label: 'Hood' },
  { id: 'fl-fender', label: 'Front left fender' },
  { id: 'fr-fender', label: 'Front right fender' },
  { id: 'fl-door', label: 'Front left door' },
  { id: 'fr-door', label: 'Front right door' },
  { id: 'rl-door', label: 'Rear left door' },
  { id: 'rr-door', label: 'Rear right door' },
  { id: 'roof', label: 'Roof' },
  { id: 'rl-quarter', label: 'Left quarter panel' },
  { id: 'rr-quarter', label: 'Right quarter panel' },
  { id: 'trunk', label: 'Trunk / tailgate' },
  { id: 'rear-bumper', label: 'Rear bumper' },
]

// The glass profile names the sunroof part "roof"; the shape id is distinct from the body roof panel.
const GLASS_ALIASES: Record<string, string> = { roof: 'sunroof' }

export function VehicleDiagram({
  mode,
  selected,
  onToggle,
  labels,
  className = '',
}: {
  mode: Kind
  selected: string[]
  onToggle: (id: string) => void
  labels: Record<string, string>
  className?: string
}) {
  const shapeToPart = Object.fromEntries(Object.entries(GLASS_ALIASES).map(([part, shape]) => [shape, part]))
  const partOf = (shapeId: string) => (mode === 'glass' ? shapeToPart[shapeId] || shapeId : shapeId)

  return (
    <svg viewBox="0 0 200 400" className={`select-none ${className}`} role="group" aria-label={mode === 'glass' ? 'Vehicle glass' : 'Vehicle body panels'}>
      <defs>
        <linearGradient id={`glass-sheen-${mode}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="rgba(255,255,255,0.35)" />
          <stop offset="0.5" stopColor="rgba(255,255,255,0.04)" />
          <stop offset="1" stopColor="rgba(255,255,255,0.18)" />
        </linearGradient>
      </defs>
      <text x="100" y="12" textAnchor="middle" className="fill-white/40 text-[8px] font-bold uppercase tracking-[0.3em]">Front</text>
      {[74, 290].map((y) => (
        <g key={y}>
          <rect x="14" y={y} width="9" height="40" rx="3" fill="#000" stroke="rgba(255,255,255,0.15)" />
          <rect x="177" y={y} width="9" height="40" rx="3" fill="#000" stroke="rgba(255,255,255,0.15)" />
        </g>
      ))}
      <ellipse cx="17" cy="130" rx="6" ry="4" fill="rgba(255,255,255,0.08)" />
      <ellipse cx="183" cy="130" rx="6" ry="4" fill="rgba(255,255,255,0.08)" />
      {SHAPES.map((shape) => {
        const part = partOf(shape.id)
        const interactive = shape.kind === mode && part in labels
        const isSelected = interactive && selected.includes(part)
        const fill = isSelected
          ? 'rgba(var(--brand-rgb),0.9)'
          : interactive
            ? shape.kind === 'glass'
              ? 'rgba(186,230,253,0.22)'
              : 'rgba(255,255,255,0.1)'
            : shape.kind === 'glass'
              ? 'rgba(186,230,253,0.08)'
              : 'rgba(255,255,255,0.035)'
        return (
          <g key={shape.id}>
            <path
              d={shape.d}
              fill={fill}
              stroke={isSelected ? 'rgb(var(--brand-rgb))' : interactive ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.12)'}
              strokeWidth={isSelected ? 2 : 1}
              strokeLinejoin="round"
              className={interactive ? 'cursor-pointer outline-none transition-[fill] duration-200 hover:brightness-150 focus-visible:brightness-150' : 'pointer-events-none'}
              role={interactive ? 'button' : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={interactive ? labels[part] : undefined}
              aria-pressed={interactive ? isSelected : undefined}
              onClick={interactive ? () => onToggle(part) : undefined}
              onKeyDown={
                interactive
                  ? (event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        onToggle(part)
                      }
                    }
                  : undefined
              }
            >
              {interactive && <title>{labels[part]}</title>}
            </path>
            {shape.kind === 'glass' && !isSelected && <path d={shape.d} fill={`url(#glass-sheen-${mode})`} className="pointer-events-none" opacity={0.5} />}
          </g>
        )
      })}
    </svg>
  )
}
