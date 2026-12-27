'use client'

import { useEffect, useId, useState } from 'react'
import { WARNING_LIGHTS, type LightMode } from '@/lib/previews/specialty/symptom-map'
import { useLocale } from './locale'

const RED = '#FF4438'
const AMBER = '#FFB11F'

/** Standard dashboard symbols on a 64 x 64 grid. `currentColor` is the lamp. */
export function LampSymbol({ id }: { id: string }) {
  const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 3.6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
  const word = { fill: 'currentColor', fontFamily: 'Arial, Helvetica, sans-serif', fontWeight: 900, textAnchor: 'middle' } as const
  switch (id) {
    case 'check-engine':
      return (
        <g {...line}>
          <path d="M15 25h9v-6h-7v-5h22v5h-7v6h9l7 7h4v-6h7v24h-7v-6h-4l-7 7H24l-9-7v-6H9v7H5V25h4v7h6z" />
        </g>
      )
    case 'oil':
      return (
        <g {...line}>
          <path d="M17 29h21l6 5 14-9-14 24H17z" />
          <path d="M17 33 6 28v8l11 5M27 29v-6M21 22h12" />
          <path d="M60 35c2 3 2.600 4.300 2.600 5.700a2.600 2.600 0 0 1-5.200 0c0-1.400.6-2.700 2.600-5.700z" fill="currentColor" stroke="none" />
        </g>
      )
    case 'battery':
      return (
        <g {...line}>
          <path d="M7 21h50v29H7zM14 21v-6h9v6M41 21v-6h9v6" />
          <path d="M14 34h10M40 34h10M45 29v10" />
        </g>
      )
    case 'coolant':
      return (
        <g {...line}>
          <path d="M32 9v26" strokeWidth="5" />
          <circle cx="32" cy="39" r="5.500" fill="currentColor" />
          <path d="M34 12h9M34 20h9M34 28h9" />
          <path d="M6 44c4-4 8-4 12 0 2 2 4 3 6 3M40 47c2 0 4-1 6-3 4-4 8-4 12 0M6 55c4-4 8-4 13 0s9 4 13 0 9-4 13 0 9 4 13 0" />
        </g>
      )
    case 'brake':
      return (
        <g {...line}>
          <circle cx="32" cy="32" r="17.500" />
          <path d="M11 14c-9 11-9 25 0 36M53 14c9 11 9 25 0 36" />
          <path d="M32 22v12" strokeWidth="5" />
          <circle cx="32" cy="41.500" r="3" fill="currentColor" stroke="none" />
        </g>
      )
    case 'abs':
      return (
        <g {...line}>
          <circle cx="32" cy="32" r="17.500" />
          <path d="M11 14c-9 11-9 25 0 36M53 14c9 11 9 25 0 36" />
          <text x="32" y="37.200" fontSize="14.500" stroke="none" {...word}>ABS</text>
        </g>
      )
    case 'tpms':
      return (
        <g {...line}>
          <path d="M19 11c-13 13-13 27-3 38h32c10-11 10-25-3-38" />
          <path d="M18 49v6M25 49v6M32 49v6M39 49v6M46 49v6" />
          <path d="M32 18v14" strokeWidth="5" />
          <circle cx="32" cy="40" r="3" fill="currentColor" stroke="none" />
        </g>
      )
    case 'traction':
      return (
        <g {...line}>
          <path d="M19 22l4-10h18l4 10M14 22h36c2 0 3 1 3 3v9H11v-9c0-2 1-3 3-3zM15 34v5h6v-5M43 34v5h6v-5" />
          <path d="M18 28h4M42 28h4" />
          <path d="M20 44c-7 4 5 7-3 13M33 44c-7 4 5 7-3 13M39 44c-7 4 5 7-3 13M52 44c-7 4 5 7-3 13" strokeWidth="3" />
        </g>
      )
    default:
      return (
        <g {...line}>
          <circle cx="22" cy="14" r="6" fill="currentColor" stroke="none" />
          <path d="M20 25 14 45h20l10 12" strokeWidth="6" />
          <path d="M23 30l9 6" strokeWidth="5" />
          <circle cx="46" cy="30" r="10.500" />
          <path d="M10 26 5 51h11" />
        </g>
      )
  }
}

