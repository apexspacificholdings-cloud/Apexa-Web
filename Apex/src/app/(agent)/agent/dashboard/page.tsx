import React from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { getAgentLeadMetrics } from '@/lib/agent/agentLeadMetrics'
import { resolveDealCommission } from '@/lib/agent/financialCalculator'
import { db } from '@/lib/db'
import AgentDashboardClient from '@/components/agent/AgentDashboardClient'

export const dynamic = 'force-dynamic'

export default async function AgentDashboardPage() {
  const headersList = await headers()
  // Mock request object to extract agent from cookie header
  const dummyReq = new Request('http://localhost:3000/agent/dashboard', {
    headers: headersList,
  })

  const session = await getAgentFromRequest(dummyReq)
  if (!session) {
    redirect('/agent/login')
  }

  // Fetch live agent from DB
  const agent = await db.agent.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      agentCode: true,
      name: true,
      email: true,
      phone: true,
      photoUrl: true,
      verificationStatus: true,
      agencyName: true,
      locationCity: true,
      defaultCommissionPct: true,
    },
  })

  if (!agent) {
    redirect('/agent/login')
  }

  // Strict verification gate: only VERIFIED agents can access portal dashboard
  if (agent.verificationStatus !== 'VERIFIED') {
    redirect('/agent/verify-profile')
  }

  // Strict agent-isolated metrics
  const [
    totalProperties,
    pendingReview,
    changesRequested,
    approvedPublished,
    recentProperties,
    propertiesForCommission,
    unreadNotificationsCount,
    leadMetrics,
  ] = await Promise.all([
    db.property.count({
      where: { agentId: agent.id, isArchived: false },
    }),
    db.property.count({
      where: { agentId: agent.id, submissionStatus: 'PENDING_REVIEW', isArchived: false },
    }),
    db.property.count({
      where: { agentId: agent.id, submissionStatus: 'CHANGES_REQUESTED', isArchived: false },
    }),
    db.property.count({
      where: { agentId: agent.id, submissionStatus: 'APPROVED', isPublished: true, isArchived: false },
    }),
    db.property.findMany({
      where: { agentId: agent.id, isArchived: false },
      orderBy: { updatedAt: 'desc' },
      take: 5,
      select: {
        id: true,
        name: true,
        slug: true,
        submissionStatus: true,
        mandateType: true,
        askingCurrency: true,
        askingPriceNumeric: true,
        ownerExpectedPrice: true,
        agentCommissionPct: true,
        adminFeedbackNotes: true,
        cityName: true,
        updatedAt: true,
      },
    }),
    db.property.findMany({
      where: {
        agentId: agent.id,
        isArchived: false,
        ownerExpectedPrice: { not: null },
        agentCommissionPct: { not: null },
      },
      select: {
        ownerExpectedPrice: true,
        agentCommissionPct: true,
        askingCurrency: true,
      },
    }),
    db.agentNotification.count({
      where: { agentId: agent.id, isRead: false },
    }),
    getAgentLeadMetrics(agent.id),
  ])

  const completedDeals = await db.deal.findMany({
    where: {
      OR: [
        { property: { agentId: agent.id } },
        { submittedByAgentId: agent.id },
      ],
      status: 'COMPLETED',
    },
    include: {
      lead: {
        select: {
          assignedSqft: true,
          commissionRatePerSqft: true,
          commissionCurrency: true,
        },
      },
      property: {
        select: {
          agentCommissionPct: true,
          askingCurrency: true,
          area: true,
          areaSqft: true,
          commissionRatePerSqft: true,
        },
      },
    },
  })

  const dealsClosed = completedDeals.length
  let receivedCommissionTotal = 0
  const receivedByCurrency: Record<string, number> = {}
  for (const d of completedDeals) {
    const pct = d.property?.agentCommissionPct !== null && d.property?.agentCommissionPct !== undefined
      ? Number(d.property.agentCommissionPct)
      : 0
    const resolved = resolveDealCommission({ ...d, fallbackPct: pct })
    receivedCommissionTotal += resolved.amount
    receivedByCurrency[resolved.currency] =
      Math.round(((receivedByCurrency[resolved.currency] || 0) + resolved.amount) * 100) / 100
  }

  // Include active assigned leads' per-sqft estimated commissions in pipeline
  const activeLeadsWithCommission = await db.lead.findMany({
    where: {
      assignedAgentId: agent.id,
      status: { notIn: ['CONVERTED', 'LOST', 'NOT_INTERESTED'] },
      estimatedCommission: { not: null },
    },
    select: {
      estimatedCommission: true,
      commissionCurrency: true,
    },
  })

  let estimatedCommissionPipeline = 0
  const pipelineByCurrency: Record<string, number> = {}
  for (const l of activeLeadsWithCommission) {
    const est = Number(l.estimatedCommission || 0)
    if (est > 0) {
      const cur = (l.commissionCurrency || 'INR').toUpperCase()
      estimatedCommissionPipeline += est
      pipelineByCurrency[cur] = Math.round(((pipelineByCurrency[cur] || 0) + est) * 100) / 100
    }
  }
  for (const p of propertiesForCommission) {
    if (p.ownerExpectedPrice && p.agentCommissionPct) {
      const cut = (Number(p.ownerExpectedPrice) * Number(p.agentCommissionPct)) / 100
      const cur = (p.askingCurrency || 'USD').toUpperCase()
      estimatedCommissionPipeline += cut
      pipelineByCurrency[cur] = Math.round(((pipelineByCurrency[cur] || 0) + cut) * 100) / 100
    }
  }

  return (
    <AgentDashboardClient
      agent={{
        ...agent,
        defaultCommissionPct: Number(agent.defaultCommissionPct),
      }}
      metrics={{
        totalProperties,
        pendingReview,
        changesRequested,
        approvedPublished,
        dealsClosed,
        receivedCommissionTotal: Math.round(receivedCommissionTotal * 100) / 100,
        estimatedCommissionPipeline: Math.round(estimatedCommissionPipeline * 100) / 100,
        pipelineByCurrency,
        receivedByCurrency,
      }}
      unreadNotificationsCount={unreadNotificationsCount}
      leadMetrics={leadMetrics}
      recentProperties={recentProperties.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        submissionStatus: p.submissionStatus as any,
        mandateType: p.mandateType,
        askingCurrency: p.askingCurrency || 'AED',
        askingPriceNumeric: p.askingPriceNumeric ? Number(p.askingPriceNumeric) : null,
        ownerExpectedPrice: p.ownerExpectedPrice ? Number(p.ownerExpectedPrice) : null,
        agentCommissionPct: p.agentCommissionPct ? Number(p.agentCommissionPct) : null,
        adminFeedbackNotes: p.adminFeedbackNotes,
        cityName: p.cityName,
        updatedAt: p.updatedAt.toISOString(),
      }))}
    />
  )
}
