import { FollowUpStatus } from '@prisma/client'
import { db } from '@/lib/db'
import { LEAD_IN_PROGRESS_STATUSES } from '@/lib/leads'

export interface AgentLeadMetrics {
  totalAssignedLeads: number
  newLeads: number
  inProgressLeads: number
  qualifiedLeads: number
  negotiationLeads: number
  pendingFollowUps: number
  overdueFollowUps: number
  dealsSubmitted: number
  convertedLeads: number
}

/**
 * Computes real-time buyer-side Assigned Lead KPIs strictly for the given agentId.
 */
export async function getAgentLeadMetrics(agentId: string): Promise<AgentLeadMetrics> {
  const now = new Date()

  const [statusGroups, pendingFollowUps, overdueFollowUps] = await Promise.all([
    db.lead.groupBy({
      by: ['status'],
      where: { assignedAgentId: agentId, isDeleted: false },
      _count: { _all: true },
    }),
    db.leadFollowUp.count({
      where: {
        lead: { assignedAgentId: agentId, isDeleted: false },
        status: FollowUpStatus.PENDING,
      },
    }),
    db.leadFollowUp.count({
      where: {
        lead: { assignedAgentId: agentId, isDeleted: false },
        status: FollowUpStatus.PENDING,
        dueAt: { lt: now },
      },
    }),
  ])

  const counts: Record<string, number> = {}
  let totalAssignedLeads = 0
  for (const row of statusGroups) {
    counts[row.status] = row._count._all
    totalAssignedLeads += row._count._all
  }

  const inProgressLeads = LEAD_IN_PROGRESS_STATUSES.reduce(
    (sum, status) => sum + (counts[status] || 0),
    0
  )

  return {
    totalAssignedLeads,
    newLeads: counts.NEW || 0,
    inProgressLeads,
    qualifiedLeads: counts.QUALIFIED || 0,
    negotiationLeads: counts.NEGOTIATION || 0,
    pendingFollowUps,
    overdueFollowUps,
    dealsSubmitted: counts.DEAL_SUBMITTED || 0,
    convertedLeads: counts.CONVERTED || 0,
  }
}