const f = (value: number) => Math.round(value * 100) / 100
const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180
  return [f(cx + r * Math.cos(a)), f(cy + r * Math.sin(a))]
}
const arc = (cx: number, cy: number, r: number, from: number, to: number) => {
  const [x1, y1] = polar(cx, cy, r, from)
  const [x2, y2] = polar(cx, cy, r, to)
  return `M${x1} ${y1}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`
}

function Dial({ id, cx, cy, r, sweep, max, major, minor, value, unit, red, shake }: {
  id: string; cx: number; cy: number; r: number; sweep: number; max: number; major: number; minor: number; value: number; unit: string; red?: number; shake?: boolean
}) {
  const angle = (amount: number) => -sweep + (amount / max) * sweep * 2
  const steps = Array.from({ length: Math.round(max / minor) + 1 }, (_, index) => index * minor)
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + 24} fill={`url(#${id}-ring)`} />
      <circle cx={cx} cy={cy} r={r + 15} fill="#05090f" />
      <circle cx={cx} cy={cy} r={r + 13} fill={`url(#${id}-face)`} />
      <path d={arc(cx, cy, r, -sweep, sweep)} fill="none" stroke="#4396FF" strokeOpacity=".5" strokeWidth="3" />
      {red !== undefined && <path d={arc(cx, cy, r - 5, angle(red), sweep)} fill="none" stroke={RED} strokeWidth="9" />}
      {steps.map((amount) => {
        const big = Math.abs(amount / major - Math.round(amount / major)) < 0.001
        const [x1, y1] = polar(cx, cy, r, angle(amount))
        const [x2, y2] = polar(cx, cy, r - (big ? 24 : 12), angle(amount))
        return <path key={amount} d={`M${x1} ${y1}L${x2} ${y2}`} stroke={red !== undefined && amount >= red ? '#ff8b82' : '#fff'} strokeOpacity={big ? 1 : 0.55} strokeWidth={big ? 5 : 2.5} />
      })}
      {steps.filter((amount) => Math.abs(amount / major - Math.round(amount / major)) < 0.001).map((amount) => {
        const [x, y] = polar(cx, cy, r - 52, angle(amount))
        return <text key={amount} x={x} y={y + 12} textAnchor="middle" fontSize="35" fontWeight="700" fill="#F4F6F8">{amount}</text>
      })}
      <text x={cx} y={cy + r * 0.62} textAnchor="middle" fontSize="22" fontWeight="600" fill="#B8C4D1">{unit}</text>
      <g className={shake ? 'animate-pulse motion-reduce:animate-none' : ''}>
        <g style={{ transform: `rotate(${angle(value)}deg)`, transformOrigin: `${cx}px ${cy}px`, transition: 'transform 780ms cubic-bezier(.3,.9,.35,1)' }}>
          <path d={`M${cx - 6} ${cy + 34}L${cx - 2.5} ${cy - r + 20}h5L${cx + 6} ${cy + 34}z`} fill="#4396FF" />
          <path d={`M${cx - 1.4} ${cy}L${cx - 0.8} ${cy - r + 24}h1.6L${cx + 1.4} ${cy}z`} fill="#fff" />
        </g>
      </g>
      <circle cx={cx} cy={cy} r="27" fill={`url(#${id}-ring)`} />
      <circle cx={cx} cy={cy} r="21" fill="#0d1523" />
    </g>
  )
}

