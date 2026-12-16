'use client'

import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'
import { getTemplateById } from '@/lib/templates/registry'
import { FAMILY_LABEL, TEMPLATE_FAMILY, type TemplateFit } from '@/lib/previews/template-fit'

export function TemplateFamilyBadge({ templateId }: { templateId?: string }) {
  const family = templateId ? TEMPLATE_FAMILY[templateId]?.family : undefined
  const tone = family === 'cleaning' ? 'border-sky-400/30 bg-sky-400/10 text-sky-300' : family ? 'border-amber-400/30 bg-amber-400/10 text-amber-300' : 'border-white/10 bg-white/5 text-[#9A9A9A]'
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${tone}`}>
      {family ? FAMILY_LABEL[family] : templateId || 'No template'}
    </span>
  )
}

export function MismatchPill({ fit }: { fit: TemplateFit }) {
  const error = fit.issues.find((issue) => issue.level === 'error')
  if (!error) return null
  return (
    <span title={error.message} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-400">
      <ShieldAlert className="h-3 w-3" />
      Template mismatch
    </span>
  )
}

export function TemplateFitPanel({
  fit,
  templateId,
  onFixTemplate,
  onFixGbpCategory,
}: {
  fit: TemplateFit
  templateId: string
  onFixTemplate?: (templateId: string) => void
  onFixGbpCategory?: (category: string) => void
}) {
  const hasError = fit.issues.some((issue) => issue.level === 'error')
  return (
    <div className={`space-y-3 rounded-xl border p-4 ${hasError ? 'border-red-500/50 bg-red-500/[0.07]' : 'border-white/10 bg-black/20'}`}>
      <div className="grid gap-2 text-sm sm:grid-cols-3">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-[#9A9A9A]">Selected template</div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-white">
            <TemplateFamilyBadge templateId={templateId} />
            <span className="text-xs text-[#CFCFCF]">{getTemplateById(templateId)?.name || templateId}</span>
          </div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-[#9A9A9A]">Detected business</div>
          <div className="mt-1 text-white">
            {fit.detectedFamily ? FAMILY_LABEL[fit.detectedFamily] : <span className="text-[#9A9A9A]">Unclear — check manually</span>}
            {fit.detectedCategory && <span className="block text-xs text-[#CFCFCF]">{fit.detectedCategory}</span>}
          </div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-[#9A9A9A]">Primary service</div>
          <div className="mt-1 text-xs text-[#CFCFCF]">{fit.primaryService || '—'}</div>
        </div>
      </div>

      {fit.issues.length === 0 ? (
        <p className="flex items-center gap-2 text-xs font-medium text-green-400">
          <CheckCircle2 className="h-4 w-4" />
          Template matches the business.
        </p>
      ) : (
        <ul className="space-y-2">
          {fit.issues.map((issue) => (
            <li key={issue.message} className={`flex flex-wrap items-start gap-2 text-xs ${issue.level === 'error' ? 'text-red-300' : 'text-amber-200'}`}>
              {issue.level === 'error' ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
              <span className="min-w-0 flex-1 leading-relaxed">{issue.message}</span>
              {issue.fixTemplateId && onFixTemplate && (
                <button
                  type="button"
                  onClick={() => onFixTemplate(issue.fixTemplateId!)}
                  className="rounded-md border border-white/20 bg-white/10 px-2 py-1 font-semibold text-white hover:bg-white/20"
                >
                  Use {getTemplateById(issue.fixTemplateId)?.name || issue.fixTemplateId}
                </button>
              )}
              {issue.fixGbpCategory && onFixGbpCategory && (
                <button
                  type="button"
                  onClick={() => onFixGbpCategory(issue.fixGbpCategory!)}
                  className="rounded-md border border-white/20 bg-white/10 px-2 py-1 font-semibold text-white hover:bg-white/20"
                >
                  Set category: {issue.fixGbpCategory}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
