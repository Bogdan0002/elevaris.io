// Renders the planner's sample yard from straight above, from the same 3D yard the fence stands in.
// Needs the dev server with the planner on:  FENCE_PLANNER=on npx next dev -p 3210
// then:  node scripts/fence-yard-picture.mjs [http://localhost:3210]
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:3210'
const out = 'public/fence/yard'
// YARD.picture in lib/fence/yard.ts
const block = { west: -70, east: 150, south: -80, north: 110 }
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('console', (message) => { if (message.type() === 'warning' || message.type() === 'error') console.log(message.text().slice(0, 600)) })
await page.goto(`${base}/p/mangrove-line-fence-tampa-demo/plan?view=plan`, { timeout: 120_000 })
await page.getByRole('button', { name: 'Load sample route' }).first().click({ timeout: 120_000 })
await page.getByRole('button', { name: 'See in 3D' }).click()
await page.waitForSelector('canvas[data-live]', { timeout: 120_000 })
for (const [name, width, quality] of [['aerial', 2640, 0.8], ['aerial-s', 1400, 0.76]]) {
  const height = Math.round((width * (block.north - block.south)) / (block.east - block.west))
  const data = await page.evaluate((options) => window.__yardStage.aerial(options).toDataURL('image/webp', options.quality), { ...block, width, height, passes: 96, quality })
  const file = Buffer.from(data.split(',')[1], 'base64')
  writeFileSync(`${out}/${name}.webp`, file)
  console.log(name, `${width}x${height}`, `${Math.round(file.length / 1024)} KB`)
}
await browser.close()
