'use client'

import type { ComponentProps } from 'react'
import FenceSite from './FenceSite'
import { Home } from './Home'

/** The complete website. Its own entry, so its code is there from the start and the landing page carries none of it. */
export default function WebsiteEntry(props: Omit<ComponentProps<typeof FenceSite>, 'front' | 'landing'>) {
  return <FenceSite {...props} front={{ Home }} />
}