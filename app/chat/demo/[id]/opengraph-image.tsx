import { ImageResponse } from 'next/og'
import { lookOf } from '@/lib/ai-chat/look'
import { load } from './load'

// The picture under the link in the text message. The shop sees its own logo and color before it opens anything.
export const runtime = 'nodejs'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'An AI assistant that answers customers on your website'

async function heavy(): Promise<ArrayBuffer | undefined> {
  try {
    const css = await (await fetch('https://fonts.googleapis.com/css2?family=Archivo:wght@700', { signal: AbortSignal.timeout(3000) })).text()
    const url = /src: url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/.exec(css)?.[1]
    return url ? await (await fetch(url, { signal: AbortSignal.timeout(3000) })).arrayBuffer() : undefined
  } catch { return undefined }
}

export default async function Picture({ params }: { params: { id: string } }) {
  const [demo, font] = await Promise.all([load(params.id), heavy()])
  const look = lookOf(demo?.brand.color || '#2563eb')
  // Only formats this renderer can draw.
  const logo = demo?.brand.logo && /^data:image\/(png|jpeg)|\.(png|jpe?g)$/i.test(demo.brand.logo) ? demo.brand.logo : undefined
  const question = demo?.knowledge.questions[0]?.en || 'How much is it?'
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 64, background: `linear-gradient(135deg, ${look.brand}, ${look.deep})`, color: look.onBrand, fontFamily: font ? 'Archivo' : undefined }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          {logo ? <div style={{ display: 'flex', padding: 16, borderRadius: 22, background: demo?.brand.plate === 'dark' ? '#11151b' : '#ffffff' }}><img src={logo} alt="" height={96} style={{ maxWidth: 260, objectFit: 'contain' }} /></div> : null}
          <div style={{ display: 'flex', fontSize: 44, maxWidth: 780, lineHeight: 1.1 }}>{demo?.knowledge.business.name || 'Elevaris AI Chat'}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', alignSelf: 'flex-end', maxWidth: 860, padding: '24px 34px', borderRadius: '34px 34px 8px 34px', background: look.onBrand, color: look.brand, fontSize: 42 }}>{question}</div>
          <div style={{ display: 'flex', alignSelf: 'flex-start', alignItems: 'center', gap: 14, padding: '32px 36px', borderRadius: '8px 34px 34px 34px', background: '#ffffff' }}>
            {[1, 0.65, 0.35].map((opacity) => <div key={opacity} style={{ width: 20, height: 20, borderRadius: 10, background: '#10151c', opacity }} />)}
          </div>
        </div>
        <div style={{ display: 'flex', fontSize: 34 }}>Tap to see how it answers your customers</div>
      </div>
    ),
    { ...size, fonts: font ? [{ name: 'Archivo', data: font, weight: 700, style: 'normal' }] : undefined, headers: { 'Cache-Control': 'public, max-age=3600' } },
  )
}
