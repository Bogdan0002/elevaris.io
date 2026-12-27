import OpenAI from 'openai'
import type { Response as Answer } from 'openai/resources/responses/responses'

/** Dollars per million tokens: in, from cache, out. Same list as lib/ai/site/generate.ts, from OpenAI's price list, December 27, 2026. */
const PRICES: Record<string, [number, number, number]> = {
  'gpt-6-luna': [0.1, 0.01, 0.5], 'gpt-6.1-terra': [1, 0.05, 5], 'gpt-6.2-sol': [2, 0.1, 10], 'gpt-6.3-astra': [8, 0.4, 40],
}

export interface Usage { model: string; input: number; cached: number; output: number; cost: number }

export const priceOf = (model: string) => {
  const price = Object.entries(PRICES).find(([name]) => model.startsWith(name))?.[1]
  // Without a price the limits would count nothing, so a model we can't price isn't used.
  if (!price) throw new Error(`No price known for ${model}`)
  return price
}

export function costOf(answer: Answer): Usage {
  const [fresh, fromCache, out] = priceOf(answer.model)
  const input = answer.usage?.input_tokens || 0, cached = answer.usage?.input_tokens_details?.cached_tokens || 0, output = answer.usage?.output_tokens || 0
  return { model: answer.model, input, cached, output, cost: ((input - cached) * fresh + cached * fromCache + output * out) / 1e6 }
}

let client: OpenAI | undefined
export const openai = () => {
  if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not set')
  return (client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 1, timeout: 30_000 }))
}

export const format = (name: string, schema: object) => ({ format: { type: 'json_schema' as const, name, strict: true, schema: schema as Record<string, unknown> } })
