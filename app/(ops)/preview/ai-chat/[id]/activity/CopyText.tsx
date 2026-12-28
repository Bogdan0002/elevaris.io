'use client'

import { useState } from 'react'
import { quiet } from '../../ui'

export function CopyText({ label, text }: { label: string; text: string }) {
  const [done, setDone] = useState(false)
  const [manual, setManual] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setDone(true)
      window.setTimeout(() => setDone(false), 2000)
    } catch { setManual(true) }
  }
  if (manual) return <textarea readOnly aria-label={label} autoFocus onFocus={event => event.currentTarget.select()} className="block w-full bg-black p-2 text-white" value={text} />
  return (
    <button type="button" className={`${quiet} mt-3`} onClick={copy}>
      {done ? 'Copied' : label}
    </button>
  )
}
