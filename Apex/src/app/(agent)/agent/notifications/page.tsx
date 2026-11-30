import React from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentNotificationsClient from '@/components/agent/AgentNotificationsClient'

export const dynamic = 'force-dynamic'

export default async function AgentNotificationsPage() {
  const headersList = await headers()
  const dummyReq = new Request('http://localhost:3000/agent/notifications', {
    headers: headersList,
  })

  const session = await getAgentFromRequest(dummyReq)
  if (!session) {
    redirect('/agent/login')
  }

  const agent = await db.agent.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      agentCode: true,
      name: true,
      email: true,
      phone: true,
      photoUrl: true,
      agencyName: true,
      verificationStatus: true,
    },
  })

  if (!agent) {
    redirect('/agent/login')
  }

  const notifications = await db.agentNotification.findMany({
    where: { agentId: agent.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  const unreadCount = await db.agentNotification.count({
    where: { agentId: agent.id, isRead: false },
  })

  const serializedNotifications = notifications.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type,
    linkUrl: n.linkUrl,
    isRead: n.isRead,
    createdAt: n.createdAt.toISOString(),
  }))

  return (
    <AgentNotificationsClient
      agent={agent}
      initialNotifications={serializedNotifications}
      initialUnreadCount={unreadCount}
    />
  )
}
