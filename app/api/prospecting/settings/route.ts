import { NextRequest, NextResponse } from 'next/server'
import { dbError, opsRoute, settingsRow, supabaseServer } from '@/lib/prospecting/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  return opsRoute(async () => {
    const [settings, products, scripts, views, presets] = await Promise.all([
      settingsRow(),
      supabaseServer.from('prospecting_products').select('*').order('name'),
      supabaseServer.from('prospecting_scripts').select('*').order('name'),
      supabaseServer.from('prospecting_saved_views').select('*').order('created_at', { ascending: false }),
      supabaseServer.from('prospecting_mapping_presets').select('*').order('name'),
    ])
    dbError(products.error)
    dbError(scripts.error)
    dbError(views.error)
    dbError(presets.error)
    return NextResponse.json({ settings, products: products.data || [], scripts: scripts.data || [], views: views.data || [], presets: presets.data || [] })
  })
}

export async function PATCH(request: NextRequest) {
  return opsRoute(async () => {
    const body = await request.json()
    if (body.kind === 'settings') {
      const { error } = await supabaseServer.from('prospecting_settings').update({ ...body.patch, updated_at: new Date().toISOString() }).eq('id', 'workspace')
      dbError(error)
      return NextResponse.json(await settingsRow())
    }
    if (body.kind === 'product') {
      const { data, error } = await supabaseServer.from('prospecting_products').update({ ...body.patch, updated_at: new Date().toISOString() }).eq('id', body.id).select('*').single()
      dbError(error)
      return NextResponse.json(data)
    }
    if (body.kind === 'script') {
      const current = await supabaseServer.from('prospecting_scripts').select('*').eq('id', body.id).single()
      dbError(current.error)
      const version = (current.data.version || 1) + 1
      const { data, error } = await supabaseServer.from('prospecting_scripts').update({ ...body.patch, version, updated_at: new Date().toISOString() }).eq('id', body.id).select('*').single()
      dbError(error)
      const saved = await supabaseServer.from('prospecting_script_versions').insert({ script_id: data.id, version, name: data.name, body: data.body })
      dbError(saved.error)
      return NextResponse.json(data)
    }
    throw new Error('Unknown settings update')
  })
}

export async function POST(request: NextRequest) {
  return opsRoute(async () => {
    const body = await request.json()
    if (body.kind === 'product') {
      const { data, error } = await supabaseServer.from('prospecting_products').insert(body.product).select('*').single()
      dbError(error)
      return NextResponse.json(data)
    }
    if (body.kind === 'script') {
      const { data, error } = await supabaseServer.from('prospecting_scripts').insert(body.script).select('*').single()
      dbError(error)
      await supabaseServer.from('prospecting_script_versions').insert({ script_id: data.id, version: 1, name: data.name, body: data.body })
      return NextResponse.json(data)
    }
    if (body.kind === 'view') {
      const { data, error } = await supabaseServer.from('prospecting_saved_views').insert({ name: body.name, filters: body.filters || {}, columns: body.columns || [] }).select('*').single()
      dbError(error)
      return NextResponse.json(data)
    }
    if (body.kind === 'expense') {
      const { data, error } = await supabaseServer.from('prospecting_expenses').insert(body.expense).select('*').single()
      dbError(error)
      return NextResponse.json(data)
    }
    if (body.kind === 'opportunity') {
      const { data, error } = await supabaseServer.from('prospecting_opportunities').insert(body.opportunity).select('*').single()
      dbError(error)
      if (body.opportunity.status === 'won') {
        await supabaseServer.from('prospecting_leads').update({ lifecycle_stage: 'won', existing_customer: true, updated_at: new Date().toISOString() }).eq('id', body.opportunity.lead_id)
      }
      return NextResponse.json(data)
    }
    if (body.kind === 'objection') {
      const { data, error } = await supabaseServer.from('prospecting_objections').insert(body.objection).select('*').single()
      dbError(error)
      return NextResponse.json(data)
    }
    throw new Error('Unknown settings action')
  })
}
