import { NextRequest, NextResponse } from 'next/server'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const session = await getAgentFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized agent session' }, { status: 401 })
    }

    // Dispatch 30-minute follow-up reminders for due follow-ups not yet reminded.
    // Check/stamp reminderSentAt via raw SQL so it also works if dev server holds a pre-migration Prisma DMMF.
    const now = new Date()
    const thirtyMinsAhead = new Date(now.getTime() + 30 * 60 * 1000)
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000)
    const candidateReminders = await db.leadFollowUp.findMany({
      where: {
        lead: { assignedAgentId: session.id },
        status: 'PENDING',
        reminderEnabled: true,
        dueAt: { lte: thirtyMinsAhead, gte: twoHoursAgo },
      },
      include: {
        lead: { select: { id: true, name: true, leadRef: true } },
      },
    })

    if (candidateReminders.length > 0) {
      const candidateIds = candidateReminders.map((c) => c.id)
      const unremindedRows = await db.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "LeadFollowUp"
        WHERE "id" = ANY(${candidateIds}) AND "reminderSentAt" IS NULL
      `
      const unremindedSet = new Set(unremindedRows.map((r) => r.id))
      const dueReminders = candidateReminders.filter((c) => unremindedSet.has(c.id))

      if (dueReminders.length > 0) {
        await db.$transaction(async (tx) => {
          for (const fu of dueReminders) {
            const claimed = await tx.$queryRaw<Array<{ id: string }>>`
              UPDATE "LeadFollowUp"
              SET "reminderSentAt" = ${now}, "updatedAt" = ${now}
              WHERE "id" = ${fu.id} AND "reminderSentAt" IS NULL
              RETURNING "id"
            `
            if (claimed.length === 0) continue

            const formattedTime = fu.dueAt.toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'Asia/Kolkata',
            })

            await tx.agentNotification.create({
              data: {
                agentId: session.id,
                title: 'Follow-up Reminder (Due Soon)',
                message: `Follow-up "${fu.title}" (${fu.channel}) for ${fu.lead.name} (${fu.lead.leadRef}) is due at ${formattedTime} IST.`,
                type: 'FOLLOW_UP_REMINDER',
                linkUrl: `/agent/leads/${fu.leadId}`,
              },
            })
          }
        })
      }
    }

    const notifications = await db.agentNotification.findMany({
      where: { agentId: session.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })

    const unreadCount = await db.agentNotification.count({
      where: { agentId: session.id, isRead: false },
    })

    return NextResponse.json({
      success: true,
      notifications,
      unreadCount,
    })
  } catch (error) {
    console.error('Error fetching notifications:', error)
    return NextResponse.json(
      { error: 'Internal server error fetching notifications' },
      { status: 500 }
    )
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getAgentFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized agent session' }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const { id, markAllRead } = body

    if (markAllRead) {
      await db.agentNotification.updateMany({
        where: { agentId: session.id, isRead: false },
        data: { isRead: true },
      })
      return NextResponse.json({ success: true, message: 'All notifications marked as read' })
    }

    if (id) {
      await db.agentNotification.updateMany({
        where: { id, agentId: session.id },
        data: { isRead: true },
      })
      return NextResponse.json({ success: true, message: 'Notification marked as read' })
    }

    return NextResponse.json({ error: 'Missing notification id or markAllRead flag' }, { status: 400 })
  } catch (error) {
    console.error('Error updating notification:', error)
    return NextResponse.json(
      { error: 'Internal server error updating notification' },
      { status: 500 }
    )
  }
}

export async function POST(req: NextRequest) {
  return PATCH(req)
}
