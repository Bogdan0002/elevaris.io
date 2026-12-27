'use client'

import { memo, useId, type ReactNode } from 'react'
import { outline } from '@/lib/previews/specialty/parts-map'
import { axles, featured, factory, geometry, ground, paints, type Build } from './build'

// Like VehicleStage, every mask is traced in the original render's coordinate space.
// Paint is a tone curve on the sheet metal. Glass, mirrors, lights and trim keep their pixels.
const body = 'M52 535L76 524V389L96 366Q134 346 376 334H424L607 222Q631 203 910 205Q1006 202 1018 224Q1033 254 1044 358H1606L1616 393V524H1642L1636 583L1618 613L1457 604C1446 394 1210 409 1191 601L428 602C396 404 193 407 149 601L144 663H74V615L56 593Z'
const arches = 'M145 614C155 388 412 398 429 610H1190C1207 402 1445 390 1457 609'
const glass = outline([[471,383],[472,340],[490,308],[609,233],[653,226],[953,225],[977,234],[988,337],[967,355],[665,355],[630,380]])
const trim = 'M75 394H154V448L126 486V524H74Z M420 384H460L463 492H439L420 453Z M1564 386H1620V520H1570Z M53 539H113V586H53Z M694 390H762V419H694Z M941 390H1007V418H941Z M1045 348H1607V361H1045Z'
const paint = 'M76 334H423L625 200H1016L1045 348H1644V582L1458 594L1190 593H427L151 605L50 613V528L76 520Z'
const runningBoard = 'M450 625H523V592H557V625H944V592H977V625H1048V644H450Z'
const motion = 'transition-transform duration-500 ease-out motion-reduce:transition-none'

// The contact sheet has slightly different rim diameters. Sample tire walls and rims
// independently so selecting a tire never changes the chosen wheel.
const centers = [[313,309,207], [939,308,220], [313,934,203], [939,934,211]]
function Cutout({ index, tire = false }: { index: number; tire?: boolean }) {
  const [x,y,r] = centers[index]
  const radius = tire ? 295 : r
  return <image href="/truck-studio/wheels.webp" x={-x} y={-y} width="1254" height="1254" transform={`scale(${100/radius})`} />
}

export function WheelSample({ index, wheel }: { index: number; wheel?: number }) {
  const id = 'rim' + useId().replace(/:/g,'')
  return <svg viewBox="-100 -100 200 200" className="rounded-full" aria-hidden>
    <Cutout index={index} tire={wheel !== undefined}/>
    {wheel !== undefined && <>
      <clipPath id={id}><circle r="100"/></clipPath>
      <g transform={`scale(${[.71,.76,.71][index]})`} clipPath={`url(#${id})`}><Cutout index={wheel}/></g>
    </>}
  </svg>
}

function Axle({ x, travel, id }: { x: number; travel: number; id: string }) {
  const sign = x === axles[0] ? 1 : -1
  const armAngle = -Math.atan((34 + travel) / 242) * 180 / Math.PI
  return (
    <g transform={`translate(${x} 635) scale(${sign} 1)`}>
      <g className={motion} style={{ transform: `rotate(${armAngle}deg)` }}>
        <path d="M10 -28H100L262 -11L268 4L241 11L16 8Z" fill={`url(#${id}steel)`} stroke="#08090b" strokeWidth="5" />
        <path d="M100 -18L238 -6L110 -7Z" fill="#101214" />
        <circle cx="248" r="13" fill="#0c0e0e" stroke="#52565a" strokeWidth="5" />
        <circle cx="248" r="6" fill="#919594" />
      </g>
      <g className={motion} style={{ transform: `scaleY(${1+travel/185})` }}>
        <path d="M19 -190L62 -30" stroke="#171817" strokeWidth="17" />
        <path d="M19 -190L62 -30" stroke="#9e9f9e" strokeWidth="9" />
        <path d="M19 -190L35 -130" stroke="#282d2e" strokeWidth="22" />
        <path d="M20 -190L36 -130" stroke="#b4b8b8" strokeWidth="6" />
        {Array.from({ length: 10 }, (_, n) => <path key={n} d={`M-42 ${-183+n*14}q16 8 42 8`} stroke={`url(#${id}coil)`} strokeWidth="8" strokeLinecap="round" />)}
      </g>
    </g>
  )
}

const ford = { body, arches, glass, trim, paint, runningBoard, source: '/truck-studio/super-duty.webp', label: 'Ford F-250 crew cab side profile' }
interface RenderProps {
  build: Build
  skin?: typeof ford
  color?: string
  children?: ReactNode
}

