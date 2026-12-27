import type { Metadata } from 'next'

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
}

export default function PreviewLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div style={{ ['--preview-bar' as string]: '2.5rem' }}>
      {/* Preview banner; fixed template headers offset themselves by --preview-bar */}
      <div className="fixed inset-x-0 top-0 z-50 flex h-10 items-center justify-center border-b border-white/10 bg-zinc-950 px-4">
        <p className="truncate text-[11px] font-medium tracking-wide text-white/70 sm:text-xs">
          <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-400 align-middle" />
          <span data-preview-banner>Concept preview by Elevaris · not the official website</span>
        </p>
      </div>
      <div className="pt-10">{children}</div>
    </div>
  )
}
