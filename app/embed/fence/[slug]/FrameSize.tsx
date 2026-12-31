'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/** Tells the page around the frame how tall the content is. Only a website on the company's list gets the message. */
export function FrameSize({ hosts, children }: { hosts: string[]; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = box.current
    if (!element || window.parent === window) return
    let parent = ''
    try { parent = new URL(document.referrer || window.location.ancestorOrigins?.[0] || '').origin } catch { return }
    if (parent !== window.location.origin && !hosts.some((host) => host.toLowerCase() === parent)) return
    let last = 0
    const report = () => {
      const height = Math.ceil(element.scrollHeight)
      if (Math.abs(height - last) < 8) return
      last = height
      window.parent.postMessage({ type: 'elevaris-fence:height', height }, parent)
    }
    const watch = new ResizeObserver(report)
    watch.observe(element)
    report()
    return () => watch.disconnect()
  }, [hosts])
  return <div ref={box}>{children}</div>
}