import React from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import { resolveDealCommission } from '@/lib/agent/financialCalculator'
import AgentCommissionsClient from '@/components/agent/AgentCommissionsClient'

export const dynamic = 'force-dynamic'

export default async function AgentCommissionsPage() {
  const headersList = await headers()
  const dummyReq = new Request('http://localhost:3000/agent/commissions', {
    headers: headersList,
  })

  const session = await getAgentFromRequest(dummyReq)
  if (!session) {
    redirect('/agent/login')
  }

  const agent = await db.agent.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      agentCode: true,
      name: true,
      email: true,
      phone: true,
      photoUrl: true,
      agencyName: true,
      verificationStatus: true,
      defaultCommissionPct: true,
    },
  })

  if (!agent) {
    redirect('/agent/login')
  }

  // Strict verification gate: only VERIFIED agents can access commissions
  if (agent.verificationStatus !== 'VERIFIED') {
    redirect('/agent/verify-profile')
  }

  // Fetch all deals tied to properties owned by this agent OR buyer-lead deals closed by this agent
  const allDeals = await db.deal.findMany({
    where: {
      OR: [
        { property: { agentId: agent.id } },
        { submittedByAgentId: agent.id },
      ],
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
          id: true,
          name: true,
          slug: true,
          cityName: true,
          mandateType: true,
          askingCurrency: true,
          ownerExpectedPrice: true,
          agentCommissionPct: true,
          area: true,
          areaSqft: true,
          commissionRatePerSqft: true,
        },
      },
    },
    orderBy: { closedAt: 'desc' },
  })

  const now = new Date().getTime()
  const ONE_DAY = 24 * 60 * 60 * 1000

  // Pipeline estimation
  const approvedProperties = await db.property.findMany({
    where: {
      agentId: agent.id,
      submissionStatus: 'APPROVED',
      isArchived: false,
    },
    select: {
      ownerExpectedPrice: true,
      agentCommissionPct: true,
    },
  })

  let totalPipelineEst = 0
  approvedProperties.forEach((p) => {
    const price = Number(p.ownerExpectedPrice || 0)
    const pct = Number(p.agentCommissionPct || agent.defaultCommissionPct || 2.0)
    totalPipelineEst += (price * pct) / 100
  })

  const records = allDeals.map((d) => {
    const salePrice = Number(d.actualSalePrice || d.property?.ownerExpectedPrice || 0)
    const pct = Number(d.property?.agentCommissionPct || agent.defaultCommissionPct || 2.0)
    const resolved = resolveDealCommission({ ...d, fallbackPct: pct })
    const isCompleted = d.status === 'COMPLETED'
    const recordDate = d.closedAt ? new Date(d.closedAt) : new Date(d.createdAt)

    return {
      id: d.id,
      dealRef: d.dealRef,
      propertyId: d.propertyId,
      propertyName: d.property?.name || 'Private Mandate',
      propertySlug: d.property?.slug || '',
      propertyCity: d.property?.cityName || 'Dubai',
      mandateType: d.property?.mandateType || 'EXCLUSIVE',
      salePrice,
      currency: d.saleCurrency || d.property?.askingCurrency || 'AED',
      agentCommissionPct: pct,
      soldAreaSqft: resolved.sqft,
      commissionRatePerSqft: resolved.ratePerSqft,
      commissionCurrency: resolved.currency,
      commissionAmount: resolved.amount,
      dealStatus: d.status,
      settlementStatus: isCompleted ? 'SETTLED_OFFLINE' : 'PENDING_CLOSURE',
      settlementMethod: 'Corporate Wire Remittance (Offline)',
      settlementRef: `WIRE-APX-${d.dealRef}`,
      closedAt: recordDate.toISOString(),
      timestamp: recordDate.getTime(),
    }
  })

  let totalCommissionEarned = 0
  let totalSettledOffline = 0
  let totalPendingAudit = 0

  records.forEach((r) => {
    totalCommissionEarned += r.commissionAmount
    if (r.settlementStatus === 'SETTLED_OFFLINE') {
      totalSettledOffline += r.commissionAmount
    } else {
      totalPendingAudit += r.commissionAmount
    }
  })

  const periodCounts = {
    '1m': records.filter((r) => r.timestamp >= now - 30 * ONE_DAY).length,
    '3m': records.filter((r) => r.timestamp >= now - 90 * ONE_DAY).length,
    '6m': records.filter((r) => r.timestamp >= now - 180 * ONE_DAY).length,
    '1y': records.filter((r) => r.timestamp >= now - 365 * ONE_DAY).length,
    all: records.length,
  }

  return (
    <AgentCommissionsClient
      agent={agent}
      initialSummary={{
        totalCommissionEarned,
        totalSettledOffline,
        totalPendingAudit,
        totalPipelineEst,
        currency: 'AED',
      }}
      initialRecords={records}
      initialPeriodCounts={periodCounts}
    />
  )
}