function SmallGauge({ id, cx, cy, value, marks, icon, hot }: { id: string; cx: number; cy: number; value: number; marks: [string, string]; icon: 'fuel' | 'temp'; hot?: boolean }) {
  const r = 78
  return (
    <g>
      <path d={arc(cx, cy, r, -62, 62)} fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="4" />
      <path d={icon === 'fuel' ? arc(cx, cy, r - 5, -62, -44) : arc(cx, cy, r - 5, 44, 62)} fill="none" stroke={RED} strokeWidth="8" />
      {[-62, -31, 0, 31, 62].map((deg) => {
        const [x1, y1] = polar(cx, cy, r, deg)
        const [x2, y2] = polar(cx, cy, r - 15, deg)
        return <path key={deg} d={`M${x1} ${y1}L${x2} ${y2}`} stroke="#fff" strokeWidth="4" />
      })}
      <text x={cx - 87} y={cy - 6} textAnchor="middle" fontSize="28" fontWeight="700" fill="#F4F6F8">{marks[0]}</text>
      <text x={cx + 87} y={cy - 6} textAnchor="middle" fontSize="28" fontWeight="700" fill={hot ? RED : '#F4F6F8'}>{marks[1]}</text>
      <g style={{ transform: `rotate(${-62 + value * 124}deg)`, transformOrigin: `${cx}px ${cy}px`, transition: 'transform 900ms cubic-bezier(.3,.9,.35,1)' }}>
        <path d={`M${cx - 4} ${cy}L${cx - 1.6} ${cy - r + 10}h3.200L${cx + 4} ${cy}z`} fill="#4396FF" />
      </g>
      <circle cx={cx} cy={cy} r="12" fill={`url(#${id}-ring)`} />
      <g transform={`translate(${cx - 15} ${cy + 18})`} fill="none" stroke="#B8C4D1" strokeWidth="2.600" strokeLinejoin="round">
        {icon === 'fuel'
          ? <path d="M5 26V4h13v22zM5 13h13M18 14h4v8c0 3 4 3 4 0V10l-4-4" />
          : <path d="M15 2v14M15 5h6M15 10h6M3 20c4-3 6-3 9 0s6 3 9 0 4-2 6-1M3 27c4-3 6-3 9 0s6 3 9 0 4-2 6-1" />}
      </g>
    </g>
  )
}

const CELL = 134
const cellX = (index: number) => 37 + index * CELL

