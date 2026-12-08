import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requireVerifiedAgentLead } from '@/lib/agent/agentLeadAuth'
import { FollowUpChannel, FollowUpStatus } from '@prisma/client'

export const dynamic = 'force-dynamic'

const createFollowUpSchema = z.object({
  title: z.string().trim().min(2, 'Follow-up title is required.'),
  channel: z.nativeEnum(FollowUpChannel).default(FollowUpChannel.CALL),
  dueAt: z.string().datetime({ message: 'Valid ISO dueAt timestamp is required.' }),
  reminderEnabled: z.boolean().optional().default(true),
  notes: z.string().trim().optional().nullable(),
  propertyId: z.string().trim().optional().nullable(),
})

const patchFollowUpSchema = z.object({
  followUpId: z.string().trim().min(1, 'followUpId is required.'),
  status: z.nativeEnum(FollowUpStatus).optional(),
  dueAt: z.string().datetime().optional(),
  title: z.string().trim().min(2).optional(),
  channel: z.nativeEnum(FollowUpChannel).optional(),
  notes: z.string().trim().optional().nullable(),
  outcome: z.string().trim().optional().nullable(),
  reminderEnabled: z.boolean().optional(),
})

function annotateFollowUpState(item: { status: FollowUpStatus; dueAt: Date }, now: Date) {
  if (item.status === FollowUpStatus.COMPLETED) return 'COMPLETED'
  if (item.status === FollowUpStatus.CANCELLED) return 'CANCELLED'
  return item.dueAt < now ? 'OVERDUE' : 'UPCOMING'
}

/**
 * GET /api/agent/leads/[id]/follow-ups
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const ctx = await requireVerifiedAgentLead(request, id)
  if (ctx instanceof NextResponse) return ctx

  try {
    const now = new Date()
    const rows = await db.leadFollowUp.findMany({
      where: { leadId: id },
      include: {
        property: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ status: 'asc' }, { dueAt: 'asc' }],
    })

    const followUps = rows.map((r) => ({
      ...r,
      state: annotateFollowUpState(r, now),
    }))

    return NextResponse.json({ success: true, followUps })
  } catch (error) {
    console.error('Error fetching agent lead follow-ups:', error)
    return NextResponse.json({ success: false, error: 'Failed to load follow-ups.' }, { status: 500 })
  }
}

/**
 * POST /api/agent/leads/[id]/follow-ups
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const ctx = await requireVerifiedAgentLead(request, id)
  if (ctx instanceof NextResponse) return ctx

  try {
    const rawBody = await request.json()
    const parsed = createFollowUpSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid follow-up payload.' },
        { status: 400 }
      )
    }

    const data = parsed.data
    const created = await db.leadFollowUp.create({
      data: {
        leadId: id,
        assignedAgentId: ctx.agent.id,
        propertyId: data.propertyId || null,
        channel: data.channel,
        title: data.title,
        notes: data.notes?.trim() || null,
        dueAt: new Date(data.dueAt),
        reminderEnabled: data.reminderEnabled,
        status: FollowUpStatus.PENDING,
      },
      include: {
        property: { select: { id: true, name: true, slug: true } },
      },
    })

    return NextResponse.json(
      {
        success: true,
        followUp: {
          ...created,
          state: annotateFollowUpState(created, new Date()),
        },
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Error creating agent lead follow-up:', error)
    return NextResponse.json({ success: false, error: 'Failed to schedule follow-up.' }, { status: 500 })
  }
}

/**
 * PATCH /api/agent/leads/[id]/follow-ups
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const ctx = await requireVerifiedAgentLead(request, id)
  if (ctx instanceof NextResponse) return ctx

  try {
    const rawBody = await request.json()
    const parsed = patchFollowUpSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid follow-up update.' },
        { status: 400 }
      )
    }

    const data = parsed.data
    const existing = await db.leadFollowUp.findFirst({
      where: { id: data.followUpId, leadId: id },
    })
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Follow-up not found for this lead.' }, { status: 404 })
    }

    const updateData: Record<string, any> = {}
    if (data.title !== undefined) updateData.title = data.title
    if (data.channel !== undefined) updateData.channel = data.channel
    if (data.notes !== undefined) updateData.notes = data.notes?.trim() || null
    if (data.outcome !== undefined) updateData.outcome = data.outcome?.trim() || null
    if (data.dueAt !== undefined) updateData.dueAt = new Date(data.dueAt)
    if (data.reminderEnabled !== undefined) updateData.reminderEnabled = data.reminderEnabled
    if (data.status !== undefined) {
      updateData.status = data.status
      if (data.status === FollowUpStatus.COMPLETED) {
        updateData.completedAt = new Date()
      } else if (data.status === FollowUpStatus.PENDING) {
        updateData.completedAt = null
      }
    }

    const updated = await db.$transaction(async (tx) => {
      const fu = await tx.leadFollowUp.update({
        where: { id: existing.id },
        data: updateData,
        include: {
          property: { select: { id: true, name: true, slug: true } },
        },
      })

      if (data.status === FollowUpStatus.COMPLETED && data.outcome?.trim()) {
        await tx.leadCommunication.create({
          data: {
            leadId: id,
            agentId: ctx.agent.id,
            channel: existing.channel === 'WHATSAPP' ? 'WHATSAPP' : existing.channel === 'EMAIL' ? 'EMAIL' : existing.channel === 'MEETING' ? 'MEETING' : 'CALL',
            direction: 'OUTBOUND',
            summary: `Completed follow-up "${existing.title}": ${data.outcome.trim()}`,
            outcome: data.outcome.trim(),
            isInternalNote: false,
          },
        })
      }

      return fu
    })

    return NextResponse.json({
      success: true,
      followUp: {
        ...updated,
        state: annotateFollowUpState(updated, new Date()),
      },
    })
  } catch (error) {
    console.error('Error updating agent lead follow-up:', error)
    return NextResponse.json({ success: false, error: 'Failed to update follow-up.' }, { status: 500 })
  }
}

/**
 * DELETE /api/agent/leads/[id]/follow-ups
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const ctx = await requireVerifiedAgentLead(request, id)
  if (ctx instanceof NextResponse) return ctx

  try {
    let followUpId = request.nextUrl.searchParams.get('followUpId')?.trim()
    if (!followUpId) {
      const body = await request.json().catch(() => ({}))
      followUpId = typeof body?.followUpId === 'string' ? body.followUpId.trim() : undefined
    }

    if (!followUpId) {
      return NextResponse.json({ success: false, error: 'followUpId is required.' }, { status: 400 })
    }

    const deleted = await db.leadFollowUp.deleteMany({
      where: { id: followUpId, leadId: id },
    })

    if (deleted.count === 0) {
      return NextResponse.json({ success: false, error: 'Follow-up not found for this lead.' }, { status: 404 })
    }

    return NextResponse.json({ success: true, deletedId: followUpId })
  } catch (error) {
    console.error('Error deleting agent lead follow-up:', error)
    return NextResponse.json({ success: false, error: 'Failed to delete follow-up.' }, { status: 500 })
  }
}
