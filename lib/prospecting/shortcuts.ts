export type ShortcutAction =
  | 'copy_phone' | 'open_website' | 'open_maps' | 'no_answer' | 'voicemail' | 'busy' | 'gatekeeper'
  | 'answered' | 'not_interested' | 'interested' | 'callback_requested' | 'wrong_number'
  | 'next' | 'previous' | 'follow_up' | 'demo' | 'note' | 'undo'

const MAP: Record<string, ShortcutAction> = {
  c: 'copy_phone', w: 'open_website', m: 'open_maps',
  '1': 'no_answer', '2': 'voicemail', '3': 'busy', '4': 'gatekeeper', '5': 'answered',
  '6': 'not_interested', '7': 'interested', '8': 'callback_requested', '9': 'wrong_number',
  n: 'next', b: 'previous', f: 'follow_up', d: 'demo', a: 'note',
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable || Boolean(target.closest('[role="dialog"], [data-modal="true"]'))
}

export function shortcutFromEvent(event: { key: string; metaKey: boolean; ctrlKey: boolean; repeat: boolean; target: EventTarget | null }): ShortcutAction | null {
  if (event.repeat || isTypingTarget(event.target)) return null
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') return 'undo'
  if (event.metaKey || event.ctrlKey || event.key.length > 1 && !/^[0-9]$/.test(event.key)) return null
  return MAP[event.key.toLowerCase()] || null
}

export const SHORTCUT_GUIDE = [
  ['C', 'Copy phone'], ['W', 'Open website'], ['M', 'Open Google Maps'],
  ['1', 'No answer'], ['2', 'Voicemail'], ['3', 'Busy'], ['4', 'Gatekeeper'], ['5', 'Answered'],
  ['6', 'Not interested'], ['7', 'Interested'], ['8', 'Callback'], ['9', 'Wrong or invalid number'],
  ['N', 'Next prospect'], ['B', 'Previous prospect'], ['F', 'Follow-up'], ['D', 'Demo actions'], ['A', 'Add note'],
  ['Ctrl/Cmd + Z', 'Undo last action'],
] as const
