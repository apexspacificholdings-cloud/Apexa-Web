import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { FollowUpStatus, LeadStatus } from '@prisma/client'
import { LEAD_IN_PROGRESS_STATUSES } from '@/lib/leads'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/agents/leads
 * Admin performance & operational monitor of all agent-assigned leads,
 * communications, follow-ups, recommendations, and deal submissions.
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_READ)
  if (auth instanceof Response) return auth

  try {
    const sp = request.nextUrl.searchParams
    const agentIdFilter = sp.get('agentId')?.trim()
    const statusFilter = sp.get('status')?.trim().toUpperCase()
    const now = new Date()

    const [agents, leads] = await Promise.all([
      db.agent.findMany({
        select: {
          id: true,
          agentCode: true,
          name: true,
          email: true,
          verificationStatus: true,
          locationCity: true,
        },
        orderBy: { name: 'asc' },
      }),
      db.lead.findMany({
        where: {
          isDeleted: false,
          assignedAgentId:
            agentIdFilter && agentIdFilter !== 'ALL' ? agentIdFilter : { not: null },
          ...(statusFilter &&
          statusFilter !== 'ALL' &&
          Object.values(LeadStatus).includes(statusFilter as LeadStatus)
            ? { status: statusFilter as LeadStatus }
            : {}),
        },
        include: {
          assignedAgent: {
            select: { id: true, agentCode: true, name: true, email: true },
          },
          propertyInterests: {
            include: {
              property: { select: { id: true, name: true, askingCurrency: true } },
            },
          },
          communications: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          followUps: {
            where: { status: FollowUpStatus.PENDING },
            orderBy: { dueAt: 'asc' },
          },
          deals: {
            select: {
              id: true,
              dealRef: true,
              status: true,
              actualSalePrice: true,
              saleCurrency: true,
            },
            orderBy: { createdAt: 'desc' },
          },
          _count: {
            select: { communications: true, followUps: true, propertyInterests: true },
          },
        },
        orderBy: [{ assignedAgentAt: 'desc' }, { updatedAt: 'desc' }],
      }),
    ])

    const inProgressSet = new Set<string>(LEAD_IN_PROGRESS_STATUSES)
    const agentStatsMap = new Map<
      string,
      {
        agentId: string
        agentCode: string
        name: string
        email: string
        verificationStatus: string
        totalLeads: number
        newLeads: number
        inProgressLeads: number
        qualifiedLeads: number
        dealSubmittedLeads: number
        convertedLeads: number
        lostOrUnreachableLeads: number
        pendingFollowUps: number
        overdueFollowUps: number
        totalCommunications: number
      }
    >()

    for (const ag of agents) {
      agentStatsMap.set(ag.id, {
        agentId: ag.id,
        agentCode: ag.agentCode,
        name: ag.name,
        email: ag.email,
        verificationStatus: ag.verificationStatus,
        totalLeads: 0,
        newLeads: 0,
        inProgressLeads: 0,
        qualifiedLeads: 0,
        dealSubmittedLeads: 0,
        convertedLeads: 0,
        lostOrUnreachableLeads: 0,
        pendingFollowUps: 0,
        overdueFollowUps: 0,
        totalCommunications: 0,
      })
    }

    const serializedLeads = leads.map((l) => {
      if (l.assignedAgentId && agentStatsMap.has(l.assignedAgentId)) {
        const st = agentStatsMap.get(l.assignedAgentId)!
        st.totalLeads += 1
        if (l.status === LeadStatus.NEW) st.newLeads += 1
        else if (inProgressSet.has(l.status)) st.inProgressLeads += 1
        else if (l.status === LeadStatus.QUALIFIED) st.qualifiedLeads += 1
        else if (l.status === LeadStatus.DEAL_SUBMITTED) st.dealSubmittedLeads += 1
        else if (l.status === LeadStatus.CONVERTED) st.convertedLeads += 1
        else st.lostOrUnreachableLeads += 1

        st.pendingFollowUps += l.followUps.length
        st.overdueFollowUps += l.followUps.filter((f) => f.dueAt < now).length
        st.totalCommunications += l._count.communications
      }

      return {
        ...l,
        budgetMin: l.budgetMin !== null ? Number(l.budgetMin) : null,
        budgetMax: l.budgetMax !== null ? Number(l.budgetMax) : null,
        lastCommunication: l.communications[0] || null,
        overdueFollowUpsCount: l.followUps.filter((f) => f.dueAt < now).length,
        pendingFollowUpsCount: l.followUps.length,
        deals: l.deals.map((d) => ({
          ...d,
          actualSalePrice: d.actualSalePrice !== null ? Number(d.actualSalePrice) : null,
        })),
      }
    })

    return NextResponse.json({
      success: true,
      agentPerformance: Array.from(agentStatsMap.values()).sort(
        (a, b) => b.totalLeads - a.totalLeads
      ),
      leads: serializedLeads,
      agents,
    })
  } catch (error) {
    console.error('Error fetching admin agent leads:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to load agent leads performance.' },
      { status: 500 }
    )
  }
}
