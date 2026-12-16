import { NextResponse } from 'next/server'
import { requireAiUser } from '@/lib/ai/auth'
import { checkRateLimit } from '@/lib/ai/rateLimit'
import { AiError, toResponse } from '@/lib/ai/errors'
import { buildLeadCrmContext, formatLeadCrmContextText } from '@/lib/ai/crmRag'
import { generateStructured } from '@/lib/ai/invoke'
import { CRM_SYSTEM_PROMPT, buildCrmDraftPrompt } from '@/lib/ai/prompts'
import { crmDraftReq, crmDraftModel, crmDraftFinal } from '@/lib/ai/schemas'

export const runtime = 'nodejs'
export const maxDuration = 60

/**
 * POST /api/ai/crm-draft
 * Internal-only CRM AI assistant for Verified Agents and Admins.
 * Web search is strictly OFF; context comes strictly from scoped PostgreSQL CRM data
 * (and optional PUBLIC pgvector property matches), excluding commissions and admin notes.
 */
export async function POST(req: Request) {
  try {
    const user = await requireAiUser(req)
    checkRateLimit(`${user.kind}:${user.id}`)

    const rawBody = await req.json().catch(() => null)
    const parsed = crmDraftReq.safeParse(rawBody)
    if (!parsed.success) {
      throw new AiError(
        400,
        parsed.error.issues[0]?.message || 'Invalid request body.',
        { code: 'AI_INVALID_REQUEST' }
      )
    }

    const { mode, leadId, channel, agentNote, includeKbSearch, previousThread } =
      parsed.data

    if (mode === 'lead_followup' && !leadId) {
      throw new AiError(400, 'leadId is required for lead_followup drafts.', {
        code: 'AI_MISSING_LEAD_ID',
      })
    }

    let crmContextText: string | undefined
    if (leadId) {
      const crmCtx = await buildLeadCrmContext(user, leadId, {
        agentQuery: agentNote,
        includeKbSearch: Boolean(includeKbSearch),
      })
      crmContextText = formatLeadCrmContextText(crmCtx)
    }

    const result = await generateStructured({
      task: 'text',
      auditTask: `crm_draft_${mode}`,
      userId: user.id,
      userRole: user.kind === 'admin' ? 'ADMIN' : 'AGENT',
      name: 'crm_draft',
      system: CRM_SYSTEM_PROMPT,
      temperature: 0.5,
      modelSchema: crmDraftModel,
      final: crmDraftFinal,
      content: buildCrmDraftPrompt({
        mode,
        channel,
        senderName: user.name,
        crmContextText,
        previousThread,
        agentNote,
      }),
      skipCache: true,
      useWebSearch: false,
      allowInternalTerms: false,
    })

    return NextResponse.json(result)
  } catch (err) {
    return toResponse(err)
  }
}
