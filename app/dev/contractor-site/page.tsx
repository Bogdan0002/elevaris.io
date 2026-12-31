/* eslint-disable @next/next/no-img-element, @next/next/no-html-link-for-pages */
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { mangroveLine } from '@/lib/fence/business'
import { labOpen } from '@/lib/fence/server/lab'
import './site.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Mangrove Line Fence Co. | Existing website (mock)' }, robots: { index: false, follow: false } }

const DESIGN = `/design/${mangroveLine.slug}`

/**
 * What a contractor's own website could look like: plain, a few years old, made by somebody else. Only for the sales
 * walkthrough on this computer. The buttons are the same plain links a company gets from Ops.
 */
export default function Page({ searchParams }: { searchParams: { page?: string } }) {
  if (!labOpen()) notFound()
  const vinyl = searchParams.page === 'vinyl'
  return (
    <div className="old">
      <p className="old-note">Mock of an existing contractor website. Fictional company, only on this computer.</p>
      <header>
        <a href="/dev/contractor-site" className="old-name">Mangrove Line Fence Co.</a>
        <nav aria-label="Main"><a href="/dev/contractor-site">Home</a><a href="/dev/contractor-site?page=vinyl">Vinyl Fencing</a><a href={DESIGN} className="old-button">Design your fence</a></nav>
      </header>
      {vinyl ? (
        <main>
          <h1>Vinyl Fencing in Tampa Bay</h1>
          <div className="old-row">
            <div>
              <p>Vinyl is a popular choice for backyards in our area. It does not need paint or stain, and it stands up well to humidity.</p>
              <p>We install privacy panels, lattice tops and classic pickets in white, tan and gray.</p>
              <p><a href={`${DESIGN}/vinyl-privacy`} className="old-button">Try vinyl colors</a></p>
              <h2>Not sure about the layout?</h2>
              <p>Draw it on a sample yard first and see where the gates could go.</p>
              <p><a href={`${DESIGN}?view=plan`} target="_blank" rel="noopener" aria-label="Plan your backyard (opens in a new tab)">Plan your backyard</a></p>
            </div>
            <img src="/fence/near/vinyl-privacy.webp" width={1000} height={1200} alt="White vinyl privacy fence, 3D example" />
          </div>
        </main>
      ) : (
        <main>
          <div className="old-hero"><img src="/fence/yard/aerial.webp" width={1600} height={1000} alt="A backyard from above, 3D example" /><div><h1>Residential Fence Installation</h1><p>Serving Tampa Bay homeowners.</p><a href={DESIGN} className="old-button">Design your fence</a></div></div>
          <h2>Our Services</h2>
          <ul className="old-services">
            <li><h3>Vinyl Fencing</h3><p>Privacy, lattice and picket.</p><a href="/dev/contractor-site?page=vinyl">Read more</a></li>
            <li><h3>Wood Fencing</h3><p>Cedar and pine in several styles.</p><a href={`${DESIGN}/horizontal-cedar`}>See it in cedar</a></li>
            <li><h3>Aluminum Fencing</h3><p>For pools and front yards.</p><a href={`${DESIGN}/black-aluminum`}>See it in black</a></li>
          </ul>
        </main>
      )}
      <footer>Mangrove Line Fence Co., Tampa Bay, FL. A fictional company.</footer>
    </div>
  )
}
