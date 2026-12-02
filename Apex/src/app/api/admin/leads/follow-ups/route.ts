import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { FollowUpChannel, FollowUpStatus, Prisma } from '@prisma/client'

const createFollowUpSchema = z.object({
  leadId: z.string().trim().min(1, 'leadId is required.'),
  enquiryId: z.string().trim().optional().nullable(),
  propertyId: z.string().trim().optional().nullable(),
  assignedAdminId: z.string().trim().optional().nullable(),
  channel: z.nativeEnum(FollowUpChannel).optional(),
  title: z.string().trim().min(2, 'Follow-up title is required.'),
  notes: z.string().trim().optional().nullable(),
  dueAt: z.string().datetime({ message: 'Valid ISO dueAt timestamp is required.' }),
})

const updateFollowUpSchema = z.object({
  id: z.string().trim().min(1, 'Follow-up id is required.'),
  status: z.nativeEnum(FollowUpStatus).optional(),
  channel: z.nativeEnum(FollowUpChannel).optional(),
  title: z.string().trim().min(2).optional(),
  notes: z.string().trim().optional().nullable(),
  dueAt: z.string().datetime().optional(),
  outcome: z.string().trim().optional().nullable(),
  assignedAdminId: z.string().trim().optional().nullable(),
})

/**
 * GET /api/admin/leads/follow-ups
 * Lists follow-ups with bucket counts (overdue, dueToday, upcoming, completed).
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_READ)
  if (auth instanceof Response) return auth

  try {
    const sp = request.nextUrl.searchParams
    const bucket = (sp.get('bucket') || 'all').toLowerCase()
    const leadId = sp.get('leadId')?.trim()
    const assignedAdminId = sp.get('assignedAdminId')?.trim()
    const channelParam = sp.get('channel')?.trim().toUpperCase()

    const now = new Date()
    const startOfToday = new Date(now)
    startOfToday.setHours(0, 0, 0, 0)
    const endOfToday = new Date(startOfToday)
    endOfToday.setDate(endOfToday.getDate() + 1)

    const baseWhere: Prisma.LeadFollowUpWhereInput = {}
    if (leadId) baseWhere.leadId = leadId
    if (assignedAdminId && assignedAdminId !== 'ALL') baseWhere.assignedAdminId = assignedAdminId
    if (channelParam && channelParam !== 'ALL' && Object.values(FollowUpChannel).includes(channelParam as FollowUpChannel)) {
      baseWhere.channel = channelParam as FollowUpChannel
    }

    const where: Prisma.LeadFollowUpWhereInput = { ...baseWhere }
    if (bucket === 'overdue') {
      where.status = FollowUpStatus.PENDING
      where.dueAt = { lt: startOfToday }
    } else if (bucket === 'due_today') {
      where.status = FollowUpStatus.PENDING
      where.dueAt = { gte: startOfToday, lt: endOfToday }
    } else if (bucket === 'upcoming') {
      where.status = FollowUpStatus.PENDING
      where.dueAt = { gte: endOfToday }
    } else if (bucket === 'completed') {
      where.status = FollowUpStatus.COMPLETED
    }

    const [rows, overdueCount, dueTodayCount, upcomingCount, completedCount] = await Promise.all([
      db.leadFollowUp.findMany({
        where,
        include: {
          lead: { select: { id: true, leadRef: true, name: true, email: true, phone: true, status: true } },
          property: { select: { id: true, name: true, slug: true } },
          enquiry: { select: { id: true, enquiryRef: true, subject: true } },
          assignedAdmin: { select: { id: true, name: true, email: true } },
        },
        orderBy: [{ status: 'asc' }, { dueAt: 'asc' }],
      }),
      db.leadFollowUp.count({ where: { ...baseWhere, status: FollowUpStatus.PENDING, dueAt: { lt: startOfToday } } }),
      db.leadFollowUp.count({
        where: { ...baseWhere, status: FollowUpStatus.PENDING, dueAt: { gte: startOfToday, lt: endOfToday } },
      }),
      db.leadFollowUp.count({ where: { ...baseWhere, status: FollowUpStatus.PENDING, dueAt: { gte: endOfToday } } }),
      db.leadFollowUp.count({ where: { ...baseWhere, status: FollowUpStatus.COMPLETED } }),
    ])

    const followUps = rows.map((item) => ({
      ...item,
      isOverdue: item.status === FollowUpStatus.PENDING && item.dueAt < startOfToday,
    }))

    return NextResponse.json({
      followUps,
      counts: {
        overdue: overdueCount,
        dueToday: dueTodayCount,
        upcoming: upcomingCount,
        completed: completedCount,
      },
    })
  } catch (error) {
    console.error('Error listing lead follow-ups:', error)
    return NextResponse.json({ error: 'Failed to load follow-ups.' }, { status: 500 })
  }
}

/**
 * POST /api/admin/leads/follow-ups
 * Schedules a new follow-up for a Lead.
 */
