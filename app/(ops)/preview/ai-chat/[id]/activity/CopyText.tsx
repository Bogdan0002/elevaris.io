'use client'

import { useState } from 'react'
import { quiet } from '../../ui'

export function CopyText({ label, text }: { label: string; text: string }) {
  const [done, setDone] = useState(false)
  return (
    <button type="button" className={`${quiet} mt-3`} onClick={() => { void navigator.clipboard.writeText(text).then(() => { setDone(true); window.setTimeout(() => setDone(false), 2000) }) }}>
      {done ? 'Copied' : label}
    </button>
  )
}
