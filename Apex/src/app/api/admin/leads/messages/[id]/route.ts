import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { upsertLeadFromEnquiry } from '@/lib/leads'
import { FollowUpChannel, FollowUpStatus, MessageWorkflowStatus } from '@prisma/client'

const patchMessageSchema = z.object({
  markRead: z.boolean().optional(),
  openConversation: z.boolean().optional(),
  messageStatus: z.nativeEnum(MessageWorkflowStatus).optional(),
  assignedAdminId: z.string().trim().optional().nullable(),
  linkLeadId: z.string().trim().min(1).optional(),
  createLead: z.boolean().optional(),
  scheduleFollowUp: z
    .object({
      title: z.string().trim().min(2),
      dueAt: z.string().datetime(),
      channel: z.nativeEnum(FollowUpChannel).optional(),
      notes: z.string().trim().optional().nullable(),
    })
    .optional(),
})

/**
 * GET /api/admin/leads/messages/[id]
 * Fetches a single buyer enquiry/message with full conversation history, notes,
 * linked Lead profile, interested property, and follow-ups.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_READ)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const message = await db.enquiry.findUnique({
      where: { id },
      include: {
        lead: {
          select: {
            id: true,
            leadRef: true,
            name: true,
            email: true,
            phone: true,
            country: true,
            status: true,
            source: true,
            followUps: {
              include: {
                assignedAdmin: { select: { id: true, name: true, email: true } },
                assignedAgent: { select: { id: true, name: true, agentCode: true } },
              },
              orderBy: { dueAt: 'asc' },
            },
            communications: {
              include: {
                agent: { select: { id: true, name: true, agentCode: true } },
                admin: { select: { id: true, name: true, email: true } },
              },
              orderBy: { createdAt: 'asc' },
            },
          },
        },
        property: {
          select: { id: true, name: true, slug: true, cityName: true, price: true },
        },
        assignedAdmin: {
          select: { id: true, name: true, email: true },
        },
        notes: {
          include: { author: { select: { id: true, name: true, email: true } } },
          orderBy: { createdAt: 'desc' },
        },
        replies: {
          include: { sender: { select: { id: true, name: true, email: true } } },
          orderBy: { sentAt: 'asc' },
        },
        followUps: {
          include: { assignedAdmin: { select: { id: true, name: true, email: true } } },
          orderBy: { dueAt: 'asc' },
        },
      },
    })

    if (!message) {
      return NextResponse.json({ error: 'Lead message not found.' }, { status: 404 })
    }

    return NextResponse.json({ message })
  } catch (error) {
    console.error('Error fetching lead message:', error)
    return NextResponse.json({ error: 'Failed to load message.' }, { status: 500 })
  }
}

/**
 * PATCH /api/admin/leads/messages/[id]
 * Updates workflow status, marks read, assigns admin, links/creates Lead (1-click dedup),
 * or schedules a follow-up directly from the message.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_UPDATE)
  if (auth instanceof Response) return auth

  try {
    const { id } = await params
    const existing = await db.enquiry.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Lead message not found.' }, { status: 404 })
    }

    const rawBody = await request.json()
    const parsed = patchMessageSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid message update payload.' },
        { status: 400 }
      )
    }

    const data = parsed.data

    const result = await db.$transaction(async (tx) => {
      let targetLeadId = existing.leadId
      let leadCreated = false

      if (data.linkLeadId) {
        const targetLead = await tx.lead.findUnique({
          where: { id: data.linkLeadId },
          select: { id: true },
        })
        if (!targetLead) {
          throw new Error('Target lead not found.')
        }
        targetLeadId = targetLead.id
      } else if (data.createLead) {
        const upserted = await upsertLeadFromEnquiry(tx, {
          name: existing.name,
          email: existing.email,
          phone: existing.phone,
          country: existing.country,
          source: existing.source,
          propertyId: existing.propertyId,
        })
        targetLeadId = upserted.lead.id
        leadCreated = upserted.created
      }

      const updateData: Record<string, any> = {}
      if (targetLeadId !== existing.leadId) {
        updateData.leadId = targetLeadId
      }

      if (data.markRead || data.openConversation) {
        updateData.isRead = true
        if (!existing.readAt) updateData.readAt = new Date()
      }

      if (data.assignedAdminId !== undefined) {
        updateData.assignedAdminId = data.assignedAdminId || null
      }

      const nextWorkflowStatus = data.messageStatus

      if (nextWorkflowStatus) {
        updateData.messageStatus = nextWorkflowStatus
        if (nextWorkflowStatus === MessageWorkflowStatus.RESOLVED) {
          updateData.status = 'CLOSED'
          updateData.isClosed = true
          updateData.closedAt = new Date()
          updateData.closedById = auth.id
        } else {
          updateData.isClosed = false
          updateData.closedAt = null
          updateData.status = nextWorkflowStatus === MessageWorkflowStatus.NEW_INTEREST ? 'NEW' : 'IN_PROGRESS'
        }
      } else if (data.markRead && existing.status === 'NEW') {
        updateData.status = 'READ'
      }

      const updatedEnquiry = await tx.enquiry.update({
        where: { id },
        data: updateData,
        include: {
          lead: {
            select: { id: true, leadRef: true, name: true, email: true, phone: true, status: true },
          },
          property: { select: { id: true, name: true, slug: true } },
          assignedAdmin: { select: { id: true, name: true, email: true } },
        },
      })

      let scheduledFollowUp = null
      if (data.scheduleFollowUp) {
        if (!targetLeadId) {
          const upserted = await upsertLeadFromEnquiry(tx, {
            name: existing.name,
            email: existing.email,
            phone: existing.phone,
            country: existing.country,
            source: existing.source,
            propertyId: existing.propertyId,
          })
          targetLeadId = upserted.lead.id
          leadCreated = upserted.created
          await tx.enquiry.update({ where: { id }, data: { leadId: targetLeadId } })
        }

        scheduledFollowUp = await tx.leadFollowUp.create({
          data: {
            leadId: targetLeadId,
            enquiryId: id,
            propertyId: existing.propertyId,
            assignedAdminId: data.assignedAdminId ?? existing.assignedAdminId ?? auth.id,
            channel: data.scheduleFollowUp.channel ?? FollowUpChannel.CALL,
            title: data.scheduleFollowUp.title,
            notes: data.scheduleFollowUp.notes?.trim() || null,
            dueAt: new Date(data.scheduleFollowUp.dueAt),
            status: FollowUpStatus.PENDING,
          },
        })
      }

      return { updatedEnquiry, leadCreated, scheduledFollowUp }
    })

    await logAdminActivity({
      adminId: auth.id,
      adminEmail: auth.email,
      action: 'UPDATE_LEAD_MESSAGE',
      entityType: 'ENQUIRY',
      entityId: id,
      summary: `Updated message ${existing.enquiryRef}${data.messageStatus ? ` -> ${data.messageStatus}` : ''}`,
      metadata: {
        messageStatus: result.updatedEnquiry.messageStatus,
        leadId: result.updatedEnquiry.leadId,
        leadCreated: result.leadCreated,
      },
    })

    return NextResponse.json({
      message: result.updatedEnquiry,
      leadCreated: result.leadCreated,
      followUp: result.scheduledFollowUp,
    })
  } catch (error: any) {
    console.error('Error updating lead message:', error)
    const status = error?.message === 'Target lead not found.' ? 404 : 500
    return NextResponse.json({ error: error?.message || 'Failed to update message.' }, { status })
  }
}
