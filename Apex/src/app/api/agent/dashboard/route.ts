import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { getAgentLeadMetrics } from '@/lib/agent/agentLeadMetrics'
import { db } from '@/lib/db'

export async function GET(request: NextRequest) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const agentId = (agentOrRes as any).id

  try {
    // 1. Fetch live agent profile
    const agent = await db.agent.findUnique({
      where: { id: agentId },
      select: {
        id: true,
        agentCode: true,
        name: true,
        email: true,
        phone: true,
        verificationStatus: true,
        locationCity: true,
        agencyName: true,
        defaultCommissionPct: true,
      },
    })

    if (!agent) {
      return NextResponse.json(
        { success: false, error: 'Agent profile not found.' },
        { status: 404 }
      )
    }

    // 2. Aggregate metrics strictly where agentId = agent.id
    const [
      totalProperties,
      pendingReview,
      changesRequested,
      approvedPublished,
      recentProperties,
      propertiesForCommission,
    ] = await Promise.all([
      db.property.count({
        where: { agentId, isArchived: false },
      }),
      db.property.count({
        where: { agentId, submissionStatus: 'PENDING_REVIEW', isArchived: false },
      }),
      db.property.count({
        where: { agentId, submissionStatus: 'CHANGES_REQUESTED', isArchived: false },
      }),
      db.property.count({
        where: { agentId, submissionStatus: 'APPROVED', isPublished: true, isArchived: false },
      }),
      db.property.findMany({
        where: { agentId, isArchived: false },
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
          agentId,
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
    ])

    // 3. Count closed deals for this agent's properties + buyer lead metrics
    const [dealsClosed, leadMetrics] = await Promise.all([
      db.deal.count({
        where: {
          OR: [
            { property: { agentId } },
            { submittedByAgentId: agentId },
          ],
          status: 'COMPLETED',
        },
      }),
      getAgentLeadMetrics(agentId),
    ])

    // 4. Calculate estimated pipeline commission grouped by currency (active leads ₹/sqft + legacy property %)
    const activeLeadsWithComm = await db.lead.findMany({
      where: {
        assignedAgentId: agentId,
        status: { notIn: ['CONVERTED', 'LOST', 'NOT_INTERESTED'] },
        estimatedCommission: { not: null },
      },
      select: { estimatedCommission: true, commissionCurrency: true },
    })

    let estimatedCommissionPipeline = 0
    const pipelineByCurrency: Record<string, number> = {}
    for (const l of activeLeadsWithComm) {
      const est = Number(l.estimatedCommission || 0)
      if (est > 0) {
        const cur = (l.commissionCurrency || 'INR').toUpperCase()
        estimatedCommissionPipeline += est
        pipelineByCurrency[cur] = Math.round(((pipelineByCurrency[cur] || 0) + est) * 100) / 100
      }
    }
    for (const p of propertiesForCommission) {
      if (p.ownerExpectedPrice && p.agentCommissionPct) {
        const ownerVal = Number(p.ownerExpectedPrice)
        const commRate = Number(p.agentCommissionPct)
        const cut = (ownerVal * commRate) / 100
        const cur = (p.askingCurrency || 'USD').toUpperCase()
        estimatedCommissionPipeline += cut
        pipelineByCurrency[cur] = Math.round(((pipelineByCurrency[cur] || 0) + cut) * 100) / 100
      }
    }

    return NextResponse.json({
      success: true,
      agent: {
        ...agent,
        defaultCommissionPct: Number(agent.defaultCommissionPct),
      },
      metrics: {
        totalProperties,
        pendingReview,
        changesRequested,
        approvedPublished,
        dealsClosed,
        estimatedCommissionPipeline: Math.round(estimatedCommissionPipeline * 100) / 100,
        pipelineByCurrency,
      },
      leadMetrics,
      recentProperties: recentProperties.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        submissionStatus: p.submissionStatus,
        mandateType: p.mandateType,
        askingCurrency: p.askingCurrency || 'AED',
        askingPriceNumeric: p.askingPriceNumeric ? Number(p.askingPriceNumeric) : null,
        ownerExpectedPrice: p.ownerExpectedPrice ? Number(p.ownerExpectedPrice) : null,
        agentCommissionPct: p.agentCommissionPct ? Number(p.agentCommissionPct) : null,
        adminFeedbackNotes: p.adminFeedbackNotes,
        cityName: p.cityName,
        updatedAt: p.updatedAt.toISOString(),
      })),
    })
  } catch (err: any) {
    console.error('Error in GET /api/agent/dashboard:', err)
    return NextResponse.json(
      { success: false, error: 'Internal server error fetching dashboard metrics.' },
      { status: 500 }
    )
  }
}
