import { GATES, type GateKind } from './catalog'

/** Where a gate stands: a run by its two points, and the middle of the opening measured from the run's named start. */
export interface GateSpot {
  readonly fromId: string
  readonly toId: string
  readonly centerFromStartFt: number
}

/**
 * A gate the homeowner asked for. It exists from the moment it is chosen; `placement` stays null until it has a spot on
 * the line. Left and right are always seen from outside the yard, so they don't flip when the line is drawn the other way.
 */
export interface FenceGate {
  readonly id: string
  readonly kind: GateKind
  /** Clear opening between the posts. */
  readonly widthFt: number
  /** Walk gates: the side with the hinges. */
  readonly hinge: 'left' | 'right'
  readonly opens: 'in' | 'out'
  /** Sliding gates: the way they roll. */
  readonly slides: 'left' | 'right'
  /** They want an opener. A request for the installer, nothing we size or price by ourselves. */
  readonly powered: boolean
  readonly placement: GateSpot | null
  /** The homeowner chose to leave the position to the installer. */
  readonly onSite?: boolean
  /** An edit to the line moved the gate with its run, or left no room for it. */
  readonly check?: 'moved' | 'lost'
}

export type GateChange = Partial<Pick<FenceGate, 'widthFt' | 'hinge' | 'opens' | 'slides' | 'powered'>> & { kind?: GateKind }

export function newGate(id: string, kind: GateKind = 'walk', widthFt: number = GATES[kind].defaultWidth): FenceGate {
  return { id, kind, widthFt, hinge: 'left', opens: 'in', slides: 'right', powered: false, placement: null }
}

/** Changing the kind picks that kind's usual width. A changed gate still has to fit, which the route checks. */
export function changeGate(gate: FenceGate, change: GateChange): FenceGate {
  const kind = change.kind ?? gate.kind
  const asked = change.widthFt ?? (kind === gate.kind ? gate.widthFt : GATES[kind].defaultWidth)
  return { ...gate, ...change, kind, widthFt: GATES[kind].widths.includes(asked) ? asked : GATES[kind].defaultWidth }
}

/** "4 ft walk gate" */
export const gateLabel = (gate: Pick<FenceGate, 'kind' | 'widthFt'>) => `${gate.widthFt} ft ${GATES[gate.kind].label.toLowerCase()}`

/** "4 ft walk gate and 12 ft double gate", or "no gate". */
export function gatesPhrase(gates: readonly Pick<FenceGate, 'kind' | 'widthFt'>[]) {
  if (!gates.length) return 'no gate'
  const counted = new Map<string, number>()
  for (const gate of gates) counted.set(gateLabel(gate), (counted.get(gateLabel(gate)) ?? 0) + 1)
  const parts = Array.from(counted, ([label, count]) => (count > 1 ? `${count} × ${label}` : label))
  return parts.length < 2 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

/** "Hinges on the left, opens into the yard" */
export function gateMotion(gate: Pick<FenceGate, 'kind' | 'hinge' | 'opens' | 'slides' | 'powered'>) {
  const way = gate.opens === 'in' ? 'opens into the yard' : 'opens outward'
  const text = gate.kind === 'slide' ? `Slides to the ${gate.slides}` : gate.kind === 'double' ? `Both leaves ${way.replace('opens', 'open')}` : `Hinges on the ${gate.hinge}, ${way}`
  return gate.powered ? `${text}, opener requested` : text
}
