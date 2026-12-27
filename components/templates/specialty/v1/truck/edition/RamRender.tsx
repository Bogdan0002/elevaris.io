'use client'

import { useId } from 'react'
import { TruckRender } from '../TruckRender'
import { original, paints, renderBuild, signature, type Concept } from './options'

const skin = {
  source: '/truck-studio/ram/profile.webp',
  label: 'RAM crew cab concept in side profile',
  body: 'M48 530L60 520L56 412Q72 343 391 333L417 340L577 238L605 227L618 210L637 206L640 214Q787 202 1008 209Q1062 201 1075 223Q1094 268 1109 355L1607 353L1619 379L1620 522L1636 533Q1637 581 1620 604L1468 626C1451 495 1417 458 1332 461C1247 458 1202 495 1175 634H451C427 501 401 463 304 464C198 464 174 512 151 645L83 640Q52 629 48 530Z',
  arches: 'M151 645C174 512 198 464 304 464C401 463 427 501 451 634M1175 634C1202 495 1247 458 1332 461C1417 458 1451 495 1468 626',
  glass: 'M485 369Q482 347 528 316L626 250Q655 228 752 229H988Q1014 229 1019 255L1034 349Q1034 363 1018 364Z',
  trim: 'M50 414H184L192 426L166 471L49 480Z M1557 489L1573 394L1626 384V489Z M64 554H123V599H64Z M688 398H765V423H688Z M974 397H1052V422H974Z M1108 351H1610V362H1108Z',
  paint: 'M40 190H1650V646H40Z',
  runningBoard: '',
}

function Equipment({ extras }: { extras: number[] }) {
  const id = 'rack' + useId().replace(/:/g,'')
  const metal = 'url(#' + id + ')'
  const flares = 'M153 626C172 516 202 455 304 455C403 455 427 508 451 625M1176 626C1197 495 1248 452 1332 452C1418 452 1453 496 1469 616'
  return <g strokeLinejoin="round" data-equipment={extras.join(',')}>
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="#999ca0"/><stop offset=".15" stopColor="#3b3e40"/><stop offset=".48" stopColor="#181a1b"/><stop offset=".86" stopColor="#08090a"/><stop offset="1" stopColor="#4a4b4c"/>
      </linearGradient>
    </defs>
    {extras.includes(0) && <g>
      <path d="M518 628V663H574V628M1000 628V663H1047V628" fill="#121314" stroke="#26282a" strokeWidth="4"/>
      <rect x="453" y="655" width="651" height="23" rx="9" fill={metal} stroke="black" strokeWidth="3"/>
      <path d="M482 655H751M808 655H1078" stroke="#47484c" strokeWidth="7" strokeDasharray="3 2"/>
    </g>}
    {extras.includes(1) && <g fill="none">
      <path d={flares} stroke="#08090a" strokeWidth="28"/>
      <path d={flares} stroke={metal} strokeWidth="23"/>
      <path d={flares} stroke="#131519" strokeWidth="13"/>
      <path d={flares} stroke="#757779" strokeWidth="4" strokeDasharray="3 49"/>
    </g>}
    {extras.includes(2) && <g fill="#090a0d" stroke="#25272a" strokeWidth="3">
      <path d="M461 580L1096 574L1088 619H473Z M1099 613L1104 573L1177 565L1166 617Z"/>
      <path d="M492 353Q589 266 644 242Q690 220 988 226Q1021 226 1024 245L1039 350" fill="none" stroke="#0a0b0c" strokeWidth="12"/>
      <rect x="688" y="400" width="75" height="22" rx="8"/><rect x="976" y="398" width="75" height="22" rx="8"/>
      <path d="M57 539H154L145 634H87L60 599H120V554H57Z M1556 538H1634L1622 600L1540 610Z" fill={metal}/>
    </g>}
    {extras.includes(3) && <g>
      <path d="M628 218L641 188H690L714 207" fill="#101214" stroke="#55595d" strokeWidth="3"/>
      <rect x="594" y="170" width="90" height="34" rx="7" fill={metal} stroke="#131416" strokeWidth="4"/>
      <path d="M593 174V199" stroke="#edf9ff" strokeWidth="9"/><path d="M615 178H677M615 185H677M615 192H677" stroke="#555960" strokeWidth="3"/>
    </g>}
    {extras.includes(4) && <g>
      <path d="M82 636L25 610L10 462Q12 449 27 449H57M14 535H66" fill="none" stroke="#08090b" strokeWidth="22"/>
      <path d="M82 636L25 610L10 462Q12 449 27 449H57M14 535H66" fill="none" stroke={metal} strokeWidth="16"/>
      <path d="M20 607L5 464" stroke="#777b80" strokeWidth="3"/>
      <path d="M12 527L65 531V595H24Z" fill={metal}/>
    </g>}
    {extras.includes(5) && <g>
      <path d="M1131 354L1110 224H1155L1330 354H1289L1162 264L1183 354Z" fill="#181a1d" stroke="#08090b" strokeWidth="7"/>
      <path d="M1134 351L1117 228H1152L1321 351" fill="none" stroke={metal} strokeWidth="16"/>
      <path d="M1128 353L1190 301L1265 356ZM1264 354H1378" fill="#151619" stroke="#35383c" strokeWidth="6"/>
      <path d="M1162 339H1219" stroke="#cc1018" strokeWidth="5"/>
    </g>}
  </g>
}

export function RamRender({ build }: { build: Concept }) {
  return <TruckRender build={renderBuild(build)} skin={skin} color={paints[build.paint].hex}>
    <Equipment extras={build.extras}/>
  </TruckRender>
}

export function EditionPick({ tapped }: { tapped: boolean }) {
  return <>
    <p className="text-xs font-semibold text-slate-500">RAM 1500 · Concept</p>
    <div className="my-2 rounded-lg bg-slate-300 p-2"><RamRender build={tapped ? signature : original}/></div>
    <p className="text-sm font-bold text-slate-900">{tapped ? 'Elevated · Bronze wheels · Flares' : 'Factory · Silver wheels'}</p>
  </>
}
