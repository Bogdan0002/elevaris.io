'use client'

import { useState, type ReactNode } from 'react'
import { ChevronsLeftRight } from 'lucide-react'

export function Comparison({ before, children, compare, labels = ['Factory','Your build'], styles: s, sliderLabel }: {
  before: ReactNode
  children: ReactNode
  compare: boolean
  labels?: [string, string]
  sliderLabel?: string
  styles: Record<string, string>
}) {
  const [split, setSplit] = useState(50)
  return (
    <div className={s.comparison}>
      <div className={s.scene} data-after>{children}</div>
      {compare && <>
        <div className={s.scene} data-before style={{ position: 'absolute', inset: 0, clipPath: `inset(0 ${100-split}% 0 0)` }}>
          {before}
        </div>
        <div className={s.compareLabels}><span>{labels[0]}</span><span>{labels[1]}</span></div>
        <span className={s.divider} style={{ left: split + '%' }}><ChevronsLeftRight/></span>
        <input aria-label={sliderLabel || 'Compare factory and custom truck'} aria-valuetext={split + '% ' + labels[0].toLowerCase()} type="range" min="0" max="100" value={split} onChange={event => setSplit(event.target.valueAsNumber)}/>
      </>}
    </div>
  )
}
