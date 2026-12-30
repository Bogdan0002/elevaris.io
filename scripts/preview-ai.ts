import { writeFileSync, readFileSync, mkdirSync } from 'fs'
import { basename } from 'path'
import { config as loadEnv } from 'dotenv'
import { finishLookup, finishWriting, startLookup, startWriting, MODELS } from '@/lib/ai/site/generate'
import type { Neighbor } from '@/lib/previews/site/build'

/**
 * What OPS does when you paste a listing, from the command line. For trying out changes to the generator.
 *
 *   npx -y tsx scripts/preview-ai.ts listing.txt [--no-search] [--playful] [--without=<slug>]
 *
 * Writes .preview-shots/<listing>.json, ready for scripts/preview.ts check and publish --draft.
 */
loadEnv({ path: '.env.local', quiet: true })

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
async function until<T extends { pending: boolean }>(ask: () => Promise<T>): Promise<Extract<T, { pending: false }>> {
  for (;;) {
    const answer = await ask()
    if (!answer.pending) return answer as Extract<T, { pending: false }>
    await wait(2500)
  }
}

async function main() {
  const path = process.argv[2]
  const text = readFileSync(path, 'utf8')
  const without = process.argv.filter((item) => item.startsWith('--without=')).map((item) => item.slice(10))
  const { supabaseServer } = await import('@/lib/db/supabaseServer')
  const { data, error } = await supabaseServer.from('client_previews').select('slug,config').limit(2000)
  if (error) throw new Error(error.message)
  const neighbors: Neighbor[] = data.filter(({ slug }) => !slug.endsWith('-draft') && !without.includes(slug)).map(({ slug, config }) => ({ slug, headline: config.hero?.headline, site: config.site }))

  const started = Date.now()
  const seconds = () => `${Math.round((Date.now() - started) / 1000)}s`
  let cost = 0
  const look = await until(async () => finishLookup(await lookup, text))
  cost += look.cost
  if (process.argv.includes('--playful')) look.facts.style = 'playful'
  console.log(`${seconds()} looked up with ${MODELS.lookup}, $${look.cost.toFixed(3)}\n${JSON.stringify(look.facts, null, 1)}`)
  let job: string | undefined = await startWriting(look.facts, text, neighbors)
  let round = 0
  let raw: unknown
  while (job) {
    const current: string = job
    const step = await until(() => finishWriting(current, round, look.facts, neighbors))
    cost += step.cost; raw = step.raw; round = step.round
    console.log(`${seconds()} round ${round} with ${MODELS.writer}, $${step.cost.toFixed(3)}\n${step.findings.map((item) => `  ${item.level} ${item.where}: ${item.text}`).join('\n')}`)
    job = step.job
  }
  mkdirSync('.preview-shots', { recursive: true })
  const out = `.preview-shots/${basename(path).replace(/\.\w+$/, '')}.json`
  writeFileSync(out, JSON.stringify(raw, null, 2))
  console.log(`\n${seconds()}, $${cost.toFixed(3)} in total. ${out}`)
}
const lookup = startLookup(readFileSync(process.argv[2], 'utf8'), !process.argv.includes('--no-search'))
main().catch((error) => { console.error(error); process.exit(1) })
