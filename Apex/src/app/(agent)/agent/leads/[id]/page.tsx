import React from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentLayoutShell from '@/components/agent/AgentLayoutShell'
import AgentLeadDetailClient from '@/components/agent/AgentLeadDetailClient'

export const dynamic = 'force-dynamic'

export default async function AgentLeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const headersList = await headers()
  const dummyReq = new Request(`http://localhost:3000/agent/leads/${id}`, {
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
      verificationStatus: true,
      photoUrl: true,
      agencyName: true,
      locationCity: true,
    },
  })

  if (!agent) {
    redirect('/agent/login')
  }

  if (agent.verificationStatus !== 'VERIFIED') {
    redirect('/agent/verify-profile')
  }

  const [unreadNotificationsCount, leadAccess] = await Promise.all([
    db.agentNotification.count({
      where: { agentId: agent.id, isRead: false },
    }),
    db.lead.findUnique({
      where: { id },
      select: { id: true, assignedAgentId: true },
    }),
  ])

  if (!leadAccess || leadAccess.assignedAgentId !== agent.id) {
    redirect('/agent/leads')
  }

  return (
    <AgentLayoutShell agent={agent} unreadNotificationsCount={unreadNotificationsCount}>
      <AgentLeadDetailClient
        leadId={id}
        agentName={agent.name}
        agentEmail={agent.email}
      />
    </AgentLayoutShell>
  )
}
