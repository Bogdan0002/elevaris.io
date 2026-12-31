'use client'

import { useEffect, useState } from 'react'
import Script from 'next/script'
import { hostOf, isOwnHost } from '@/lib/fence/hosts'

const HIDDEN_PREFIXES = ['/p/', '/preview', '/dev/', '/demo/', '/chat/demo/', '/f/', '/embed/', '/fence/', '/design/']

export function AgencyChat() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const path = window.location.pathname
    const host = window.location.hostname
    const hidden = HIDDEN_PREFIXES.some((prefix) => path.startsWith(prefix))
      || !isOwnHost(hostOf(host) ?? '')
      || host.startsWith('ops.')
      || host.startsWith('p.')
    setVisible(!hidden)
  }, [])

  if (!visible) return null

  return (
    <Script
      src="https://widgets.leadconnectorhq.com/loader.js"
      data-resources-url="https://widgets.leadconnectorhq.com/chat-widget/loader.js"
      data-widget-id="6968f420d66fc3d0a314aa9e"
      strategy="lazyOnload"
    />
  )
}
