// Makes every still on the fence pages from the live scenes, so pictures and 3D can't drift apart.
// Needs the dev server:  npx next dev -p 3240   then   node scripts/fence-pictures.mjs [http://localhost:3240] [name filter] [folder]
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:3240'
const filter = new RegExp(process.argv[3] ?? '.')
const out = process.argv[4] ?? 'public/fence'

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
const open = async (scene) => {
  await page.goto(`${base}/dev/fence-lab${scene}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await page.waitForFunction(() => document.documentElement.dataset.lab === 'ready', null, { timeout: 120_000 })
}

const walk = [{ kind: 'walk', widthFt: 4 }]
const drive = [{ kind: 'double', widthFt: 12 }]
const jobs = []
const job = (name, width, height, options, quality = 0.82) => jobs.push({ name, quality, options: { width, height, passes: 110, ...options } })

await open('')
const styles = await page.evaluate(() => Object.values(window.labTools.STYLES).map(({ id, finishes, defaultHeight }) => ({ id, finishes: finishes.map((item) => item.id), height: defaultHeight })))

// One picture per style and finish, from where the live view starts.
for (const { id, finishes, height } of styles) for (const finish of finishes) {
  const design = { style: id, finish }
  for (const [end, gates] of [['', []], ['-gate', walk]]) {
    job(`looks/${id}-${finish}${end}`, 1200, 800, { design, gates }, 0.78)
    job(`looks/${id}-${finish}${end}-s`, 420, 280, { design, gates }, 0.76)
  }
  job(`swatches/${id}-${finish}`, 160, 160, { design, pose: { target: [-1.15, height * 0.3048 * 0.62, 0], around: 14, above: 3, distance: 1.25 } }, 0.82)
}

// The long view on the homepage. Same camera for all of them, so tapping a material only changes the fence.
const PANORAMA = { target: [0.7, 1.35, -0.4], around: -24, above: 3, distance: 11.5 }
const PHONE = { target: [1.2, 1.1, -0.3], around: -24, above: 4, distance: 7.6 }
const heroes = [['horizontal-wood', 'cedar'], ['vinyl-privacy', 'white'], ['flat-top-aluminum', 'black', 4], ['horizontal-wood', 'walnut'], ['wood-dog-ear', 'cedar'], ['composite-horizontal', 'charcoal']]
for (const [style, finish, height] of heroes) {
  const design = { style, finish, ...(height ? { height } : {}) }
  job(`hero/${style}-${finish}`, 2400, 1000, { design, gates: walk, pose: PANORAMA }, 0.8)
  job(`hero/${style}-${finish}-s`, 1000, 820, { design, gates: walk, pose: PHONE }, 0.76)
}
// Before and after, from one spot.
const PAIR = { target: [0.1, 1.35, -0.6], around: 25, above: 4, distance: 9.6 }
for (const [name, bare] of [['before', true], ['after', false]]) {
  job(`pair/${name}`, 1800, 1000, { design: { style: 'vinyl-lattice', finish: 'sand' }, gates: walk, pose: PAIR, bare }, 0.8)
  job(`pair/${name}-s`, 900, 900, { design: { style: 'vinyl-lattice', finish: 'sand' }, gates: walk, pose: { ...PAIR, target: [0.7, 1.2, -0.6] }, bare }, 0.76)
}
// Close enough to touch.
const near = (style, finish, pose, extra = {}) => job(`near/${style}`, 1000, 1200, { design: { style, finish, ...extra }, pose }, 0.8)
near('vinyl-privacy', 'white', { target: [-0.6, 1.5, 0], around: 32, above: 6, distance: 1.9 })
near('horizontal-wood', 'cedar', { target: [-0.6, 1.35, 0], around: 34, above: 5, distance: 1.9 })
near('flat-top-aluminum', 'black', { target: [-0.6, 0.98, 0], around: 30, above: 6, distance: 1.9 })
near('composite-horizontal', 'charcoal', { target: [-0.6, 1.4, 0], around: 32, above: 5, distance: 1.9 })
near('chain-link', 'black', { target: [-0.6, 0.95, 0], around: 30, above: 6, distance: 1.9 })
// A gate for people and a gate for a car.
job('gates/walk', 1400, 1000, { design: { style: 'horizontal-wood', finish: 'walnut' }, gates: walk, gateOpen: true, view: 'gate' })
job('gates/double', 1400, 1000, { design: { style: 'horizontal-wood', finish: 'walnut' }, gates: drive, gateOpen: true, view: 'gate' })
job('gates/evening', 1800, 1000, { design: { style: 'horizontal-wood', finish: 'cedar', light: 'solar' }, gates: walk, dusk: true, pose: PAIR })

async function make(list) {
  for (const { name, options, quality } of list.filter((item) => filter.test(item.name))) {
    const data = await page.evaluate(({ options, quality }) => {
      const { design: { style, ...patch }, gates = [], ...rest } = options
      const design = window.labTools.plainDesign(style, patch)
      let canvas
      if (window.lab.setSketch) {
        window.lab.setDesign(design)
        window.lab.setSketch(window.labTools.sketch)
        canvas = rest.aerial ? window.lab.aerial({ ...rest, ...rest.aerial }) : window.lab.picture(rest)
      } else canvas = window.lab.picture({ ...rest, look: window.labTools.shownLook({ design, gates }) })
      return canvas.toDataURL('image/webp', quality)
    }, { options, quality })
    const file = Buffer.from(data.split(',')[1], 'base64')
    const path = join(out, `${name}.webp`)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, file)
    console.log(name, `${Math.round(file.length / 1024)} KB`)
  }
}
await make(jobs)

// The sample yard: straight down for the plan, and as people see it in 3D.
if (['yard/aerial', 'yard/aerial-s', 'yard/line', 'yard/line-s'].some((name) => filter.test(name))) {
  jobs.length = 0
  await open('?scene=yard')
  const picture = await page.evaluate(() => window.labTools.YARD.picture)
  const wide = (picture.east - picture.west) / (picture.north - picture.south)
  const design = { style: 'horizontal-wood', finish: 'cedar' }
  job('yard/aerial', 2640, Math.round(2640 / wide), { design, aerial: picture }, 0.8)
  job('yard/aerial-s', 1400, Math.round(1400 / wide), { design, aerial: picture }, 0.76)
  job('yard/line', 1600, 1000, { design }, 0.8)
  job('yard/line-s', 900, 900, { design }, 0.76)
  await make(jobs)
}
await browser.close()
