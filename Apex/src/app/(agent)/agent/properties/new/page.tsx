import React from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentPropertySubmissionWizard from '@/components/agent/AgentPropertySubmissionWizard'

export const dynamic = 'force-dynamic'

export default async function AgentNewPropertyPage() {
  const headersList = await headers()
  const dummyReq = new Request('http://localhost:3000/agent/properties/new', {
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
      verificationStatus: true,
      defaultCommissionPct: true,
    },
  })

  if (!agent) {
    redirect('/agent/login')
  }

  // Strict verification gate: only VERIFIED agents can submit listings
  if (agent.verificationStatus !== 'VERIFIED') {
    redirect('/agent/verify-profile')
  }

  return (
    <AgentPropertySubmissionWizard
      agent={{
        id: agent.id,
        agentCode: agent.agentCode,
        name: agent.name,
        verificationStatus: agent.verificationStatus,
        defaultCommissionPct: Number(agent.defaultCommissionPct),
      }}
    />
  )
}
