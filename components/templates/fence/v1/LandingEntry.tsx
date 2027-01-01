'use client'

import type { ComponentProps } from 'react'
import FenceSite from './FenceSite'
import { Landing } from './Landing'

/** The page with the designer in front, for a company that keeps its own website. */
export default function LandingEntry(props: Omit<ComponentProps<typeof FenceSite>, 'front'>) {
  return <FenceSite {...props} front={{ Landing }} />
}