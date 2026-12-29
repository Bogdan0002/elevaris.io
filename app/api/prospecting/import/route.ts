import { NextRequest, NextResponse } from 'next/server'
import { opsRoute, supabaseServer, dbError } from '@/lib/prospecting/db'
import { toCsv } from '@/lib/prospecting/export'
import { createImport, listImports, previewImport, processImport, rejectedRows, saveImportMapping } from '@/lib/prospecting/imports'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request: NextRequest) {
  return opsRoute(async () => {
    const id = request.nextUrl.searchParams.get('id')
    if (request.nextUrl.searchParams.get('rejected') && id) {
      const rows = await rejectedRows(id)
      const csv = toCsv(['row', 'status', 'reason', 'raw'], rows.map((row) => ({ row: row.row_number, status: row.status, reason: row.reason, raw: JSON.stringify(row.raw) })))
      return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="rejected-rows.csv"' } })
    }
    if (id && request.nextUrl.searchParams.get('preview') === '1') return NextResponse.json(await previewImport(id))
    if (id) {
      const { data, error } = await supabaseServer.from('prospecting_imports').select('*').eq('id', id).single()
      dbError(error)
      return NextResponse.json(data)
    }
    return NextResponse.json(await listImports())
  })
}

export async function POST(request: NextRequest) {
  return opsRoute(async () => {
    const type = request.headers.get('content-type') || ''
    if (type.includes('multipart/form-data')) {
      const form = await request.formData()
      const file = form.get('file')
      if (!(file instanceof File)) throw new Error('Choose a CSV file')
      if (file.size > 15_000_000) throw new Error('Use a CSV smaller than 15 MB')
      const text = await file.text()
      return NextResponse.json(await createImport({
        filename: file.name,
        fileSize: file.size,
        text,
        campaignId: String(form.get('campaignId') || '') || null,
        destination: String(form.get('destination') || 'campaign'),
      }))
    }
    const body = await request.json()
    if (body.action === 'map') return NextResponse.json(await saveImportMapping(body.id, body.mapping, body.duplicateMode || 'skip', body.updateFields || []))
    if (body.action === 'process') return NextResponse.json(await processImport(body.id, body.batchSize || 40))
    if (body.action === 'preset') {
      const { error } = await supabaseServer.from('prospecting_mapping_presets').upsert({ name: body.name, mapping: body.mapping }, { onConflict: 'name' })
      dbError(error)
      return NextResponse.json({ ok: true })
    }
    throw new Error('Unknown import action')
  })
}
