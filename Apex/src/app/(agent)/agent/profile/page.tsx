import React from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentProfileClient from '@/components/agent/AgentProfileClient'

export const dynamic = 'force-dynamic'

export default async function AgentProfilePage() {
  const headersList = await headers()
  const dummyReq = new Request('http://localhost:3000/agent/profile', {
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
      verificationStatus: true,
      agencyName: true,
      locationCity: true,
      photoUrl: true,
      defaultCommissionPct: true,
      createdAt: true,
      passwordUpdatedAt: true,
    },
  })

  if (!agent) {
    redirect('/agent/login')
  }

  return (
    <AgentProfileClient
      agent={{
        ...agent,
        defaultCommissionPct: Number(agent.defaultCommissionPct),
        createdAt: agent.createdAt.toISOString(),
        passwordUpdatedAt: agent.passwordUpdatedAt ? agent.passwordUpdatedAt.toISOString() : null,
      }}
    />
  )
}
