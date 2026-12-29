'use client'

import { useEffect, useState } from 'react'
import { api, box, field, quiet, soft, strong } from '../api'

export default function SettingsPage() {
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const load = () => api('/api/prospecting/settings').then(setData).catch((problem) => setError(problem.message))
  useEffect(() => { void load() }, [])

  async function saveSettings(patch: Record<string, unknown>) {
    await api('/api/prospecting/settings', { method: 'PATCH', body: JSON.stringify({ kind: 'settings', patch }) })
    setSaved('Saved')
    await load()
  }

  if (error) return <p className="text-sm text-[#FF8F7E]">{error}</p>
  if (!data) return <div className={`${box} h-32 animate-pulse`} />
  const settings = data.settings
  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <h1 className="text-2xl font-semibold">Settings</h1>
      {saved ? <p className="text-sm text-[#6FDC9C]">{saved}</p> : null}
      <section className={`${box} grid gap-3 p-4`}>
        <label className="grid gap-1 text-sm">Operator name<input className={field} defaultValue={settings.operator_name} onBlur={(event) => void saveSettings({ operator_name: event.target.value })} /></label>
        <label className="grid gap-1 text-sm">Your reporting timezone<input className={field} defaultValue={settings.operator_timezone} onBlur={(event) => void saveSettings({ operator_timezone: event.target.value })} /></label>
        <p className={soft}>Prospect local time is separate and uses each business timezone.</p>
        <label className="grid gap-1 text-sm">Weekly call target<input className={field} type="number" defaultValue={settings.weekly_call_target || ''} onBlur={(event) => void saveSettings({ weekly_call_target: Number(event.target.value) || null })} /></label>
        <label className="grid gap-1 text-sm">Default phone copy
          <select className={field} defaultValue={settings.default_copy_format} onChange={(event) => void saveSettings({ default_copy_format: event.target.value })}>
            <option value="e164">E.164</option>
            <option value="digits">Digits only</option>
            <option value="original">Original formatting</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">Calling window start<input className={field} defaultValue={settings.calling_window_start} onBlur={(event) => void saveSettings({ calling_window_start: event.target.value })} /></label>
        <label className="grid gap-1 text-sm">Calling window end<input className={field} defaultValue={settings.calling_window_end} onBlur={(event) => void saveSettings({ calling_window_end: event.target.value })} /></label>
      </section>

      <section className={`${box} p-4`}>
        <h2 className="font-medium">Products</h2>
        <div className="mt-3 grid gap-3">
          {data.products.map((product: any) => (
            <div key={product.id} className="grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-3">
              <p>{product.name}</p>
              <input className={field} type="number" defaultValue={product.default_monthly_price ?? ''} onBlur={(event) => api('/api/prospecting/settings', { method: 'PATCH', body: JSON.stringify({ kind: 'product', id: product.id, patch: { default_monthly_price: event.target.value === '' ? null : Number(event.target.value) } }) })} />
              <button className={quiet} onClick={() => api('/api/prospecting/settings', { method: 'PATCH', body: JSON.stringify({ kind: 'product', id: product.id, patch: { active: !product.active } }) }).then(load)}>{product.active ? 'Active' : 'Inactive'}</button>
            </div>
          ))}
        </div>
      </section>

      <section className={`${box} p-4`}>
        <h2 className="font-medium">Opening scripts</h2>
        <div className="mt-3 grid gap-4">
          {data.scripts.map((script: any) => (
            <label key={script.id} className="grid gap-1 text-sm">{script.name} · v{script.version}
              <textarea className={`${field} min-h-[80px]`} defaultValue={script.body} onBlur={(event) => api('/api/prospecting/settings', { method: 'PATCH', body: JSON.stringify({ kind: 'script', id: script.id, patch: { body: event.target.value } }) }).then(load)} />
            </label>
          ))}
        </div>
      </section>
      <button className={strong} onClick={() => void load()}>Refresh</button>
    </div>
  )
}
