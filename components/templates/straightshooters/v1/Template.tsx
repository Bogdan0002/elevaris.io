import { Fraunces, Source_Sans_3 } from 'next/font/google'
import type { PreviewConfig } from '@/lib/previews/types'
import { Site } from './Site'

const display = Fraunces({
  subsets: ['latin'],
  variable: '--font-ss-display',
  display: 'swap',
})

const sans = Source_Sans_3({
  subsets: ['latin'],
  variable: '--font-ss-sans',
  display: 'swap',
})

export default function StraightshootersTemplate({
  config,
  embedded = false,
  area,
}: {
  config: PreviewConfig
  embedded?: boolean
  area?: string
}) {
  return (
    <div className={`${display.variable} ${sans.variable}`}>
      <Site config={config} embedded={embedded} area={area} />
    </div>
  )
}
