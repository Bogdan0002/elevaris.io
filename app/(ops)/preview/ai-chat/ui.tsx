import type { ReactNode } from 'react'

/** Same look as the rest of the operator pages. */
export const box = 'rounded-2xl border border-white/10 bg-[#141216] p-5'
export const field = 'w-full rounded-lg border border-white/15 bg-[#0C0B0E] px-3 py-2 text-sm text-white placeholder:text-[#8B8893] focus:border-[#FF6A55] focus:outline-none'
export const quiet = 'inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-white hover:bg-white/5 disabled:opacity-40'
export const strong = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#FF6A55] to-[#7B63FF] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-40'
export const soft = 'text-sm text-[#B4B1BB]'

export const Locked = () => (
  <main className="grid min-h-screen place-items-center bg-[#0C0B0E] p-6 text-white">
    <a href="/preview/login?next=/preview/ai-chat" className={strong}>Log in to open this page</a>
  </main>
)

export function Section({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className={box}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-lg font-semibold text-white">{title}</h2>{hint ? <p className={`mt-1 ${soft}`}>{hint}</p> : null}</div>
        {action}
      </div>
      {children}
    </section>
  )
}
