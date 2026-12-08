import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/rbac'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/live-check
 * Polling endpoint for real-time admin audio/visual alerts.
 * Returns current counts for pending agent submissions and unread client enquiries.
 */
export async function GET(request: NextRequest) {
  const adminOrRes = await requireAdmin(request)
  if (adminOrRes instanceof Response) return adminOrRes

  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const lastCleared = await db.adminActivityLog.findFirst({
      where: { action: 'ADMIN_ALERTS_CLEARED' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    })
    const alertsCutoff =
      lastCleared && lastCleared.createdAt > sevenDaysAgo ? lastCleared.createdAt : sevenDaysAgo

    const [
      pendingSubmissions,
      newEnquiries,
      newLeadMessages,
      pendingAgentVerifications,
      submittedDealsCount,
      recentEnquiries,
      recentSubmissions,
      recentAgentVerifications,
      recentSubmittedDeals,
      recentQualifiedLeads,
      recentPropertySwitches,
    ] = await Promise.all([
      db.property.count({
        where: {
          submissionStatus: 'PENDING_REVIEW',
          isArchived: false,
        },
      }),
      db.enquiry.count({
        where: {
          status: 'NEW',
        },
      }),
      db.enquiry.count({
        where: {
          leadId: { not: null },
          isRead: false,
        },
      }),
      db.agent.count({
        where: {
          verificationStatus: 'PENDING_REVIEW',
        },
      }),
      db.deal.count({
        where: {
          submittedByAgentId: { not: null },
          status: { notIn: ['COMPLETED', 'LOST'] },
        },
      }),
      db.enquiry.findMany({
        where: {
          status: 'NEW',
        },
        orderBy: { submittedAt: 'desc' },
        take: 6,
        select: {
          id: true,
          enquiryRef: true,
          leadId: true,
          name: true,
          email: true,
          phone: true,
          serviceInterest: true,
          submittedAt: true,
        },
      }),
      db.property.findMany({
        where: {
          submissionStatus: 'PENDING_REVIEW',
          isArchived: false,
        },
        orderBy: { updatedAt: 'desc' },
        take: 6,
        select: {
          id: true,
          name: true,
          cityName: true,
          agent: {
            select: {
              name: true,
              agentCode: true,
            },
          },
          updatedAt: true,
        },
      }),
      db.agent.findMany({
        where: {
          verificationStatus: 'PENDING_REVIEW',
        },
        orderBy: { updatedAt: 'desc' },
        take: 6,
        select: {
          id: true,
          agentCode: true,
          name: true,
          email: true,
          locationCity: true,
          updatedAt: true,
        },
      }),
      db.deal.findMany({
        where: {
          submittedByAgentId: { not: null },
          status: { notIn: ['COMPLETED', 'LOST'] },
        },
        orderBy: { submittedAt: 'desc' },
        take: 6,
        select: {
          id: true,
          dealRef: true,
          actualSalePrice: true,
          saleCurrency: true,
          submittedAt: true,
          property: { select: { id: true, name: true } },
          lead: { select: { id: true, leadRef: true, name: true } },
          submittedByAgent: { select: { id: true, name: true, agentCode: true } },
        },
      }),
      db.adminActivityLog.findMany({
        where: {
          action: 'AGENT_QUALIFIED_LEAD',
          createdAt: { gt: alertsCutoff },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          entityId: true,
          summary: true,
          metadata: true,
          createdAt: true,
        },
      }),
      db.adminActivityLog.findMany({
        where: {
          action: 'AGENT_SWITCHED_PROPERTY_INTEREST',
          createdAt: { gt: alertsCutoff },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          entityId: true,
          summary: true,
          metadata: true,
          createdAt: true,
        },
      }),
    ])

    const qualifiedLeadsCount = recentQualifiedLeads.length
    const propertySwitchesCount = recentPropertySwitches.length

    return NextResponse.json({
      success: true,
      pendingSubmissions,
      newEnquiries,
      newLeadMessages,
      pendingAgentVerifications,
      submittedDealsCount,
      qualifiedLeadsCount,
      propertySwitchesCount,
      totalAlerts:
        pendingSubmissions +
        newEnquiries +
        pendingAgentVerifications +
        submittedDealsCount +
        qualifiedLeadsCount +
        propertySwitchesCount,
      recentEnquiries,
      recentSubmissions,
      recentAgentVerifications,
      recentSubmittedDeals: recentSubmittedDeals.map((d) => ({
        ...d,
        actualSalePrice: d.actualSalePrice ? Number(d.actualSalePrice) : null,
      })),
      recentQualifiedLeads,
      recentPropertySwitches,
    })
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Live check failed' }, { status: 500 })
  }
}

/**
 * PATCH /api/admin/live-check
 * Quickly marks an enquiry as READ or all as READ from the notification bell
 */
export async function PATCH(request: NextRequest) {
  const adminOrRes = await requireAdmin(request)
  if (adminOrRes instanceof Response) return adminOrRes

  try {
    const body = await request.json().catch(() => ({}))
    const { enquiryId, markAllEnquiriesRead, markAllRead } = body

    if (markAllEnquiriesRead || markAllRead) {
      await db.enquiry.updateMany({
        where: { status: 'NEW' },
        data: { status: 'READ' },
      })
      if (markAllRead) {
        await db.adminActivityLog.create({
          data: {
            adminEmail: adminOrRes.email || 'admin',
            action: 'ADMIN_ALERTS_CLEARED',
            entityType: 'System',
            entityId: 'ALL',
            summary: 'Admin marked all notifications as read',
          },
        })
      }
      return NextResponse.json({ success: true, message: 'All alerts marked as read' })
    }

    if (enquiryId) {
      await db.enquiry.update({
        where: { id: enquiryId },
        data: { status: 'READ' },
      })
      return NextResponse.json({ success: true, message: 'Enquiry marked as read' })
    }

    return NextResponse.json({ success: false, error: 'Missing parameters' }, { status: 400 })
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Failed to update enquiry' }, { status: 500 })
  }
}
