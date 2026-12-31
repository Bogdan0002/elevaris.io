'use client'

import { useEffect } from 'react'
import { createFenceModels } from '@/components/templates/fence/v1/scene/modules'
import { googleMaps } from '@/components/templates/fence/v1/googleMaps'
import { cameraFor } from '@/lib/fence/map/camera'
import { plainDesign } from '@/lib/fence/design'
import { newGate } from '@/lib/fence/gates'
import * as placement from '@/lib/fence/placement'
import * as route from '@/lib/fence/route'

/** The pieces without the page, for trying things out in the console. */
export default function Bench({ mapKey }: { mapKey: string }) {
  useEffect(() => { Object.assign(window, { bench: { createFenceModels, provider: googleMaps(mapKey), cameraFor, plainDesign, newGate, ...placement, ...route } }) }, [mapKey])
  return <div id="bench" style={{ position: 'fixed', inset: 0, zIndex: 99, background: '#334' }} />
}