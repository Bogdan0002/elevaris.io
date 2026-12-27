'use client'

import { motion } from 'framer-motion'
import { DamageDefs, DamageMark } from '@/components/templates/specialty/v1/DamageMark'
import { PARTS_SCENES } from '@/lib/previews/specialty/parts-map'
import { TOOL_LOOKS } from '@/components/templates/specialty/v1/tool-fx'
import type { RoomKey } from '@/lib/previews/specialty/types'
import type { SmartWebsiteCopy } from '@/lib/previews/value-offer'

const Result = ({ show, label, detail }: { show: boolean; label: string; detail: string }) => (
  <div className="mt-2 flex h-10 items-center">
    {show && (
      <p className="text-sm leading-tight text-slate-900">
        <span className="block font-bold">{label}</span>
        <span className="text-xs text-slate-600">{detail}</span>
      </p>
    )}
  </div>
)

/** The customer in the demo washing the same truck as the page behind it. */
export function WashPick({ wash, tapped, still }: { wash: NonNullable<SmartWebsiteCopy['wash']>; tapped: boolean; still: boolean }) {
  if (wash.room) return <RoomWash room={wash.room} wash={wash} tapped={tapped} still={still} />
  return <TruckWash wash={wash} tapped={tapped} still={still} />
}

/** Same idea with the room from the page. */
function RoomWash({ room, wash, tapped, still }: { room: RoomKey; wash: NonNullable<SmartWebsiteCopy['wash']>; tapped: boolean; still: boolean }) {
  return (
    <>
      <p className="text-xs font-semibold text-slate-500">{wash.hint || 'Wipe it, then pick what yours needs'}</p>
      <div className="relative mt-1.5 h-[112px] overflow-hidden rounded-lg">
        <svg viewBox="0 190 1280 430" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden>
          <image href={`/room-studio/${room}-clean.webp`} width={1280} height={720} />
          <clipPath id="demo-room">
            <motion.rect y="0" height={720} width={1280} initial={{ x: still ? 1280 : 0 }} animate={{ x: 1280 }} transition={{ duration: still ? 0 : 1.9, ease: 'easeInOut', delay: 0.3 }} />
          </clipPath>
          <image href={`/room-studio/${room}-dirty.webp`} width={1280} height={720} clipPath="url(#demo-room)" />
        </svg>
        {wash.tool && !still && (
          // eslint-disable-next-line @next/next/no-img-element
          <motion.img src={TOOL_LOOKS[wash.tool].image} alt="" className="absolute top-4 h-28 w-28 max-w-none drop-shadow-lg" initial={{ left: '-10%', opacity: 1 }} animate={{ left: ['-10%', '100%'], opacity: [1, 1, 0] }} transition={{ duration: 1.9, ease: 'easeInOut', delay: 0.3 }} />
        )}
      </div>
      <Result show={tapped} label={wash.label} detail={wash.detail} />
    </>
  )
}

function TruckWash({ wash, tapped, still }: { wash: NonNullable<SmartWebsiteCopy['wash']>; tapped: boolean; still: boolean }) {
  const scene = PARTS_SCENES.truck.driver
  const [x, y, width, height] = scene.frame
  return (
    <>
      <p className="text-xs font-semibold text-slate-500">Wash it, then pick what yours needs</p>
      <div className="mt-1.5 h-[112px] overflow-hidden rounded-lg bg-[#171719] p-1">
        <svg viewBox={`${x} ${y} ${width} ${height}`} className="h-full w-full" aria-hidden>
          <image href={scene.image} width={scene.size[0]} height={scene.size[1]} />
          <clipPath id="demo-wash">
            <motion.rect y="0" height={scene.size[1]} width={scene.size[0]} initial={{ x: still ? scene.size[0] : 0 }} animate={{ x: scene.size[0] }} transition={{ duration: still ? 0 : 1.9, ease: 'easeInOut', delay: 0.3 }} />
          </clipPath>
          <image href="/detail-studio/truck-side-dirty.webp" width={scene.size[0]} height={scene.size[1]} clipPath="url(#demo-wash)" />
        </svg>
      </div>
      <Result show={tapped} label={wash.label} detail={wash.detail} />
    </>
  )
}

/** The customer in the demo marking a dent on the same truck as the page behind it. */
export function DamagePick({ damage, tapped }: { damage: NonNullable<SmartWebsiteCopy['damage']>; tapped: boolean }) {
  const scene = damage.rearCar ? PARTS_SCENES.car.rear : PARTS_SCENES.truck.driver
  // The spot and the kind of damage follow what the customer says happened.
  const said = `${damage.label} ${damage.detail}`.toLowerCase()
  const at = /fender|deer|hood|headlight/.test(said) ? 'fender-l' : /bumper|rear|behind|backed/.test(said) ? 'rear-bumper' : /\bbed\b/.test(said) ? 'bed-l' : 'door-fl'
  const kind = (['hail', 'rust', 'scratch', 'crack'] as const).find((item) => said.includes(item)) || 'dent'
  const part = scene.parts.find((item) => item.key === at)!
  return (
    <>
      <p className="text-xs font-semibold text-slate-500">Tap where it got hit</p>
      <div className="mt-1.5 h-[112px] overflow-hidden rounded-lg bg-[#171719] p-1">
        <svg viewBox={scene.frame.join(' ')} className="h-full w-full" aria-hidden>
          <defs><DamageDefs id="demo-damage" /></defs>
          <image href={scene.image} width={scene.size[0]} height={scene.size[1]} />
          {tapped && (
            <>
              <path d={part.d} fill="none" stroke="#FF6A55" strokeWidth="6" strokeLinejoin="round" />
              <g transform={`translate(${part.center[0]} ${part.center[1]}) scale(1.35)`}><DamageMark kind={kind} id="demo-damage" seed={9} /></g>
            </>
          )}
        </svg>
      </div>
      <Result show={tapped} label={damage.label} detail={damage.detail} />
    </>
  )
}
