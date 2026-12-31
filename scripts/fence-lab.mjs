// Takes pictures from the 3D scenes without the site around them.
// node scripts/fence-lab.mjs <list.json> <folder> [url]
// Add ?scene=yard to the address for the sample yard. A shot can bring its own route there: { sketch }.
// The list holds { name, width, height, design: { style, ... }, gates, view, pose, gateOpen, dusk, bare, passes }.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const [list, folder, url = 'http://localhost:3240/dev/fence-lab'] = process.argv.slice(2)
const shots = JSON.parse(readFileSync(list, 'utf8'))
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) console.log(message.type(), message.text().slice(0, 400)); if (message.text().startsWith('{"ok"')) console.log(message.text().slice(0, 600)) })
page.on('pageerror', (error) => console.log('page error', error.message))
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 })
await page.waitForFunction(() => document.documentElement.dataset.lab === 'ready', null, { timeout: 90000 })
for (const { name, design, gates = [], type = 'image/jpeg', quality = 0.9, ...shot } of shots) {
  const started = Date.now()
  const data = await page.evaluate(({ design, gates, shot, type, quality }) => {
    const { style, ...patch } = design
    const { plainDesign, shownLook } = window.labTools
    if (window.lab.setSketch) {
      const { sketch, ...rest } = shot
      window.lab.setDesign(plainDesign(style, patch))
      window.lab.setSketch(sketch ?? window.labTools.sketch)
      return (rest.aerial ? window.lab.aerial({ width: 1200, height: 800, ...rest, ...rest.aerial }) : window.lab.picture({ width: 1200, height: 800, ...rest })).toDataURL(type, quality)
    }
    return window.lab.picture({ width: 1200, height: 800, ...shot, look: shownLook({ design: plainDesign(style, patch), gates }) }).toDataURL(type, quality)
  }, { design, gates, shot, type, quality })
  writeFileSync(join(folder, `${name}.${type === 'image/webp' ? 'webp' : 'jpg'}`), Buffer.from(data.split(',')[1], 'base64'))
  console.log(name, `${Date.now() - started} ms`)
}
await browser.close()
