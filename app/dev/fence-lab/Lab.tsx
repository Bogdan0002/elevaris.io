'use client'

import { useEffect, useRef } from 'react'
import { STYLES } from '@/lib/fence/catalog'
import { plainDesign } from '@/lib/fence/design'
import { newGate } from '@/lib/fence/gates'
import { SAMPLE_PROPERTY, type Property } from '@/lib/fence/property'
import { suggestRoute } from '@/lib/fence/suggest'
import { INVENTED_SLOPE } from '@/lib/fence/terrain-samples'
import { SAMPLE_GATE_FT, SAMPLE_ROUTE, YARD } from '@/lib/fence/yard'

/** An invented lot, turned like real ones are, with an angled house on a slope. */
function lot(): Property {
  const source = { name: 'Invented lot for tests' }
  const turn = ([e, n]: number[]) => ({ eastFt: e * Math.cos(0.4) - n * Math.sin(0.4), northFt: e * Math.sin(0.4) + n * Math.cos(0.4) })
  const house = (points: number[][], wallFt: number | null, ridgeFt: number | null, roof: 'hip' | 'gable' | null) => ({ ring: points.map(turn), wallFt, ridgeFt, roof, source })
  return {
    kind: 'real', street: 0, terrain: INVENTED_SLOPE,
    lot: { ring: [[-40, -55], [42, -55], [42, 65], [-40, 65]].map(turn), holes: [], source },
    house: house([[-26, -28], [26, -28], [26, 4], [6, 4], [6, 16], [-26, 16]], null, null, null),
    others: [house([[24, 44], [36, 44], [36, 54], [24, 54]], 8, 11, 'gable')],
  }
}

export default function Lab({ yard, real = false }: { yard: boolean; real?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let stage: { dispose: () => void } | undefined
    let gone = false
    const events = {
      onReady: () => { document.documentElement.dataset.lab = 'ready' },
      onLost: () => { document.documentElement.dataset.lab = 'lost' },
    }
    void (async () => {
      const { createStage, shownLook } = await import('@/components/templates/fence/v1/scene/stage')
      const { createYardStage } = await import('@/components/templates/fence/v1/scene/yardStage')
      if (gone || !canvas.current) return
      const points = SAMPLE_ROUTE.map(([eastFt, northFt], i) => ({ id: `p${i}`, eastFt, northFt }))
      const gate = { ...newGate('g'), placement: { fromId: 'p0', toId: 'p1', centerFromStartFt: SAMPLE_GATE_FT } }
      const property = real ? lot() : undefined
      const idea = property && suggestRoute({ lot: property.lot!, house: property.house, street: 0, choice: 'backyard', returns: true })
      if (idea) console.info(JSON.stringify(idea))
      const sketch = idea?.ok
        ? { source: 'live-map' as const, closed: idea.closed, skipped: idea.skipped.map((i) => `p${i}>p${(i + 1) % idea.points.length}`), points: idea.points.map((p, i) => ({ id: `p${i}`, ...p })), gates: [{ ...gate, placement: { ...gate.placement, fromId: 'p1', toId: 'p2' } }] }
        : { source: 'sample' as const, closed: false, skipped: [], points, gates: [gate] }
      Object.assign(window, { labTools: { STYLES, YARD, plainDesign, shownLook, createYardStage, newGate, sketch, SAMPLE_PROPERTY, canvas: canvas.current } })
      stage = yard
        ? createYardStage(canvas.current, { design: plainDesign('vinyl-privacy'), sketch, property, ...events })
        : createStage(canvas.current, { look: shownLook({ design: plainDesign('vinyl-privacy'), gates: [{ kind: 'walk', widthFt: 4 }] }), ...events })
      Object.assign(window, { lab: stage })
    })()
    return () => { gone = true; stage?.dispose() }
  }, [yard, real])
  return <canvas ref={canvas} style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', zIndex: 99 }} />
}
