import { GROWTH_FAQ } from '@/lib/growth/faq'

export function GrowthFaq({ extra }: { extra?: { q: string; a: string } }) {
  const items = extra ? [...GROWTH_FAQ, extra] : GROWTH_FAQ
  return (
    <section className="px-5 py-8">
      <div className="mx-auto max-w-3xl">
        <h2 className="text-3xl font-bold text-white">Questions owners ask</h2>
        <div className="mt-6 space-y-3">
          {items.map((item) => (
            <details key={item.q} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <summary className="cursor-pointer font-semibold text-white">{item.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-white/70">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
