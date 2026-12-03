import { NextRequest, NextResponse } from 'next/server'
import { requireVerifiedAgent } from '@/lib/agent/agentLeadAuth'
import { db } from '@/lib/db'
import { LEAD_IN_PROGRESS_STATUSES } from '@/lib/leads'
import { FollowUpStatus, LeadStatus, Prisma } from '@prisma/client'

export const dynamic = 'force-dynamic'

/**
 * GET /api/agent/leads
 * Strictly isolated endpoint returning buyer leads assigned to the authenticated VERIFIED agent,
 * enriched with last communication, next scheduled follow-up, and dashboard bucket counts.
 */
export async function GET(request: NextRequest) {
  const agentOrRes = await requireVerifiedAgent(request)
  if (agentOrRes instanceof NextResponse) return agentOrRes

  const agentId = agentOrRes.id

  try {
    const sp = request.nextUrl.searchParams
    const search = sp.get('search')?.trim()
    const statusParam = sp.get('status')?.trim().toUpperCase()
    const countryParam = sp.get('country')?.trim()
    const followUpsFilter = sp.get('followUps')?.trim().toLowerCase()

    const where: Prisma.LeadWhereInput = {
      assignedAgentId: agentId,
    }

    if (statusParam && statusParam !== 'ALL') {
      if (statusParam === 'IN_PROGRESS_BUCKET') {
        where.status = { in: LEAD_IN_PROGRESS_STATUSES }
      } else if (Object.values(LeadStatus).includes(statusParam as LeadStatus)) {
        where.status = statusParam as LeadStatus
      }
    }

    if (countryParam && countryParam !== 'ALL') {
      where.OR = [
        { country: { equals: countryParam, mode: 'insensitive' } },
        { preferredCountry: { equals: countryParam, mode: 'insensitive' } },
      ]
    }

    if (followUpsFilter === 'pending') {
      where.followUps = {
        some: { status: FollowUpStatus.PENDING },
      }
    }

    if (search) {
      where.AND = [
        {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search, mode: 'insensitive' } },
            { leadRef: { contains: search, mode: 'insensitive' } },
            { country: { contains: search, mode: 'insensitive' } },
            { preferredCountry: { contains: search, mode: 'insensitive' } },
            {
              propertyInterests: {
                some: { property: { name: { contains: search, mode: 'insensitive' } } },
              },
            },
          ],
        },
      ]
    }

    const now = new Date()

    const [leadsRaw, allStatusGroups, pendingFollowUpsCount, overdueFollowUpsCount] =
      await Promise.all([
        db.lead.findMany({
          where,
          include: {
            propertyInterests: {
              include: {
                property: {
                  select: {
                    id: true,
                    name: true,
                    slug: true,
                    cityName: true,
                    price: true,
                    askingCurrency: true,
                    country: { select: { name: true, slug: true } },
                  },
                },
              },
              orderBy: { createdAt: 'desc' },
            },
            communications: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
            followUps: {
              where: { status: FollowUpStatus.PENDING },
              orderBy: { dueAt: 'asc' },
              take: 1,
            },
            enquiries: {
              select: {
                id: true,
                enquiryRef: true,
                subject: true,
                message: true,
                submittedAt: true,
              },
              orderBy: { submittedAt: 'desc' },
              take: 3,
            },
          },
          orderBy: [{ assignedAgentAt: 'desc' }, { createdAt: 'desc' }],
        }),
        db.lead.groupBy({
          by: ['status'],
          where: { assignedAgentId: agentId },
          _count: { _all: true },
        }),
        db.leadFollowUp.count({
          where: {
            lead: { assignedAgentId: agentId },
            status: FollowUpStatus.PENDING,
          },
        }),
        db.leadFollowUp.count({
          where: {
            lead: { assignedAgentId: agentId },
            status: FollowUpStatus.PENDING,
            dueAt: { lt: now },
          },
        }),
      ])

    const statusCounts: Record<string, number> = {}
    let total = 0
    for (const row of allStatusGroups) {
      statusCounts[row.status] = row._count._all
      total += row._count._all
    }

    const inProgressCount = LEAD_IN_PROGRESS_STATUSES.reduce(
      (acc, st) => acc + (statusCounts[st] || 0),
      0
    )

    const leads = leadsRaw.map((l) => ({
      ...l,
      budgetMin: l.budgetMin !== null ? Number(l.budgetMin) : null,
      budgetMax: l.budgetMax !== null ? Number(l.budgetMax) : null,
      lastCommunication: l.communications[0] || null,
      nextFollowUp: l.followUps[0] || null,
    }))

    return NextResponse.json({
      success: true,
      leads,
      counts: {
        total,
        newCount: statusCounts.NEW || 0,
        inProgressCount,
        qualifiedCount: statusCounts.QUALIFIED || 0,
        negotiationCount: statusCounts.NEGOTIATION || 0,
        dealSubmittedCount: statusCounts.DEAL_SUBMITTED || 0,
        convertedCount: statusCounts.CONVERTED || 0,
        pendingFollowUpsCount,
        overdueFollowUpsCount,
      },
    })
  } catch (error) {
    console.error('Error fetching agent assigned leads:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to load assigned leads.' },
      { status: 500 }
    )
  }
}
