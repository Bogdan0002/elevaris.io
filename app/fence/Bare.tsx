import type { ReactNode } from 'react'

const HIDE = 'body > header, body > nav, body > div:has(> nav) { display: none !important }'
/** A frame is as tall as its content, and the website around it shows through. */
const FRAME = ' html, body { min-height: 0 !important; background: none !important }'

/**
 * The Elevaris menu belongs to the agency website, not to a contractor's page. Set as raw text, because the server
 * would escape the arrows and the browser would then find a different style.
 */
export const Bare = ({ children, frame }: { children: ReactNode; frame?: boolean }) => <><style dangerouslySetInnerHTML={{ __html: HIDE + (frame ? FRAME : '') }} />{children}</>
