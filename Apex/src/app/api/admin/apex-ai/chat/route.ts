import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { toResponse, AiError } from '@/lib/ai/errors'
import type { BotScope } from '@/lib/ai/modelFactory'

export const dynamic = 'force-dynamic'

const VALID_SCOPES: BotScope[] = ['AGENT', 'CLIENT', 'ADMIN']

function parseScope(raw: string | null): BotScope {
  const upper = (raw || 'AGENT').trim().toUpperCase()
  return VALID_SCOPES.includes(upper as BotScope) ? (upper as BotScope) : 'AGENT'
}

/**
 * GET /api/admin/apex-ai/chat?scope=AGENT|CLIENT|ADMIN&sessionId=<optional>&search=<optional>
 * Lists real AI chat sessions conducted by Agents, Clients, or Admins,
 * and returns the full message transcript when `sessionId` is provided.
 */
export async function GET(req: Request) {
  try {
    await requireAdminOnlyAiUser(req)
    const { searchParams } = new URL(req.url)
    const scope = parseScope(searchParams.get('scope'))
    const sessionId = searchParams.get('sessionId')?.trim() || ''
    const search = searchParams.get('search')?.trim().toLowerCase() || ''

    // If requesting a specific session transcript
    if (sessionId) {
      const session = await db.aiChatSession.findUnique({
        where: { id: sessionId },
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              role: true,
              content: true,
              promptTokens: true,
              completionTokens: true,
              latencyMs: true,
              sources: true,
              metadata: true,
              createdAt: true,
              attachments: {
                select: {
                  id: true,
                  fileName: true,
                  detectedMime: true,
                  sizeBytes: true,
                  status: true,
                  summary: true,
                },
              },
            },
          },
        },
      })

      if (!session) {
        throw new AiError(404, 'Chat session not found.', { code: 'NOT_FOUND' })
      }

      let userLabel = session.userRole
      let userSublabel: string | null = null
      if (session.userId && session.userRole === 'AGENT') {
        const agent = await db.agent.findUnique({
          where: { id: session.userId },
          select: { name: true, email: true, agentCode: true },
        })
        if (agent) {
          userLabel = agent.name
          userSublabel = `${agent.agentCode} · ${agent.email}`
        }
      } else if (session.userId && session.userRole === 'ADMIN') {
        const adminUser = await db.adminUser.findUnique({
          where: { id: session.userId },
          select: { name: true, email: true },
        })
        if (adminUser) {
          userLabel = adminUser.name || adminUser.email
          userSublabel = adminUser.email
        }
      } else if (session.leadId) {
        const lead = await db.lead.findUnique({
          where: { id: session.leadId },
          select: { name: true, phone: true, leadRef: true },
        })
        if (lead) {
          userLabel = lead.name
          userSublabel = [lead.phone, lead.leadRef].filter(Boolean).join(' · ')
        }
      } else if (session.userRole === 'PUBLIC') {
        userLabel = 'Client Visitor'
      }

      return NextResponse.json({
        session: {
          id: session.id,
          botScope: session.botScope,
          userRole: session.userRole,
          userId: session.userId,
          leadId: session.leadId,
          mode: session.mode,
          needsHumanAt: session.needsHumanAt,
          handoffReason: session.handoffReason,
          userLabel,
          userSublabel,
          title: session.title || 'Untitled Chat',
          createdAt: session.createdAt,
          updatedAt: session.updatedAt,
          messages: session.messages,
        },
      })
    }

    // List all sessions for this scope
    const sessions = await db.aiChatSession.findMany({
      where: { botScope: scope },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      include: {
        messages: {
          select: {
            id: true,
            promptTokens: true,
            completionTokens: true,
            createdAt: true,
          },
        },
      },
    })

    const agentIds = Array.from(
      new Set(sessions.filter((s) => s.userRole === 'AGENT' && s.userId).map((s) => s.userId!))
    )
    const adminIds = Array.from(
      new Set(sessions.filter((s) => s.userRole === 'ADMIN' && s.userId).map((s) => s.userId!))
    )
    const leadIds = Array.from(
      new Set(sessions.filter((s) => s.leadId).map((s) => s.leadId!))
    )

    const [agents, admins, leads] = await Promise.all([
      agentIds.length > 0
        ? db.agent.findMany({
            where: { id: { in: agentIds } },
            select: { id: true, name: true, email: true, agentCode: true },
          })
        : Promise.resolve([]),
      adminIds.length > 0
        ? db.adminUser.findMany({
            where: { id: { in: adminIds } },
            select: { id: true, name: true, email: true },
          })
        : Promise.resolve([]),
      leadIds.length > 0
        ? db.lead.findMany({
            where: { id: { in: leadIds } },
            select: { id: true, name: true, phone: true, leadRef: true },
          })
        : Promise.resolve([]),
    ])

    const agentMap = new Map(agents.map((a) => [a.id, a]))
    const adminMap = new Map(admins.map((a) => [a.id, a]))
    const leadMap = new Map(leads.map((l) => [l.id, l]))

    let items = sessions.map((s) => {
      let userLabel = s.userRole === 'PUBLIC' ? 'Client Visitor' : s.userRole
      let userSublabel: string | null = null

      if (s.userRole === 'AGENT' && s.userId && agentMap.has(s.userId)) {
        const a = agentMap.get(s.userId)!
        userLabel = a.name
        userSublabel = `${a.agentCode} · ${a.email}`
      } else if (s.userRole === 'ADMIN' && s.userId && adminMap.has(s.userId)) {
        const u = adminMap.get(s.userId)!
        userLabel = u.name || u.email
        userSublabel = u.email
      } else if (s.leadId && leadMap.has(s.leadId)) {
        const l = leadMap.get(s.leadId)!
        userLabel = l.name
        userSublabel = [l.phone, l.leadRef].filter(Boolean).join(' · ')
      }

      const totalTokens = s.messages.reduce(
        (acc, m) => acc + (m.promptTokens ?? 0) + (m.completionTokens ?? 0),
        0
      )
      const lastMessageAt =
        s.messages.length > 0
          ? s.messages[s.messages.length - 1].createdAt
          : s.updatedAt

      return {
        id: s.id,
        botScope: s.botScope,
        userRole: s.userRole,
        mode: s.mode,
        needsHumanAt: s.needsHumanAt,
        handoffReason: s.handoffReason,
        leadId: s.leadId,
        userLabel,
        userSublabel,
        title: s.title || 'Untitled Chat',
        messageCount: s.messages.length,
        totalTokens,
        createdAt: s.createdAt,
        lastMessageAt,
      }
    })

    if (search) {
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(search) ||
          item.userLabel.toLowerCase().includes(search) ||
          (item.userSublabel || '').toLowerCase().includes(search)
      )
    }

    return NextResponse.json({ scope, sessions: items })
  } catch (err) {
    return toResponse(err)
  }
}

/**
 * DELETE /api/admin/apex-ai/chat?sessionId=<id>
 * Removes a chat session and cascades deletion to its messages.
 */
export async function DELETE(req: Request) {
  try {
    await requireAdminOnlyAiUser(req)
    const { searchParams } = new URL(req.url)
    const sessionId = searchParams.get('sessionId')?.trim()

    if (!sessionId) {
      throw new AiError(400, 'Missing sessionId parameter.', { code: 'MISSING_ID' })
    }

    await db.aiChatSession.delete({ where: { id: sessionId } })
    return NextResponse.json({ success: true, deletedId: sessionId })
  } catch (err) {
    return toResponse(err)
  }
}