export const TruckRender = memo(function TruckRender({ build, skin = ford, color, children }: RenderProps) {
  const { body, arches, glass, trim, paint, runningBoard, source, label } = skin
  const id = 'truck' + useId().replace(/:/g,'')
  const { radius, hub, shift, angle, travel } = geometry(build)
  const rgb = (color || paints[build.paint].hex).slice(1).match(/../g)!.map(s => parseInt(s,16)/255)
  const curve = (c: number) => [0, c*.21, c*.55, c, .52+c*.52, 1].join(' ')
  return (
    <svg viewBox="-28 74 1730 758" width="100%" role="img" aria-label={label} className="block select-none">
      <defs>
        <clipPath id={id+'body'}><path d={body}/>{runningBoard && <path d={runningBoard}/>}</clipPath>
        <mask id={id+'paint'} maskUnits="userSpaceOnUse" x="0" y="0" width="1672" height="941">
          <path d={paint} fill="white"/><path d={glass} fill="black"/><path d={trim} fill="black"/>
        </mask>
        <filter id={id+'color'} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
          <feComponentTransfer>
            <feFuncR type="table" tableValues={curve(rgb[0])}/>
            <feFuncG type="table" tableValues={curve(rgb[1])}/>
            <feFuncB type="table" tableValues={curve(rgb[2])}/>
          </feComponentTransfer>
        </filter>
        <linearGradient id={id+'steel'} x2="0" y2="1"><stop stopColor="#727575"/><stop offset=".22" stopColor="#323535"/><stop offset="1" stopColor="#0d0e10"/></linearGradient>
        <linearGradient id={id+'coil'}><stop stopColor="#202426"/><stop offset=".46" stopColor="#9b9f9f"/><stop offset="1" stopColor="#171919"/></linearGradient>
        <radialGradient id={id+'shadow'}><stop stopOpacity=".96"/><stop offset=".64" stopOpacity=".7"/><stop offset="1" stopOpacity="0"/></radialGradient>
        <clipPath id={id+'circle'}><circle r="100"/></clipPath>
        <image id={id+'metal'} href={source} width="1672" height="941"/>
        <g id={id+'wheel'} clipPath={`url(#${id}circle)`}>
          <Cutout index={build.tire} tire/>
          <g transform={`scale(${[.71,.76,.71][build.tire]})`} clipPath={`url(#${id}circle)`}>
            <Cutout index={build.wheel}/>
          </g>
        </g>
      </defs>
      <ellipse cx="835" cy="747" rx="840" ry="55" fill={`url(#${id}shadow)`}/>
      {axles.map(x => <ellipse key={x} cx={x} cy={ground} rx="179" ry="18" fill={`url(#${id}shadow)`}/>)}
      <g data-truck-body className={motion} style={{ transformOrigin: '1326px 635px', transform: `translateY(${shift}px) rotate(${angle}deg)` }}>
        <path d="M108 537L183 426H377L460 565H1152L1248 427H1415L1588 529V608H1441L1328 525L1174 623H421L316 525L159 634Z" fill="#080a0b"/>
        <path d="M115 542H1590V600H1149L1078 632H477L411 622L133 609Z" fill="#131516" stroke="#080909" strokeWidth="8"/>
        <path d="M188 569L532 612H1110L1488 568" fill="none" stroke="#292c2c" strokeWidth="10"/>
        <g clipPath={`url(#${id}body)`}>
          <use href={'#'+id+'metal'}/>
          <use href={'#'+id+'metal'} mask={`url(#${id}paint)`} filter={`url(#${id}color)`}/>
        </g>
        <path d={arches} fill="none" stroke="#050606" strokeWidth="5"/>
        {children}
      </g>
      {axles.map((x, i) => <g key={x}>
        <g transform={`translate(0 ${hub-635})`}><Axle x={x} id={id} travel={travel[i]}/></g>
        <use data-truck-wheel href={'#'+id+'wheel'} transform={`translate(${x} ${hub}) scale(${radius/100})`}/>
      </g>)}
    </svg>
  )
})

export function BuildPick({ tapped }: { tapped: boolean }) {
  return <>
    <p className="text-xs font-semibold text-slate-500">Build your truck · Ford F-250</p>
    <div className="my-2 rounded-lg bg-[#202426] p-2"><TruckRender build={tapped ? featured : factory}/></div>
    <p className="text-sm font-bold text-slate-900">{tapped ? '4-inch lift · Matte black wheels' : 'Stock · Factory silver wheels'}</p>
  </>
}
