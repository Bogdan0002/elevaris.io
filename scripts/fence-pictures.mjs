// Makes every still on the fence demo from the same live scene, so pictures and 3D can't drift apart.
// Needs the dev server:  npx next dev -p 3210   then   node scripts/fence-pictures.mjs [http://localhost:3210] [name filter]
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:3210'
const filter = process.argv[3] ?? ''
const out = 'public/fence'
mkdirSync(`${out}/designs`, { recursive: true })

const FINISHES = { white: 'vinyl-privacy', sand: 'vinyl-privacy', cedar: 'horizontal-wood', walnut: 'horizontal-wood', black: 'flat-top-aluminum', bronze: 'flat-top-aluminum' }
const design = (finish, height, gate = 'none') => ({ style: FINISHES[finish], finish, height, gate })
const jobs = []
const job = (name, width, height, options, quality = 0.84) => jobs.push({ name, quality, options: { width, height, passes: 160, ...options } })

for (const finish of Object.keys(FINISHES)) for (const height of [4, 6]) for (const gate of ['none', 'walk']) {
  const name = `designs/${finish}-${height}${gate === 'walk' ? '-gate' : ''}`
  job(name, 1200, 800, { design: design(finish, height, gate) }, 0.8)
  job(`${name}-tall`, 780, 1000, { design: design(finish, height, gate) }, 0.78)
  job(`${name}-s`, 360, 240, { design: design(finish, height, gate) }, 0.8)
}
job('hero', 1920, 1280, { design: design('white', 6) })
job('hero-s', 960, 640, { design: design('white', 6) })
job('card-vinyl', 900, 720, { design: design('white', 6), pose: { target: [1.0, 0.98, 0], around: 38, above: 5, distance: 4.9 } })
job('card-cedar', 900, 720, { design: design('cedar', 6), pose: { target: [1.5, 1.0, 0], around: 44, above: 4, distance: 3.7 } })
job('card-aluminum', 900, 720, { design: design('black', 4), pose: { target: [-0.4, 0.95, -0.6], around: 20, above: 5, distance: 5.4 } })
job('gate', 1920, 880, { design: design('cedar', 6, 'walk'), gateOpen: true, pose: { target: [0.35, 0.98, -0.3], around: 20, above: 5, distance: 6.0 } })
job('style-vinyl-privacy', 240, 160, { design: design('white', 6), pose: { target: [1.2, 1.15, 0], around: 30, above: 3, distance: 3.6 } }, 0.86)
job('style-horizontal-wood', 240, 160, { design: design('cedar', 6), pose: { target: [1.2, 1.15, 0], around: 30, above: 3, distance: 3.6 } }, 0.86)
job('style-flat-top-aluminum', 240, 160, { design: design('black', 4), pose: { target: [1.2, 0.85, 0], around: 30, above: 3, distance: 3.2 } }, 0.86)
for (const finish of Object.keys(FINISHES)) {
  const metal = FINISHES[finish] === 'flat-top-aluminum'
  job(`finish-${finish}`, 160, 160, { design: design(finish, 6), pose: { target: metal ? [2.4, 1.72, 0] : [2.2, 1.3, 0.05], around: 24, above: 4, distance: metal ? 0.75 : 1.0 } }, 0.88)
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(`${base}/p/mangrove-line-fence-tampa-demo?view=designer`)
await page.waitForSelector('canvas[data-live]', { timeout: 120_000 })
for (const { name, options, quality } of jobs.filter((item) => item.name.includes(filter))) {
  const data = await page.evaluate(({ options, quality }) => window.__fenceStage.picture(options).toDataURL('image/webp', quality), { options, quality })
  const file = Buffer.from(data.split(',')[1], 'base64')
  writeFileSync(`${out}/${name}.webp`, file)
  console.log(name, `${Math.round(file.length / 1024)} KB`)
}
await browser.close()
