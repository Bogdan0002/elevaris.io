import { z } from 'zod'
import { lookProblem, type FenceBusiness } from '../business'
import { GATES, GATE_KINDS, type GateKind } from '../catalog'
import { designImage, type FenceDesign, type Look } from '../design'
import type { FenceGate } from '../gates'
import { buildRequest, checkContact, emptyYard, newReference, type ContactErrors, type FenceRequest } from '../request'
import { MAX_POINTS, pointName, readRoute, runId, type Sketch } from '../route'
import { siteSchema } from '../settings'
import { visitSchema } from './events'

/** The picture is most of it. Everything else is a few kilobytes. */
export const MOST_BYTES = 900_000
const MOST_PICTURE = 600_000

/** Line breaks stay, other control characters go. Nothing is ever shown as HTML. */
const plain = (most: number) => z.string().max(most).transform((text) => text.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, ' ').trim())
const line = (most: number) => plain(most).transform((text) => text.replace(/\n/g, ' '))
const place = z.number().finite().min(-20_000).max(20_000)

/** Only what someone chose or typed. Labels, lengths and sums are not even read, they are worked out again below. */
const requestSchema = z.object({
  version: z.literal(2),
  mode: z.literal('live'),
  design: z.object({ choice: siteSchema.shape.example }).nullable(),
  gates: z.array(z.object({
    kind: z.enum(GATE_KINDS as [GateKind, ...GateKind[]]), widthFt: z.number().int(), hinge: z.enum(['left', 'right']), opens: z.enum(['in', 'out']), slides: z.enum(['left', 'right']), powered: z.boolean(),
    position: z.object({ run: z.string().max(9), centerFt: z.number().finite() }).nullable(),
  }).refine((gate) => GATES[gate.kind].widths.includes(gate.widthFt))).max(6),
  yard: z.object({
    lengthFt: z.number().finite().nullable(), lengthStatus: z.enum(['entered', 'needs-measuring', 'not-given', 'drawn']),
    removal: z.enum(['yes', 'no', 'unsure']).nullable(), timing: z.enum(['soon', 'few-months', 'planning']).nullable(), comments: plain(2000),
  }),
  plan: z.object({
    source: z.enum(['sample', 'live-map']), origin: z.enum(['drawn', 'suggested', 'sample']), closed: z.boolean(),
    points: z.array(z.object({ eastFt: place, northFt: place })).min(2).max(MAX_POINTS),
    runs: z.array(z.object({ name: z.string().max(9) })).min(1).max(MAX_POINTS),
    notes: z.array(line(300)).max(20),
  }).optional(),
  contact: z.object({ firstName: line(80), lastName: line(80), zip: line(12), email: line(160), phone: line(40), address: line(240), method: z.enum(['email', 'phone']), marketing: z.boolean() }),
  picture: z.object({ src: z.string().max(900_000) }).nullable(),
})

export const envelopeSchema = z.object({
  slug: z.string().max(80), key: z.string().uuid(), request: z.unknown(),
  /** Hidden from people. Only programs fill it in. */
  website: z.string().max(300).optional(),
  visit: visitSchema,
})

/** Checks what is inside, not what it says it is. Anything else is replaced by our own render of the same style. */
export function safePicture(src: string | undefined, look: Look): NonNullable<FenceRequest['picture']> {
  const match = src && src.length <= MOST_PICTURE ? /^data:image\/(jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(src) : null
  const bytes = match && Buffer.from(match[2], 'base64')
  const jpeg = bytes && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9
  const webp = bytes && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP'
  if (match && ((match[1] === 'jpeg' && jpeg) || (match[1] === 'webp' && webp))) return { src: match[0], kind: 'live' }
  return { src: designImage(look).src, kind: 'matching-render' }
}

type Read = z.infer<typeof requestSchema>
function sketchOf({ plan, gates }: Read): Sketch | null {
  const points = (plan?.points ?? []).map((point, i) => ({ id: `p${i}`, ...point }))
  const count = plan ? (plan.closed && points.length > 2 ? points.length : points.length - 1) : 0
  const runs = Array.from({ length: count }, (_, i) => {
    const next = (i + 1) % points.length
    return { name: `${pointName(i)}–${pointName(next)}`, fromId: points[i].id, toId: points[next].id }
  })
  if (plan?.runs.some((run) => !runs.some((item) => item.name === run.name))) return null
  return {
    source: plan?.source ?? 'live-map', points, closed: plan?.closed ?? false,
    skipped: runs.filter((run) => !plan!.runs.some((item) => item.name === run.name)).map((run) => runId(run.fromId, run.toId)),
    gates: gates.map(({ position, ...gate }, i): FenceGate => {
      const run = position && runs.find((item) => item.name === position.run)
      return { id: `g${i}`, ...gate, placement: run ? { fromId: run.fromId, toId: run.toId, centerFromStartFt: position!.centerFt } : null }
    }),
  }
}

export type Rebuilt = { ok: true; request: FenceRequest; picture: FenceRequest['picture'] } | { ok: false; fields?: ContactErrors }

/**
 * Makes a new request out of the choices in the sent one, with the same code the page uses. So lengths, labels and the
 * reference come from here, whatever the browser claimed. `offers` says if the company has, or recently had, a look.
 */
export async function rebuild(raw: unknown, business: FenceBusiness, offers: (look: Look) => Promise<boolean>, now = new Date()): Promise<Rebuilt> {
  const read = requestSchema.safeParse(raw)
  if (!read.success) return { ok: false }
  const { design, gates, yard, plan, contact, picture } = read.data
  const { method, marketing, ...person } = contact
  const fields = checkContact(person, method)
  if (Object.keys(fields).length) return { ok: false, fields }

  const look: Look | null = design && { design: design.choice as FenceDesign, gates: gates.map(({ kind, widthFt }) => ({ kind, widthFt })) }
  if (look && lookProblem(business, look) && !(await offers(look))) return { ok: false }
  const sketch = sketchOf(read.data)
  if (!sketch || (plan && !readRoute(sketch).ok)) return { ok: false }
  const chosen = look && safePicture(picture?.src, look)
  try {
    const request = buildRequest({
      business: { ...business, mode: 'live' }, design: look?.design ?? null, sketch, accepted: Boolean(plan), suggested: plan?.origin === 'suggested', picture: null, now, reference: newReference('F'),
      form: { ...emptyYard, length: yard.lengthStatus === 'entered' ? String(yard.lengthFt ?? '') : '', needsMeasuring: yard.lengthStatus === 'needs-measuring', removal: yard.removal, timing: yard.timing, comments: yard.comments, contact: person, method, marketing },
    })
    // The page also knows the house, so it may have noticed something the line alone doesn't show.
    const notes = request.plan ? Array.from(new Set([...request.plan.notes, ...(plan?.notes ?? []).filter(Boolean)])).slice(0, 20) : []
    // A line on our invented yard says something about a wish, but nothing about this homeowner's length.
    const invented = plan?.source === 'sample' || plan?.origin === 'sample'
    return {
      ok: true, picture: chosen,
      request: { ...request, ...(request.plan ? { plan: { ...request.plan, notes, origin: invented ? 'sample' as const : request.plan.origin } } : {}), ...(invented ? { yard: { ...request.yard, lengthFt: null, lengthStatus: 'not-given' as const } } : {}) },
    }
  } catch { return { ok: false } }
}
