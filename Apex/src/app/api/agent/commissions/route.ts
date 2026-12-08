import { NextRequest, NextResponse } from 'next/server'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import { resolveDealCommission } from '@/lib/agent/financialCalculator'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const session = await getAgentFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized agent session' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const period = searchParams.get('period') || 'all'

    // Fetch agent profile
    const agent = await db.agent.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        agentCode: true,
        name: true,
        defaultCommissionPct: true,
      },
    })

    if (!agent) {
      return NextResponse.json({ error: 'Agent record not found' }, { status: 404 })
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

    function getPeriodCutoff(p: string): number | null {
      switch (p) {
        case '1m':
          return now - 30 * ONE_DAY
        case '3m':
          return now - 90 * ONE_DAY
        case '6m':
          return now - 180 * ONE_DAY
        case '1y':
          return now - 365 * ONE_DAY
        case 'all':
        default:
          return null
      }
    }

    const periodCutoff = getPeriodCutoff(period)

    // Also get active pipeline from approved properties
    const approvedProperties = await db.property.findMany({
      where: {
        agentId: agent.id,
        submissionStatus: 'APPROVED',
        isArchived: false,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        cityName: true,
        mandateType: true,
        askingCurrency: true,
        ownerExpectedPrice: true,
        agentCommissionPct: true,
        updatedAt: true,
      },
    })

    let totalPipelineEst = 0
    approvedProperties.forEach((p) => {
      const price = Number(p.ownerExpectedPrice || 0)
      const pct = Number(p.agentCommissionPct || agent.defaultCommissionPct || 2.0)
      totalPipelineEst += (price * pct) / 100
    })

    // Map deals to ledger records using per-sqft calculation (with legacy % fallback)
    const allRecords = allDeals.map((d) => {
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

    // Filter by period
    const filteredRecords = periodCutoff
      ? allRecords.filter((r) => r.timestamp >= periodCutoff)
      : allRecords

    // Compute period-based aggregates
    let totalCommissionEarned = 0
    let totalSettledOffline = 0
    let totalPendingAudit = 0

    filteredRecords.forEach((r) => {
      totalCommissionEarned += r.commissionAmount
      if (r.settlementStatus === 'SETTLED_OFFLINE') {
        totalSettledOffline += r.commissionAmount
      } else {
        totalPendingAudit += r.commissionAmount
      }
    })

    // Period summary counts for tabs
    const periodCounts = {
      '1m': allRecords.filter((r) => r.timestamp >= now - 30 * ONE_DAY).length,
      '3m': allRecords.filter((r) => r.timestamp >= now - 90 * ONE_DAY).length,
      '6m': allRecords.filter((r) => r.timestamp >= now - 180 * ONE_DAY).length,
      '1y': allRecords.filter((r) => r.timestamp >= now - 365 * ONE_DAY).length,
      all: allRecords.length,
    }

    return NextResponse.json({
      summary: {
        totalCommissionEarned,
        totalSettledOffline,
        totalPendingAudit,
        totalPipelineEst,
        currency: 'AED',
      },
      periodCounts,
      records: filteredRecords,
    })
  } catch (error) {
    console.error('Error fetching agent commissions:', error)
    return NextResponse.json(
      { error: 'Internal server error fetching commissions' },
      { status: 500 }
    )
  }
}
