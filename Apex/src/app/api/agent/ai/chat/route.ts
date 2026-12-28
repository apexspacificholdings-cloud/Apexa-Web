import { FollowUpStatus } from '@prisma/client'
import { NextResponse } from 'next/server'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import { toResponse, AiError } from '@/lib/ai/errors'
import { checkRateLimit } from '@/lib/ai/rateLimit'
import { runScopedRagChat } from '@/lib/ai/ragEngine'

export const dynamic = 'force-dynamic'

const LEAD_QUERY_REGEX =
  /\b(lead|leads|assigned|buyer|buyers|client|clients|follow[\s-]?up|followups|pipeline|converted|contacted|shortlisted)\b/i

function formatBudget(
  currency: string | null,
  min: number | null,
  max: number | null
): string | null {
  if (min === null && max === null) return null
  const prefix = currency ? `${currency} ` : ''
  if (min !== null && max !== null) {
    return `${prefix}${min.toLocaleString()} - ${max.toLocaleString()}`
  }
  if (min !== null) return `${prefix}${min.toLocaleString()}+`
  return `Up to ${prefix}${max!.toLocaleString()}`
}

async function buildAgentLiveLeadsContext(agentId: string): Promise<string> {
  const leads = await db.lead.findMany({
    where: {
      assignedAgentId: agentId,
      isDeleted: false,
    },
    orderBy: [{ assignedAgentAt: 'desc' }, { createdAt: 'desc' }],
    take: 25,
    select: {
      id: true,
      leadRef: true,
      name: true,
      email: true,
      phone: true,
      country: true,
      preferredCountry: true,
      preferredCategory: true,
      budgetMin: true,
      budgetMax: true,
      budgetCurrency: true,
      status: true,
      assignedAgentAt: true,
      propertyInterests: {
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          property: {
            select: { name: true },
          },
        },
      },
      communications: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          channel: true,
          summary: true,
          createdAt: true,
        },
      },
      followUps: {
        where: { status: FollowUpStatus.PENDING },
        orderBy: { dueAt: 'asc' },
        take: 1,
        select: {
          title: true,
          channel: true,
          dueAt: true,
        },
      },
    },
  })

  if (leads.length === 0) {
    return 'Assigned Leads (Live Count: 0): You currently have no buyer leads assigned to your account.'
  }

  const lines = leads.map((lead, idx) => {
    const budget = formatBudget(
      lead.budgetCurrency,
      lead.budgetMin ? Number(lead.budgetMin) : null,
      lead.budgetMax ? Number(lead.budgetMax) : null
    )
    const properties = lead.propertyInterests
      .map((pi) => pi.property?.name)
      .filter((n): n is string => Boolean(n))
    const lastComm = lead.communications[0]
    const nextFollowUp = lead.followUps[0]

    const parts = [
      `${idx + 1}. **${lead.name}** (${lead.leadRef}) — Status: ${lead.status}`,
      `   - Email: ${lead.email || 'Not provided'} | Phone: ${lead.phone || 'Not provided'}`,
      `   - Preference: ${[lead.preferredCountry || lead.country, lead.preferredCategory].filter(Boolean).join(' · ') || 'Not specified'}`,
      budget ? `   - Budget: ${budget}` : null,
      properties.length > 0
        ? `   - Interested Properties: ${properties.join(', ')}`
        : null,
      lastComm
        ? `   - Last Update (${lastComm.channel}, ${lastComm.createdAt.toLocaleDateString()}): ${lastComm.summary}`
        : null,
      nextFollowUp
        ? `   - Next Follow-Up (${nextFollowUp.channel}, due ${nextFollowUp.dueAt.toLocaleDateString()}): ${nextFollowUp.title}`
        : null,
      `   - Link: [Open Lead](/agent/leads/${lead.id})`,
    ].filter((line): line is string => Boolean(line))

    return parts.join('\n')
  })

  return `Assigned Leads (Live Count: ${leads.length}, strictly scoped to your agent account):\n\n${lines.join('\n\n')}`
}

/**
 * POST /api/agent/ai/chat
 * Body: { message: string, sessionId?: string | null }
 * Authenticated Agent Portal RAG chatbot endpoint.
 * Strictly isolated to kbScope = "AGENT" using ADMIN_AGENT_BOT.
 * Allows UNVERIFIED / PENDING_REVIEW agents to ask KYC & onboarding questions; blocks SUSPENDED.
 */
export async function POST(req: Request) {
  try {
    const agent = await getAgentFromRequest(req)
    if (!agent) {
      throw new AiError(401, 'Unauthorized: Agent login required.', {
        code: 'AI_UNAUTHORIZED',
      })
    }

    if (agent.verificationStatus === 'SUSPENDED') {
      throw new AiError(403, 'Your agent account is currently suspended.', {
        code: 'AI_AGENT_SUSPENDED',
      })
    }

    checkRateLimit(`agent-chat:${agent.id}`)

    const body = await req.json().catch(() => ({}))
    const message = String(body?.message || '').trim()

    if (!message) {
      throw new AiError(400, 'Message cannot be empty.', { code: 'EMPTY_MESSAGE' })
    }
    if (message.length > 2000) {
      throw new AiError(400, 'Message is too long (max 2000 characters).', {
        code: 'MESSAGE_TOO_LONG',
      })
    }

    const sessionId =
      typeof body?.sessionId === 'string' && body.sessionId.trim()
        ? body.sessionId.trim()
        : null

    const attachmentIds = Array.isArray(body?.attachmentIds)
      ? body.attachmentIds
          .filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x: string) => x.trim())
          .slice(0, 3)
      : undefined

    let liveContext: string | null = null
    if (agent.verificationStatus === 'VERIFIED' && LEAD_QUERY_REGEX.test(message)) {
      liveContext = await buildAgentLiveLeadsContext(agent.id)
    }

    const result = await runScopedRagChat({
      scope: 'AGENT',
      userId: agent.id,
      userRole: 'AGENT',
      message,
      sessionId,
      topK: 6,
      liveContext,
      attachmentIds,
    })

    return NextResponse.json({
      success: true,
      reply: result.reply,
      sessionId: result.sessionId,
      sources: result.sources,
      ...(result.attachments ? { attachments: result.attachments } : {}),
      usage: {
        totalTokens: result.usage.totalTokens,
        latencyMs: result.usage.latencyMs,
      },
    })
  } catch (err) {
    return toResponse(err)
  }
}
