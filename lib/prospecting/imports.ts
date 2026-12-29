import { parseCsv } from './csv'
import { dbError, operatorName, supabaseServer } from './db'
import { recordEvent } from './events'
import { addToCampaign, findDuplicate, isSuppressed, leadInsert } from './leads'
import { autoMapHeaders } from './mapping'
import { leadFromMappedRow } from './normalize'

const EMPTY_ONLY = ['phone_original', 'email', 'website_url', 'address', 'city', 'state', 'postal_code', 'google_rating', 'google_review_count', 'owner_name', 'description']

export async function createImport(input: { filename: string; fileSize: number; text: string; campaignId?: string | null; destination?: string }) {
  const parsed = parseCsv(input.text)
  if (!parsed.headers.length) throw new Error('The file has no header row')
  if (parsed.rows.length > 30000) throw new Error('Import up to 30,000 rows at a time')
  const mapping = autoMapHeaders(parsed.headers)
  const { data, error } = await supabaseServer.from('prospecting_imports').insert({
    campaign_id: input.campaignId || null,
    destination: input.destination || (input.campaignId ? 'campaign' : 'global'),
    filename: input.filename,
    file_size: input.fileSize,
    delimiter: parsed.delimiter,
    mapping,
    status: 'mapped',
    total_rows: parsed.rows.length,
    created_by: await operatorName(),
    source_meta: { headers: parsed.headers, parseErrors: parsed.errors.slice(0, 50), sample: parsed.rows.slice(0, 15) },
  }).select('*').single()
  dbError(error)
  for (let index = 0; index < parsed.rows.length; index += 200) {
    const chunk = parsed.rows.slice(index, index + 200).map((row, offset) => ({
      import_id: data.id,
      row_number: index + offset + 2,
      raw: row,
      status: 'pending',
    }))
    const inserted = await supabaseServer.from('prospecting_import_rows').insert(chunk)
    dbError(inserted.error)
  }
  return { import: data, headers: parsed.headers, mapping, sample: parsed.rows.slice(0, 15), errors: parsed.errors, rowCount: parsed.rows.length }
}

export async function saveImportMapping(id: string, mapping: Record<string, string>, duplicateMode: string, updateFields: string[]) {
  const { data, error } = await supabaseServer.from('prospecting_imports').update({ mapping, duplicate_mode: duplicateMode, update_fields: updateFields, status: 'mapped', updated_at: new Date().toISOString() }).eq('id', id).select('*').single()
  dbError(error)
  return data
}

export async function previewImport(id: string) {
  const job = await importJob(id)
  const { data, error } = await supabaseServer.from('prospecting_import_rows').select('row_number,raw').eq('import_id', id).order('row_number').limit(25)
  dbError(error)
  const rows = []
  let valid = 0, invalid = 0, missingPhone = 0, missingWebsite = 0, existing = 0, created = 0, suppressed = 0
  const { data: allRows, error: allError } = await supabaseServer.from('prospecting_import_rows').select('raw').eq('import_id', id).limit(30000)
  dbError(allError)
  let checked = 0
  for (const row of allRows || []) {
    const mapped = leadFromMappedRow(row.raw as Record<string, string>, job.mapping, 'csv')
    if (!mapped.lead) { invalid += 1; continue }
    valid += 1
    if (!mapped.lead.phoneE164) missingPhone += 1
    if (!mapped.lead.websiteUrl) missingWebsite += 1
    if (checked < 200) {
      checked += 1
      if (await isSuppressed(mapped.lead.phoneE164)) suppressed += 1
      const duplicate = await findDuplicate(mapped.lead)
      if (duplicate.match.kind !== 'none') existing += 1
      else created += 1
    }
  }
  for (const row of data || []) {
    const mapped = leadFromMappedRow(row.raw as Record<string, string>, job.mapping, 'csv')
    rows.push({ rowNumber: row.row_number, raw: row.raw, lead: mapped.lead || null, error: mapped.error || null })
  }
  return { job, rows, counts: { valid, invalid, missingPhone, missingWebsite, existing, created, suppressed, duplicates: existing } }
}

async function importJob(id: string) {
  const { data, error } = await supabaseServer.from('prospecting_imports').select('*').eq('id', id).maybeSingle()
  dbError(error)
  if (!data) throw new Error('This import does not exist')
  return data
}

