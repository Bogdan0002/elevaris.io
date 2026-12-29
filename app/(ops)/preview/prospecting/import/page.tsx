'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { api, box, field, quiet, soft, strong } from '../api'

const FIELDS = ['businessName', 'phone', 'website', 'domain', 'address', 'city', 'state', 'stateCode', 'postalCode', 'country', 'googleRating', 'googleReviewCount', 'category', 'placeId', 'googleId', 'googleMapsUrl', 'email', 'facebook', 'instagram', 'linkedin', 'latitude', 'longitude', 'timezone', 'businessHours', 'description', 'operatingStatus', 'ignore']

function ImportInner() {
  const params = useSearchParams()
  const [campaigns, setCampaigns] = useState<any[]>([])
  const [campaignId, setCampaignId] = useState(params.get('campaignId') || '')
  const [destination, setDestination] = useState(params.get('campaignId') ? 'campaign' : 'global')
  const [job, setJob] = useState<any>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState<any>(null)
  const [mode, setMode] = useState('skip')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { api<any[]>('/api/prospecting/campaigns').then(setCampaigns).catch((problem) => setError(problem.message)) }, [])

  async function upload(file: File) {
    setBusy(true); setError('')
    try {
      const form = new FormData()
      form.set('file', file)
      form.set('destination', destination)
      if (destination === 'campaign' && campaignId) form.set('campaignId', campaignId)
      const created = await api('/api/prospecting/import', { method: 'POST', body: form })
      setJob(created.import)
      setHeaders(created.headers)
      setMapping(created.mapping)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Upload failed')
    } finally { setBusy(false) }
  }

  async function saveMap() {
    setBusy(true)
    try {
      await api('/api/prospecting/import', { method: 'POST', body: JSON.stringify({ action: 'map', id: job.id, mapping, duplicateMode: mode }) })
      setPreview(await api(`/api/prospecting/import?id=${job.id}&preview=1`))
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not preview')
    } finally { setBusy(false) }
  }

  async function runImport() {
    setBusy(true)
    try {
      let current = job
      while (current.status !== 'completed' && current.status !== 'failed') {
        current = await api('/api/prospecting/import', { method: 'POST', body: JSON.stringify({ action: 'process', id: job.id }) })
        setJob(current)
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Import failed')
    } finally { setBusy(false) }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-5">
      <h1 className="text-2xl font-semibold">Import CSV</h1>
      <p className={soft}>Outscraper and ordinary CSV files both work. Rows are stored and imported in batches, so you can leave and come back.</p>
      {error ? <p className="text-sm text-[#FF8F7E]">{error}</p> : null}

      <section className={`${box} grid gap-3 p-4`}>
        <label className="grid gap-1 text-sm">Destination
          <select className={field} value={destination} onChange={(event) => setDestination(event.target.value)}>
            <option value="campaign">Existing campaign</option>
            <option value="global">Global leads database</option>
          </select>
        </label>
        {destination === 'campaign' ? (
          <select className={field} value={campaignId} onChange={(event) => setCampaignId(event.target.value)}>
            <option value="">Choose a campaign</option>
            {campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.name}</option>)}
          </select>
        ) : null}
        <label className={`${box} grid cursor-pointer place-items-center border-dashed p-8 text-sm`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file) void upload(file) }}>
          Drop a CSV here, or choose a file
          <input className="mt-3" type="file" accept=".csv,text/csv" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file) }} />
        </label>
      </section>

      {job ? (
        <section className={`${box} grid gap-3 p-4`}>
          <p className="font-medium">{job.filename}</p>
          <p className={soft}>{job.total_rows} rows · delimiter {job.delimiter === '\t' ? 'tab' : job.delimiter}</p>
          <div className="grid gap-2">
            {headers.map((header) => (
              <label key={header} className="grid gap-1 text-sm sm:grid-cols-[1fr_1fr]">
                <span>{header}</span>
                <select className={field} value={mapping[header] || 'ignore'} onChange={(event) => setMapping({ ...mapping, [header]: event.target.value })}>
                  {FIELDS.map((fieldName) => <option key={fieldName} value={fieldName}>{fieldName}</option>)}
                </select>
              </label>
            ))}
          </div>
          <label className="grid gap-1 text-sm">Duplicate handling
            <select className={field} value={mode} onChange={(event) => setMode(event.target.value)}>
              <option value="skip">Skip existing records</option>
              <option value="update_empty">Update empty fields only</option>
              <option value="add_to_campaign">Add existing records to this campaign</option>
            </select>
          </label>
          <button className={quiet} disabled={busy} onClick={() => void saveMap()}>Preview mapped rows</button>
        </section>
      ) : null}

      {preview ? (
        <section className={`${box} grid gap-3 p-4`}>
          <p className="text-sm">Valid {preview.counts.valid} · Invalid {preview.counts.invalid} · Missing phone {preview.counts.missingPhone} · Existing {preview.counts.existing} · New {preview.counts.created} · Suppressed {preview.counts.suppressed}</p>
          <div className="overflow-x-auto text-sm">
            {preview.rows.map((row: any) => <p key={row.rowNumber}>{row.lead ? `${row.lead.businessName} · ${row.lead.phoneE164 || 'no phone'} · ${row.lead.city || ''}` : row.error}</p>)}
          </div>
          <button className={strong} disabled={busy} onClick={() => void runImport()}>Start import</button>
        </section>
      ) : null}

      {job?.status === 'importing' || job?.status === 'completed' ? (
        <section className={`${box} p-4 text-sm`}>
          <p>Processed {job.processed_rows} of {job.total_rows}</p>
          <p>Created {job.created_count} · Updated {job.updated_count} · Added {job.added_to_campaign} · Skipped {job.skipped_count} · Duplicates {job.duplicate_count} · Invalid {job.invalid_count} · Suppressed {job.suppressed_count} · Failed {job.failed_count}</p>
          {job.status === 'completed' ? <a className="mt-2 inline-block text-[#FF6A55]" href={`/api/prospecting/import?id=${job.id}&rejected=1`}>Download rejected rows</a> : null}
        </section>
      ) : null}
    </div>
  )
}

export default function ImportPage() {
  return <Suspense fallback={<p className={soft}>Loading importer</p>}><ImportInner /></Suspense>
}
