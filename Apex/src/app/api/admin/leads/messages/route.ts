import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { MessageWorkflowStatus, Prisma } from '@prisma/client'

const NON_MANDATE_WHERE: Prisma.EnquiryWhereInput = {
  AND: [
    {
      OR: [
        { source: null },
        {
          source: {
            notIn: [
              'AGENT_MANDATE',
              'AGENT_SUBMISSION',
              'PROPERTY_LISTING_MANDATE',
              'LISTING_MANDATE',
            ],
          },
        },
      ],
    },
    {
      OR: [
        { subject: null },
        { NOT: { subject: { contains: 'List Property with Apex', mode: 'insensitive' } } },
      ],
    },
    {
      OR: [
        { message: null },
        { NOT: { message: { contains: 'Private Property Listing Mandate', mode: 'insensitive' } } },
      ],
    },
  ],
}

/**
 * GET /api/admin/leads/messages
 * Centralized Lead Messages inbox excluding agent property-listing mandates.
 * Supports filter: ALL | NEW_INTEREST | IN_PROGRESS | ALREADY_CONTACTED | AWAITING_RESPONSE | RESOLVED
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_READ)
  if (auth instanceof Response) return auth

  try {
    const sp = request.nextUrl.searchParams
    const filter = (sp.get('filter') || 'ALL').trim().toUpperCase()
    const dateRange = (sp.get('dateRange') || 'ALL').trim().toUpperCase()
    const sortOrder = (sp.get('sort') || 'desc').trim().toLowerCase() === 'asc' ? 'asc' : 'desc'
    const search = sp.get('search')?.trim()
    const page = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1)
    const limit = Math.min(100, Math.max(1, parseInt(sp.get('limit') || '25', 10) || 25))
    const skip = (page - 1) * limit

    const baseWhere: Prisma.EnquiryWhereInput = { ...NON_MANDATE_WHERE }

    if (dateRange === 'TODAY') {
      const startOfToday = new Date()
      startOfToday.setHours(0, 0, 0, 0)
      baseWhere.submittedAt = { gte: startOfToday }
    } else if (dateRange === '7D') {
      baseWhere.submittedAt = { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
    } else if (dateRange === '30D') {
      baseWhere.submittedAt = { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    }

    const where: Prisma.EnquiryWhereInput = { ...baseWhere }

    if (
      filter !== 'ALL' &&
      Object.values(MessageWorkflowStatus).includes(filter as MessageWorkflowStatus)
    ) {
      where.messageStatus = filter as MessageWorkflowStatus
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { enquiryRef: { contains: search, mode: 'insensitive' } },
        { subject: { contains: search, mode: 'insensitive' } },
        { message: { contains: search, mode: 'insensitive' } },
        { property: { name: { contains: search, mode: 'insensitive' } } },
      ]
    }

    const [messages, total, statusCountsRaw, unreadCount] = await Promise.all([
      db.enquiry.findMany({
        where,
        include: {
          lead: {
            select: { id: true, leadRef: true, name: true, email: true, phone: true, status: true },
          },
          property: {
            select: { id: true, name: true, slug: true, cityName: true },
          },
          assignedAdmin: {
            select: { id: true, name: true, email: true },
          },
          _count: {
            select: { notes: true, replies: true, followUps: true },
          },
        },
        orderBy: [{ submittedAt: sortOrder }],
        skip,
        take: limit,
      }),
      db.enquiry.count({ where }),
      db.enquiry.groupBy({
        by: ['messageStatus'],
        where: baseWhere,
        _count: { _all: true },
      }),
      db.enquiry.count({
        where: { ...baseWhere, isRead: false },
      }),
    ])

    const counts: Record<string, number> = {
      ALL: 0,
      NEW_INTEREST: 0,
      IN_PROGRESS: 0,
      ALREADY_CONTACTED: 0,
      AWAITING_RESPONSE: 0,
      RESOLVED: 0,
      unread: unreadCount,
    }

    for (const row of statusCountsRaw) {
      counts[row.messageStatus] = row._count._all
      counts.ALL += row._count._all
    }

    return NextResponse.json({
      messages,
      counts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    })
  } catch (error) {
    console.error('Error loading lead messages:', error)
    return NextResponse.json({ error: 'Failed to load lead messages.' }, { status: 500 })
  }
}
