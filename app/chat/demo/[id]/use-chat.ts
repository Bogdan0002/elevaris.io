'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { EMPTY_LEAD, type Lead } from '@/lib/ai-chat/lead'
import type { BrowserEvent } from '@/lib/ai-chat/track-list'
import { getVisitorId } from '@/lib/previews/track'

export type Language = 'en' | 'es'
export interface Message { id: number; role: 'user' | 'assistant'; text: string; state?: 'writing' | 'failed' | 'limit' }
type Details = Record<string, string | number>

export const automated = () => Boolean(navigator.webdriver)
/** Browsers that ask not to be followed aren't. The limits on the server work without this. */
export const silent = () => Boolean((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl)

export function useTracking(demo: string) {
  /** One look at the page. Starting the chat over stays the same visit. */
  const visit = useRef('')
  if (!visit.current && typeof window !== 'undefined') visit.current = crypto.randomUUID()

  const track = useCallback((event: BrowserEvent, details: Details = {}) => {
    if (silent()) return
    const device = window.matchMedia('(min-width: 1024px)').matches ? 'desktop' : 'mobile'
    void fetch('/api/ai-chat/events', {
      method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ demo, id: crypto.randomUUID(), event, session: visit.current, visitor: getVisitorId(), automated: automated(), details: { ...details, device } }),
    }).catch(() => undefined)
  }, [demo])

  // Seconds in which the page was on screen and somebody was doing something.
  useEffect(() => {
    track('chat_demo_opened')
    let seconds = 0, touched = Date.now()
    const touch = () => { touched = Date.now() }
    const flush = () => { if (seconds >= 1) track('chat_active_time', { seconds: Math.min(seconds, 900) }); seconds = 0 }
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - touched < 30_000) { seconds += 1; if (seconds >= 60) flush() } }, 1000)
    const hidden = () => { if (document.visibilityState === 'hidden') flush() }
    const signs = ['pointerdown', 'keydown', 'scroll', 'pointermove'] as const
    signs.forEach((sign) => window.addEventListener(sign, touch, { passive: true, capture: true }))
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('pagehide', flush)
    return () => {
      window.clearInterval(timer)
      signs.forEach((sign) => window.removeEventListener(sign, touch, { capture: true }))
      document.removeEventListener('visibilitychange', hidden)
      window.removeEventListener('pagehide', flush)
    }
  }, [track])
  return { visit, track }
}

export function useChat(demo: string, onLead: (lead: Lead, before: Lead) => void) {
  const { visit, track } = useTracking(demo)
  const session = useRef('')
  if (!session.current && typeof window !== 'undefined') session.current = crypto.randomUUID()
  const [messages, setMessages] = useState<Message[]>([])
  const [lead, setLead] = useState<Lead>(EMPTY_LEAD)
  const [replies, setReplies] = useState<string[]>([])
  const [language, setLanguage] = useState<Language>('en')
  const [busy, setBusy] = useState(false)
  const [full, setFull] = useState(false)
  const count = useRef(0)
  const run = useRef(0)

  const send = useCallback(async (raw: string, details?: Details) => {
    const text = raw.trim().slice(0, 600)
    if (!text || busy || full) return
    const mine = run.current
    const history = messages.filter((message) => !message.state && message.text)
    const user: Message = { id: ++count.current, role: 'user', text }, answer: Message = { id: ++count.current, role: 'assistant', text: '', state: 'writing' }
    setMessages((list) => [...list.filter((message) => !message.state), user, answer])
    setReplies([])
    setBusy(true)
    if (!history.length) track('chat_first_interaction', { language })
    if (details) track('chat_suggestion_clicked', details)
    track('chat_message', { index: Math.min(99, history.filter((message) => message.role === 'user').length + 1) })

    const change = (edit: (message: Message) => Message) => { if (run.current === mine) setMessages((list) => list.map((message) => (message.id === answer.id ? edit(message) : message))) }
    let failed = true
    try {
      const response = await fetch('/api/ai-chat/message', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          demo, session: session.current, visit: visit.current, visitor: silent() ? undefined : getVisitorId(), language, automated: automated(), lead,
          turns: [...history, user].slice(-40).map(({ role, text: said }) => ({ role, text: said })),
        }),
      })
      if (!response.ok || !response.body) {
        const { error } = await response.json().catch(() => ({ error: '' })) as { error?: string }
        if (['session', 'demo', 'day', 'gone'].includes(error || '')) { failed = false; change((message) => ({ ...message, state: 'limit', text: error || '' })); if (run.current === mine) setFull(true) }
        return
      }
      const reader = response.body.getReader(), decoder = new TextDecoder()
      let rest = ''
      const take = (line: string) => {
        if (!line.trim() || run.current !== mine) return
        const chunk = JSON.parse(line) as { type: string; text?: string; lead?: Lead; language?: Language; replies?: string[] }
        if (chunk.type === 'text') { failed = false; change((message) => ({ ...message, text: message.text + chunk.text })) }
        if (chunk.type === 'lead' && chunk.lead) { onLead(chunk.lead, lead); setLead(chunk.lead); setReplies(chunk.replies || []); if (chunk.language) setLanguage(chunk.language) }
        if (chunk.type === 'failed') failed = true
      }
      for (;;) {
        const { done, value } = await reader.read()
        rest += decoder.decode(value, { stream: !done })
        const lines = rest.split('\n')
        rest = lines.pop() || ''
        lines.forEach(take)
        if (done) { take(rest); break }
      }
    } catch { failed = true } finally {
      if (run.current === mine) {
        if (failed) change((message) => ({ ...message, state: 'failed', text: '' }))
        else change((message) => (message.state === 'writing' ? { ...message, state: undefined, text: message.text.trim() } : message))
        setBusy(false)
      }
    }
  }, [busy, demo, full, language, lead, messages, onLead, session, track, visit])

  const restart = useCallback(() => { run.current += 1; session.current = crypto.randomUUID(); setMessages([]); setLead(EMPTY_LEAD); setReplies([]); setBusy(false); setFull(false) }, [session])
  return { messages, lead, replies, language, setLanguage, busy, full, send, restart, track, visit }
}
