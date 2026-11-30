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
