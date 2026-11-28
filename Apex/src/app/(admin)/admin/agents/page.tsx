import React from 'react'
import { db } from '@/lib/db'
import AgentsManagementClient from '@/components/admin/AgentsManagementClient'

export const dynamic = 'force-dynamic'

export default async function AdminAgentsPage() {
  const agents = await db.agent.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      _count: {
        select: {
          properties: true,
        },
      },
      inquiry: {
        select: {
          id: true,
          enquiryRef: true,
          source: true,
          submittedAt: true,
        },
      },
    },
  })

  const serializedAgents = agents.map((agent) => ({
    id: agent.id,
    agentCode: agent.agentCode,
    name: agent.name,
    email: agent.email,
    phone: agent.phone,
    verificationStatus: agent.verificationStatus,
    locationCity: agent.locationCity,
    agencyName: agent.agencyName,
    defaultCommissionPct: Number(agent.defaultCommissionPct),
    propertiesCount: agent._count.properties,
    inquiryRef: agent.inquiry?.enquiryRef || null,
    createdAt: agent.createdAt.toISOString(),
  }))

  return <AgentsManagementClient initialAgents={serializedAgents} />
}