export async function processImport(id: string, batchSize = 40) {
  const job = await importJob(id)
  await supabaseServer.from('prospecting_imports').update({ status: 'importing', updated_at: new Date().toISOString() }).eq('id', id)
  const { data, error } = await supabaseServer.from('prospecting_import_rows').select('*').eq('import_id', id).eq('status', 'pending').order('row_number').limit(batchSize)
  dbError(error)
  const rows = data || []
  for (const row of rows) {
    try {
      const mapped = leadFromMappedRow(row.raw as Record<string, string>, job.mapping, 'csv')
      if (!mapped.lead) {
        await finishRow(row.id, 'invalid', mapped.error || 'Invalid row')
        await bump(id, 'invalid_count')
        continue
      }
      if (await isSuppressed(mapped.lead.phoneE164)) {
        await finishRow(row.id, 'suppressed', 'Phone number is on the do-not-contact list')
        await bump(id, 'suppressed_count')
        continue
      }
      const duplicate = await findDuplicate({ ...mapped.lead, importReference: id })
      if (duplicate.match.kind === 'ambiguous') {
        await finishRow(row.id, 'duplicate', duplicate.match.reason, duplicate.match.leadId)
        await bump(id, 'duplicate_count')
        continue
      }
      if (duplicate.match.leadId && duplicate.match.kind !== 'none') {
        if (job.duplicate_mode === 'skip') {
          if (job.campaign_id && job.duplicate_mode === 'skip') {
            // skip keeps the existing lead untouched
          }
          await finishRow(row.id, 'skipped', duplicate.match.reason, duplicate.match.leadId)
          await bump(id, 'skipped_count')
          continue
        }
        if (job.duplicate_mode === 'add_to_campaign' && job.campaign_id) {
          await addToCampaign(job.campaign_id, [duplicate.match.leadId])
          await finishRow(row.id, 'added', 'Existing lead added to campaign', duplicate.match.leadId)
          await bump(id, 'added_to_campaign')
          continue
        }
        if (job.duplicate_mode === 'update_empty' || job.duplicate_mode === 'update_selected') {
          await updateExisting(duplicate.match.leadId, mapped.lead, job.duplicate_mode === 'update_empty' ? EMPTY_ONLY : job.update_fields)
          if (job.campaign_id) await addToCampaign(job.campaign_id, [duplicate.match.leadId])
          await finishRow(row.id, 'updated', duplicate.match.reason, duplicate.match.leadId)
          await bump(id, 'updated_count')
          continue
        }
        await finishRow(row.id, 'skipped', duplicate.match.reason, duplicate.match.leadId)
        await bump(id, 'skipped_count')
        continue
      }
      const inserted = await supabaseServer.from('prospecting_leads').insert({ ...leadInsert(mapped.lead), import_reference: id, source: job.filename }).select('id').single()
      dbError(inserted.error)
      if (!inserted.data) throw new Error('The lead could not be saved')
      if (job.campaign_id) {
        await addToCampaign(job.campaign_id, [inserted.data.id])
        await recordEvent({ leadId: inserted.data.id, campaignId: job.campaign_id, eventType: 'added_to_campaign', idempotencyKey: `import-member:${id}:${inserted.data.id}` })
      }
      await recordEvent({ leadId: inserted.data.id, campaignId: job.campaign_id, eventType: 'csv_imported', idempotencyKey: `import-lead:${id}:${row.row_number}` })
      await finishRow(row.id, 'created', null, inserted.data.id)
      await bump(id, 'created_count')
    } catch (problem) {
      await finishRow(row.id, 'failed', problem instanceof Error ? problem.message : 'Failed')
      await bump(id, 'failed_count')
    }
    await bump(id, 'processed_rows')
  }
  const fresh = await importJob(id)
  const remaining = fresh.total_rows - fresh.processed_rows
  if (remaining <= 0 || rows.length === 0) {
    await supabaseServer.from('prospecting_imports').update({ status: 'completed', updated_at: new Date().toISOString() }).eq('id', id)
  }
  return importJob(id)
}

async function finishRow(id: string, status: string, reason: string | null, leadId?: string) {
  const { error } = await supabaseServer.from('prospecting_import_rows').update({ status, reason, lead_id: leadId || null }).eq('id', id)
  dbError(error)
}

async function bump(id: string, field: string) {
  const job = await importJob(id)
  const { error } = await supabaseServer.from('prospecting_imports').update({ [field]: (job[field] || 0) + 1, updated_at: new Date().toISOString() }).eq('id', id)
  dbError(error)
}

async function updateExisting(leadId: string, incoming: ReturnType<typeof leadFromMappedRow>['lead'], fields: string[]) {
  if (!incoming) return
  const { data, error } = await supabaseServer.from('prospecting_leads').select('*').eq('id', leadId).single()
  dbError(error)
  const patch: Record<string, unknown> = {}
  const map: Record<string, unknown> = {
    phone_original: incoming.phoneOriginal, email: incoming.email, website_url: incoming.websiteUrl, address: incoming.address,
    city: incoming.city, state: incoming.state, postal_code: incoming.postalCode, google_rating: incoming.googleRating,
    google_review_count: incoming.googleReviewCount, owner_name: incoming.ownerName, description: incoming.description,
  }
  for (const field of fields) {
    const current = data[field]
    if ((current == null || current === '') && map[field] != null && map[field] !== '') patch[field] = map[field]
  }
  if (Object.keys(patch).length) {
    patch.updated_at = new Date().toISOString()
    const updated = await supabaseServer.from('prospecting_leads').update(patch).eq('id', leadId)
    dbError(updated.error)
  }
}

export async function rejectedRows(id: string) {
  const { data, error } = await supabaseServer.from('prospecting_import_rows').select('row_number,raw,status,reason').eq('import_id', id).in('status', ['invalid', 'failed', 'duplicate', 'suppressed', 'skipped']).order('row_number')
  dbError(error)
  return data || []
}

export async function listImports() {
  const { data, error } = await supabaseServer.from('prospecting_imports').select('*').order('created_at', { ascending: false }).limit(30)
  dbError(error)
  return data || []
}
