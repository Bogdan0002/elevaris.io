'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { assertOpsAccess } from '@/lib/ops/guard'
import { retryDelivery, tryInSandbox } from '@/lib/fence/server/delivery'
import { saveWalkthrough, STAGES, updateLead, walkthroughRequest, type Stage } from '@/lib/fence/server/leads'
import { companyBySlug, createCompany, draftOf, publishVersion, restoreVersion, saveDraft, setDisabled, type Company } from '@/lib/fence/server/store'
import { copyOf, fromTemplate, slugFrom } from '@/lib/fence/server/templates'
import { createLink, LINK_DAYS, revokeLink } from '@/lib/fence/server/tokens'

type Answer<T> = ({ ok: true } & T) | { ok: false; error: string }

/** Every action checks the login itself. A page that is hidden is not a page that is locked. */
async function locked<T extends object>(run: () => Promise<T>): Promise<Answer<T>> {
  try { await assertOpsAccess() } catch { return { ok: false, error: 'Please log in again' } }
  try { return { ok: true, ...(await run()) } } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0].message }
    return { ok: false, error: error instanceof Error ? error.message : 'Something went wrong' }
  }
}

/** Every change starts from the company in the address. Ids below it are always looked up inside that company. */
async function on<T extends object>(slug: string, run: (company: Company) => Promise<T>): Promise<Answer<T>> {
  return locked(async () => {
    const company = await companyBySlug(String(slug))
    if (!company) throw new Error('This configurator does not exist')
    const result = await run(company)
    revalidatePath('/preview/configurators', 'layout')
    return result
  })
}

const name = z.string().trim().min(3, 'Enter the name of the company').max(120)
const address = z.string().trim().max(80).transform(slugFrom).refine((value) => value.length >= 3, 'The address needs at least three letters or numbers')
const line = (what: string) => z.string().trim().min(2, `Enter ${what}`).max(120)

export async function createConfigurator(input: { name: string; slug: string; area: string; template: string }) {
  return locked(async () => {
    const who = z.object({ name, slug: address, area: line('the area'), template: z.enum(['full', 'small']) }).parse(input)
    const company = await createCompany(fromTemplate(who.template, who))
    revalidatePath('/preview/configurators')
    return { slug: company.slug }
  })
}

export async function duplicateConfigurator(slug: string, input: { name: string; slug: string }) {
  return on(slug, async (company) => {
    const who = z.object({ name, slug: address }).parse(input)
    return { slug: (await createCompany(copyOf(await draftOf(company), who))).slug }
  })
}

/** `base` is the version the editor was opened with, so two open tabs can't quietly undo each other. */
export async function saveSettings(slug: string, input: { settings: unknown; base: string | null; note?: string }) {
  return on(slug, async (company) => {
    if (company.draft_id !== input.base) throw new Error('Someone saved a newer version in the meantime. Reload this page first.')
    const version = await saveDraft(company, input.settings, String(input.note ?? ''))
    return { version: version.id, number: version.number }
  })
}

export async function publish(slug: string, versionId: string) {
  return on(slug, (company) => publishVersion(company, String(versionId)))
}

export async function goBack(slug: string, versionId: string) {
  return on(slug, async (company) => {
    const version = await restoreVersion(company, String(versionId))
    return { number: version.number, ...(await publishVersion(company, version.id)) }
  })
}

export async function switchOff(slug: string, disabled: boolean) {
  return on(slug, async (company) => { await setDisabled(company, disabled === true); return {} })
}

export async function saveLead(slug: string, id: string, input: { stage: string; owner: string; notes: string }) {
  return on(slug, async (company) => {
    const patch = z.object({ stage: z.enum(Object.keys(STAGES) as [Stage, ...Stage[]]), owner: z.string().trim().max(80), notes: z.string().max(8000) }).parse(input)
    await updateLead(company.id, id, patch)
    return {}
  })
}

export async function sendAgain(slug: string, leadId: string, jobId: string) {
  return on(slug, (company) => retryDelivery(company.id, leadId, jobId))
}

export async function makeLink(slug: string, leadId: string, input: { audience: string; days: number }) {
  return on(slug, async (company) => {
    const audience = input.audience === 'customer' ? 'customer' as const : 'staff' as const
    const token = await createLink(company.id, leadId, audience, LINK_DAYS.find((days) => days === input.days) ?? 30)
    return { path: `/fence/shared/${token}` }
  })
}

export async function switchOffLink(slug: string, id: string) {
  return on(slug, async (company) => { await revokeLink(company.id, id); return {} })
}

export async function addWalkthrough(slug: string) {
  return on(slug, async (company) => {
    const saved = await saveWalkthrough(company, await draftOf(company))
    if (!saved.id) throw new Error('This company is switched off')
    return { id: saved.id }
  })
}

/** Builds the real messages from a made-up request and gives them to a stand-in. Nothing leaves the server. */
export async function tryDelivery(slug: string) {
  return on(slug, async (company) => {
    const settings = await draftOf(company)
    return { results: await tryInSandbox(settings, walkthroughRequest(settings).request) }
  })
}