/** A working gauge cluster. Every lamp can be tapped; needles and lamps run a self-test when it opens. */
export function InstrumentCluster({ active, mode = 'steady', picked = [], start = 0, still = false, disabled = false, onTap }: {
  active: string | null
  mode?: LightMode
  picked?: string[]
  /** Bump to run the start-up sweep again. 0 skips it. */
  start?: number
  still?: boolean
  disabled?: boolean
  onTap?: (id: string) => void
}) {
  const id = useId().replace(/:/g, '')
  const { tx } = useLocale()
  const [phase, setPhase] = useState<'rest' | 'sweep'>('rest')
  useEffect(() => {
    if (!start || still) return
    setPhase('sweep')
    const timer = window.setTimeout(() => setPhase('rest'), 1050)
    return () => window.clearTimeout(timer)
  }, [start, still])

  const sweep = phase === 'sweep'
  const current = WARNING_LIGHTS.find((item) => item.id === active)
  const flashing = Boolean(current?.modes && mode === 'flashing')
  const lamp = (color: 'red' | 'amber') => (color === 'red' ? RED : AMBER)

  return (
    <svg viewBox="0 0 1280 760" className="block h-full w-full select-none [font-family:var(--font-industrial),Arial,sans-serif]" role="group" aria-label={tx('Dashboard warning lights')}>
      <defs>
        <linearGradient id={`${id}-ring`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F4F6F8" /><stop offset=".3" stopColor="#6d7c8f" /><stop offset=".55" stopColor="#dfe6ee" /><stop offset="1" stopColor="#3a4657" />
        </linearGradient>
        <radialGradient id={`${id}-face`} cx=".5" cy=".42" r=".62">
          <stop offset="0" stopColor="#1b2a41" /><stop offset=".62" stopColor="#0c1422" /><stop offset="1" stopColor="#05090f" />
        </radialGradient>
        <linearGradient id={`${id}-panel`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a2434" /><stop offset=".5" stopColor="#0b111b" /><stop offset="1" stopColor="#05080e" /></linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".1" /><stop offset=".35" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <filter id={`${id}-glow`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" /></filter>
        <radialGradient id={`${id}-red`}><stop offset="0" stopColor={RED} stopOpacity=".5" /><stop offset="1" stopColor={RED} stopOpacity="0" /></radialGradient>
        <radialGradient id={`${id}-amber`}><stop offset="0" stopColor={AMBER} stopOpacity=".46" /><stop offset="1" stopColor={AMBER} stopOpacity="0" /></radialGradient>
      </defs>

      {/* Binnacle */}
      <path d="M22 742V250C22 92 170 20 340 20h600c170 0 318 72 318 230v492z" fill={`url(#${id}-panel)`} stroke="#33425a" strokeWidth="3" />
      <path d="M40 728V256C40 108 182 38 344 38h592c162 0 304 70 304 218v472z" fill="#070c14" />

      <Dial id={id} cx={290} cy={292} r={192} sweep={122} max={7} major={1} minor={0.25} value={sweep ? 7 : 0.8} unit="RPM x 1000" red={6} shake={active === 'check-engine' && flashing} />
      <Dial id={id} cx={990} cy={292} r={192} sweep={122} max={120} major={20} minor={5} value={sweep ? 120 : 0} unit="MPH" />
      <SmallGauge id={id} cx={640} cy={150} value={sweep ? 1 : 0.68} marks={['E', 'F']} icon="fuel" />
      <SmallGauge id={id} cx={640} cy={292} value={sweep ? 1 : active === 'coolant' ? 0.97 : 0.48} marks={['C', 'H']} icon="temp" hot={active === 'coolant'} />

      {/* Message screen */}
      <rect x="516" y="372" width="248" height="126" rx="10" fill="#0a1a33" stroke="#2b4569" strokeWidth="2" />
      {current && !sweep ? (
        <>
          <text x="640" y="424" textAnchor="middle" fontSize={tx(current.label).length > 13 ? 31 : 40} fontWeight="800" fill={lamp(current.color)}>{tx(current.label).toUpperCase()}</text>
          <text x="640" y="470" textAnchor="middle" fontSize="27" fontWeight="600" fill="#dbe6f2">{current.modes ? (flashing ? tx('FLASHING') : tx('STEADY')) : tx('LIGHT ON')}</text>
        </>
      ) : (
        <>
          <text x="640" y="426" textAnchor="middle" fontSize="38" fontWeight="800" fill="#F4F6F8">{sweep ? tx('CHECKING') : tx('TAP A LIGHT')}</text>
          <text x="640" y="471" textAnchor="middle" fontSize="28" fontWeight="600" fill="#7fb4ff">{sweep ? tx('ALL SYSTEMS') : 'P   R   N   D'}</text>
        </>
      )}

      {/* Lamps */}
      <rect x="34" y="546" width="1212" height="166" rx="16" fill="#04070c" stroke="#263349" strokeWidth="2" />
      {WARNING_LIGHTS.map((item, index) => {
        const on = sweep || active === item.id
        const kept = picked.includes(item.id)
        const lit = on || kept
        const x = cellX(index)
        const symbol = <g transform={`translate(${x + CELL / 2 - 45} 572) scale(1.41)`}><LampSymbol id={item.id} /></g>
        return (
          <g
            key={item.id}
            data-light={item.id}
            role={onTap ? 'button' : undefined}
            tabIndex={onTap && !disabled ? 0 : undefined}
            aria-label={`${tx(item.label)} ${tx('light')}`}
            aria-pressed={active === item.id}
            onClick={() => onTap?.(item.id)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              onTap?.(item.id)
            }}
            className={`group outline-none [-webkit-tap-highlight-color:transparent] ${onTap ? 'cursor-pointer' : ''}`}
          >
            <rect x={x + 3} y="552" width={CELL - 6} height="154" rx="12" fill="#fff" className={`transition-opacity duration-150 group-focus-visible:opacity-20 ${active === item.id ? 'opacity-[0.07]' : 'opacity-0 group-hover:opacity-10'}`} />
            <g style={{ color: lamp(item.color), animation: active === item.id && flashing && !still ? 'lamp-flash 1s steps(1) infinite' : undefined }}>
              {lit && <ellipse cx={x + CELL / 2} cy="617" rx="74" ry="78" fill={`url(#${id}-${item.color})`} />}
              {lit && <g filter={`url(#${id}-glow)`} opacity=".85">{symbol}</g>}
              {lit && symbol}
            </g>
            {!lit && <g style={{ color: '#8796ab' }} className="opacity-60 transition-opacity group-hover:opacity-100">{symbol}</g>}
            {active === item.id && flashing && !still && <g style={{ color: '#8796ab' }} opacity=".25">{symbol}</g>}
            {kept && (
              <g transform={`translate(${x + CELL - 20} 566)`}>
                <circle r="15" fill="#1769E0" stroke="#fff" strokeWidth="2.500" />
                <path d="M-6.500 0.500-2 5 7-5" fill="none" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            )}
          </g>
        )
      })}
      <path d="M40 728V256C40 108 182 38 344 38h592c162 0 304 70 304 218v60C900 120 420 160 40 420z" fill={`url(#${id}-glass)`} className="pointer-events-none" />
      <style>{'@keyframes lamp-flash{0%{opacity:1}55%{opacity:0}}'}</style>
    </svg>
  )
}
