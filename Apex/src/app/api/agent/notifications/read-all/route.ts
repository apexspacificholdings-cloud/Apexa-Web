import { NextRequest, NextResponse } from 'next/server'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const session = await getAgentFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized agent session' }, { status: 401 })
    }

    await db.agentNotification.updateMany({
      where: { agentId: session.id, isRead: false },
      data: { isRead: true },
    })

    return NextResponse.json({ success: true, message: 'All notifications marked as read' })
  } catch (error) {
    console.error('Error marking all notifications as read:', error)
    return NextResponse.json(
      { error: 'Internal server error updating notifications' },
      { status: 500 }
    )
  }
}
