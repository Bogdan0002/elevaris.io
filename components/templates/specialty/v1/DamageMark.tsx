import type { DamageKind } from '@/lib/previews/specialty/types'

/** Repeatable "random" numbers, so a mark looks the same every time it is drawn. */
function seeded(seed: number) {
  let value = seed % 2147483647
  if (value <= 0) value += 2147483646
  return () => {
    value = (value * 16807) % 2147483647
    return (value - 1) / 2147483646
  }
}

/** Shared soft shapes. Render once inside the same svg. */
export function DamageDefs({ id }: { id: string }) {
  return (
    <>
      <radialGradient id={`${id}-dent`} cx="0.42" cy="0.36" r="0.62">
        <stop offset="0" stopColor="#15130f" stopOpacity="0.78" />
        <stop offset="0.55" stopColor="#2b2721" stopOpacity="0.42" />
        <stop offset="1" stopColor="#2b2721" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-lip`} cx="0.62" cy="0.7" r="0.5">
        <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-rust`}>
        <stop offset="0" stopColor="#4a1d0a" stopOpacity="0.95" />
        <stop offset="0.6" stopColor="#8d3f14" stopOpacity="0.85" />
        <stop offset="1" stopColor="#b4611f" stopOpacity="0" />
      </radialGradient>
      <filter id={`${id}-rough`} x="-30%" y="-30%" width="160%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="4" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="16" />
      </filter>
    </>
  )
}

/** One damage mark, drawn around 0,0 at roughly 90 units wide. */
export function DamageMark({ kind, id, seed }: { kind: DamageKind; id: string; seed: number }) {
  const next = seeded(seed * 7919 + kind.length * 101)
  if (kind === 'collision') return <><DamageMark kind="dent" id={id} seed={seed} /><DamageMark kind="scratch" id={id} seed={seed} /></>
  if (kind === 'dent') {
    return (
      <g transform={`rotate(${-14 + next() * 28})`}>
        <ellipse rx="44" ry="30" fill={`url(#${id}-dent)`} />
        <ellipse cx="9" cy="11" rx="31" ry="18" fill={`url(#${id}-lip)`} opacity="0.6" />
        <path d="M-30 -9C-12 -22 14 -22 33 -6" fill="none" stroke="#0f0e0c" strokeOpacity="0.5" strokeWidth="2.200" strokeLinecap="round" />
        <path d="M-22 15C-4 25 18 23 32 9" fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.800" strokeLinecap="round" />
      </g>
    )
  }
  if (kind === 'scratch') {
    return (
      <g transform={`rotate(${-18 + next() * 24})`} fill="none" strokeLinecap="round">
        {Array.from({ length: 7 }, (_, index) => {
          const y = -17 + index * 5.6 + next() * 3
          const [from, to] = [-50 + next() * 26, 24 + next() * 32]
          const bend = -5 + next() * 10
          const thick = 0.9 + next() * 2.1
          return (
            <g key={index}>
              <path d={`M${from} ${y + 1.4}Q0 ${y + bend + 1.4} ${to} ${y + 1.4}`} stroke="#fff" strokeOpacity="0.8" strokeWidth={thick * 0.7} />
              <path d={`M${from} ${y}Q0 ${y + bend} ${to} ${y}`} stroke="#3a352e" strokeOpacity={0.6 + next() * 0.35} strokeWidth={thick} />
            </g>
          )
        })}
      </g>
    )
  }
  if (kind === 'crack') {
    const arms = Array.from({ length: 8 }, (_, index) => {
      const angle = (index / 8) * Math.PI * 2 + next() * 0.5
      const long = 26 + next() * 24
      const [mx, my] = [Math.cos(angle + 0.24) * long * 0.5, Math.sin(angle + 0.24) * long * 0.5]
      return `M0 0L${mx} ${my}L${Math.cos(angle) * long} ${Math.sin(angle) * long}`
    }).join('')
    return (
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        <circle r="15" fill="#0c0b0a" fillOpacity="0.55" />
        <path d={arms} stroke="#fff" strokeOpacity="0.9" strokeWidth="3.600" />
        <path d={arms} stroke="#11100e" strokeWidth="1.900" />
        <path d="M-17 -8L-6 -20L13 -16L20 3L9 18L-11 15Z" stroke="#11100e" strokeOpacity="0.75" strokeWidth="1.400" />
      </g>
    )
  }
  if (kind === 'rust') {
    return (
      <g filter={`url(#${id}-rough)`}>
        <ellipse rx="36" ry="24" fill={`url(#${id}-rust)`} />
        {Array.from({ length: 11 }, (_, index) => <circle key={index} cx={-42 + next() * 84} cy={-28 + next() * 56} r={2 + next() * 6} fill="#7a3411" fillOpacity={0.55 + next() * 0.4} />)}
      </g>
    )
  }
  if (kind === 'hail') {
    return (
      <g>
        {Array.from({ length: 9 }, (_, index) => {
          const [x, y] = [-46 + next() * 92, -30 + next() * 60]
          const size = 7 + next() * 5
          return (
            <g key={index} transform={`translate(${x} ${y})`}>
              <circle r={size} fill={`url(#${id}-dent)`} />
              <path d={`M${-size * 0.6} ${size * 0.45}Q0 ${size * 1.05} ${size * 0.65} ${size * 0.35}`} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.500" />
            </g>
          )
        })}
      </g>
    )
  }
  // Peeling or faded paint.
  return (
    <g filter={`url(#${id}-rough)`}>
      <ellipse rx="42" ry="25" fill="#8f8a82" fillOpacity="0.9" />
      <ellipse cx="4" cy="2" rx="27" ry="14" fill="#5f5a53" fillOpacity="0.85" />
      <ellipse rx="42" ry="25" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="2" />
    </g>
  )
}