export async function POST(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_UPDATE)
  if (auth instanceof Response) return auth

  try {
    const rawBody = await request.json()
    const parsed = createFollowUpSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid follow-up payload.' },
        { status: 400 }
      )
    }

    const data = parsed.data
    const lead = await db.lead.findUnique({
      where: { id: data.leadId },
      select: { id: true, leadRef: true, name: true },
    })
    if (!lead) {
      return NextResponse.json({ error: 'Lead not found.' }, { status: 404 })
    }

    const followUp = await db.leadFollowUp.create({
      data: {
        leadId: data.leadId,
        enquiryId: data.enquiryId || null,
        propertyId: data.propertyId || null,
        assignedAdminId: data.assignedAdminId || auth.id,
        channel: data.channel ?? FollowUpChannel.CALL,
        title: data.title,
        notes: data.notes?.trim() || null,
        dueAt: new Date(data.dueAt),
        status: FollowUpStatus.PENDING,
      },
      include: {
        lead: { select: { id: true, leadRef: true, name: true } },
        property: { select: { id: true, name: true, slug: true } },
        assignedAdmin: { select: { id: true, name: true, email: true } },
      },
    })

    await logAdminActivity({
      adminId: auth.id,
      adminEmail: auth.email,
      action: 'SCHEDULE_FOLLOW_UP',
      entityType: 'LEAD',
      entityId: lead.id,
      summary: `Scheduled ${followUp.channel} follow-up "${followUp.title}" for ${lead.leadRef}`,
      metadata: { followUpId: followUp.id, dueAt: followUp.dueAt.toISOString() },
    })

    return NextResponse.json({ followUp }, { status: 201 })
  } catch (error) {
    console.error('Error creating follow-up:', error)
    return NextResponse.json({ error: 'Failed to schedule follow-up.' }, { status: 500 })
  }
}

/**
 * PATCH /api/admin/leads/follow-ups
 * Updates follow-up status (PENDING / COMPLETED / CANCELLED), outcome, or details.
 */
export async function PATCH(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_UPDATE)
  if (auth instanceof Response) return auth

  try {
    const rawBody = await request.json()
    const parsed = updateFollowUpSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid follow-up update payload.' },
        { status: 400 }
      )
    }

    const data = parsed.data
    const existing = await db.leadFollowUp.findUnique({ where: { id: data.id } })
    if (!existing) {
      return NextResponse.json({ error: 'Follow-up not found.' }, { status: 404 })
    }

    const updateData: Record<string, any> = {}
    if (data.channel !== undefined) updateData.channel = data.channel
    if (data.title !== undefined) updateData.title = data.title
    if (data.notes !== undefined) updateData.notes = data.notes?.trim() || null
    if (data.dueAt !== undefined) updateData.dueAt = new Date(data.dueAt)
    if (data.outcome !== undefined) updateData.outcome = data.outcome?.trim() || null
    if (data.assignedAdminId !== undefined) updateData.assignedAdminId = data.assignedAdminId || null

    if (data.status !== undefined) {
      updateData.status = data.status
      if (data.status === FollowUpStatus.COMPLETED) {
        updateData.completedAt = new Date()
      } else if (data.status === FollowUpStatus.PENDING) {
        updateData.completedAt = null
      }
    }

    const followUp = await db.leadFollowUp.update({
      where: { id: data.id },
      data: updateData,
      include: {
        lead: { select: { id: true, leadRef: true, name: true } },
        property: { select: { id: true, name: true, slug: true } },
        assignedAdmin: { select: { id: true, name: true, email: true } },
      },
    })

    await logAdminActivity({
      adminId: auth.id,
      adminEmail: auth.email,
      action: 'UPDATE_FOLLOW_UP',
      entityType: 'LEAD',
      entityId: followUp.leadId,
      summary: `Updated follow-up "${followUp.title}" (status: ${followUp.status})`,
      metadata: { followUpId: followUp.id, status: followUp.status },
    })

    return NextResponse.json({ followUp })
  } catch (error) {
    console.error('Error updating follow-up:', error)
    return NextResponse.json({ error: 'Failed to update follow-up.' }, { status: 500 })
  }
}

/**
 * DELETE /api/admin/leads/follow-ups
 * Removes a follow-up by ?id=... or JSON { id }.
 */
export async function DELETE(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_UPDATE)
  if (auth instanceof Response) return auth

  try {
    let id = request.nextUrl.searchParams.get('id')?.trim()
    if (!id) {
      const body = await request.json().catch(() => ({}))
      id = typeof body?.id === 'string' ? body.id.trim() : undefined
    }

    if (!id) {
      return NextResponse.json({ error: 'Follow-up id is required.' }, { status: 400 })
    }

    const existing = await db.leadFollowUp.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Follow-up not found.' }, { status: 404 })
    }

    await db.leadFollowUp.delete({ where: { id } })
    return NextResponse.json({ ok: true, deletedId: id })
  } catch (error) {
    console.error('Error deleting follow-up:', error)
    return NextResponse.json({ error: 'Failed to delete follow-up.' }, { status: 500 })
  }
}
