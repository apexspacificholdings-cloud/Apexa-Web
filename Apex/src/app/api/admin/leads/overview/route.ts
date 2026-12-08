import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { autoMarkStaleUnassignedLeads, createEmptyLeadStatusCounts } from '@/lib/leads'
import { LeadStatus, MessageWorkflowStatus } from '@prisma/client'

/**
 * GET /api/admin/leads/overview
 * Centralized KPI snapshot for Lead Management Overview:
 * - Pipeline stage counts & conversion rate
 * - New & active buyer enquiries
 * - Overdue, due-today, and upcoming follow-ups
 * - Revenue from lead-linked completed deals
 * - Recent leads & recent messages
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_READ)
  if (auth instanceof Response) return auth

  try {
    await autoMarkStaleUnassignedLeads(db)
    const now = new Date()
    const startOfToday = new Date(now)
    startOfToday.setHours(0, 0, 0, 0)
    const endOfToday = new Date(startOfToday)
    endOfToday.setDate(endOfToday.getDate() + 1)

    const [
      statusGroups,
      newInterestCount,
      activeEnquiryCount,
      totalBuyerEnquiries,
      overdueFollowUpsCount,
      dueTodayFollowUpsCount,
      upcomingFollowUpsCount,
      urgentFollowUps,
      completedLeadDeals,
      recentLeads,
      recentMessages,
    ] = await Promise.all([
      db.lead.groupBy({
        by: ['status'],
        where: { isDeleted: false },
        _count: { _all: true },
      }),
      db.enquiry.count({
        where: {
          leadId: { not: null },
          messageStatus: MessageWorkflowStatus.NEW_INTEREST,
        },
      }),
      db.enquiry.count({
        where: {
          leadId: { not: null },
          messageStatus: {
            in: [
              MessageWorkflowStatus.NEW_INTEREST,
              MessageWorkflowStatus.IN_PROGRESS,
              MessageWorkflowStatus.ALREADY_CONTACTED,
              MessageWorkflowStatus.AWAITING_RESPONSE,
            ],
          },
        },
      }),
      db.enquiry.count({
        where: { leadId: { not: null } },
      }),
      db.leadFollowUp.count({
        where: { status: 'PENDING', dueAt: { lt: startOfToday } },
      }),
      db.leadFollowUp.count({
        where: { status: 'PENDING', dueAt: { gte: startOfToday, lt: endOfToday } },
      }),
      db.leadFollowUp.count({
        where: { status: 'PENDING', dueAt: { gte: endOfToday } },
      }),
      db.leadFollowUp.findMany({
        where: { status: 'PENDING', dueAt: { lt: endOfToday } },
        include: {
          lead: { select: { id: true, leadRef: true, name: true, email: true, phone: true, status: true } },
          property: { select: { id: true, name: true, slug: true } },
          assignedAdmin: { select: { id: true, name: true, email: true } },
        },
        orderBy: { dueAt: 'asc' },
        take: 5,
      }),
      db.deal.findMany({
        where: {
          leadId: { not: null },
          status: 'COMPLETED',
        },
        select: {
          id: true,
          actualSalePrice: true,
          saleCurrency: true,
          actualSalePriceBase: true,
        },
      }),
      db.lead.findMany({
        where: { isDeleted: false },
        include: {
          assignedAdmin: { select: { id: true, name: true, email: true } },
          _count: { select: { propertyInterests: true, enquiries: true, followUps: true, deals: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      db.enquiry.findMany({
        where: { leadId: { not: null } },
        include: {
          lead: { select: { id: true, leadRef: true, name: true, status: true } },
          property: { select: { id: true, name: true, slug: true } },
        },
        orderBy: { submittedAt: 'desc' },
        take: 5,
      }),
    ])

    const pipelineCounts: Record<LeadStatus, number> = createEmptyLeadStatusCounts()
    let totalLeads = 0
    for (const row of statusGroups) {
      pipelineCounts[row.status] = row._count._all
      totalLeads += row._count._all
    }

    const activeLeads =
      totalLeads -
      pipelineCounts.CONVERTED -
      pipelineCounts.LOST -
      pipelineCounts.NOT_INTERESTED -
      pipelineCounts.UNREACHABLE

    const conversionRate =
      totalLeads > 0 ? Number(((pipelineCounts.CONVERTED / totalLeads) * 100).toFixed(2)) : 0

    let totalRevenueBase = 0
    const revenueByCurrency: Record<string, { amount: number; count: number }> = {}
    for (const deal of completedLeadDeals) {
      if (deal.actualSalePriceBase !== null) {
        totalRevenueBase += Number(deal.actualSalePriceBase)
      }
      if (deal.saleCurrency && deal.actualSalePrice !== null) {
        const cur = deal.saleCurrency.toUpperCase()
        if (!revenueByCurrency[cur]) {
          revenueByCurrency[cur] = { amount: 0, count: 0 }
        }
        revenueByCurrency[cur].amount += Number(deal.actualSalePrice)
        revenueByCurrency[cur].count += 1
      }
    }

    return NextResponse.json({
      pipeline: {
        ...pipelineCounts,
        totalLeads,
        activeLeads,
        conversionRate,
      },
      enquiries: {
        newInterests: newInterestCount,
        activeEnquiries: activeEnquiryCount,
        totalBuyerEnquiries,
      },
      followUps: {
        overdue: overdueFollowUpsCount,
        dueToday: dueTodayFollowUpsCount,
        upcoming: upcomingFollowUpsCount,
        urgent: urgentFollowUps,
      },
      revenue: {
        completedDealsCount: completedLeadDeals.length,
        totalRevenueBase: Number(totalRevenueBase.toFixed(2)),
        byCurrency: Object.entries(revenueByCurrency).map(([currency, stats]) => ({
          currency,
          amount: Number(stats.amount.toFixed(2)),
          count: stats.count,
        })),
      },
      recentLeads,
      recentMessages,
    })
  } catch (error) {
    console.error('Error fetching leads overview:', error)
    return NextResponse.json({ error: 'Failed to load leads overview.' }, { status: 500 })
  }
}
