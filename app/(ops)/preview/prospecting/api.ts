export async function api<T = any>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: 'no-store', headers: { ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(init?.headers || {}) } })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Request failed')
  return data as T
}

export const box = 'rounded-xl border border-white/10 bg-[#141216]'
export const field = 'w-full rounded-lg border border-white/15 bg-[#0C0B0E] px-3 py-2 text-sm text-white placeholder:text-[#8B8893] focus:border-[#FF6A55] focus:outline-none'
export const quiet = 'inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm text-white hover:bg-white/5 disabled:opacity-40'
export const strong = 'inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#FF6A55] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-40'
export const soft = 'text-sm text-[#B4B1BB]'

export function copyText(value: string) {
  return navigator.clipboard.writeText(value)
}

export function localTime(timezone?: string | null) {
  if (!timezone) return 'Timezone unknown'
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', timeZoneName: 'short', hourCycle: 'h23' }).format(new Date())
  } catch {
    return 'Timezone unknown'
  }
}
