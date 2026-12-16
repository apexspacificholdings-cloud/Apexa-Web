import React from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import { getAgentCommissionLedger } from '@/lib/agent/commissionLedger'
import AgentCommissionsClient from '@/components/agent/AgentCommissionsClient'

export const dynamic = 'force-dynamic'

export default async function AgentCommissionsPage() {
  const headersList = await headers()
  const dummyReq = new Request('http://localhost:3000/agent/commissions', {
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
      defaultCommissionPct: true,
    },
  })

  if (!agent) {
    redirect('/agent/login')
  }

  // Strict verification gate: only VERIFIED agents can access commissions
  if (agent.verificationStatus !== 'VERIFIED') {
    redirect('/agent/verify-profile')
  }

  const ledger = await getAgentCommissionLedger(
    agent.id,
    agent.defaultCommissionPct,
    'all'
  )

  return (
    <AgentCommissionsClient
      agent={{
        id: agent.id,
        agentCode: agent.agentCode,
        name: agent.name,
        email: agent.email,
        phone: agent.phone,
        avatarUrl: agent.photoUrl,
        agencyName: agent.agencyName,
        verificationStatus: agent.verificationStatus,
      }}
      initialSummary={ledger.summary}
      initialCurrencyBreakdown={ledger.currencyBreakdown}
      initialRecords={ledger.records}
      initialPeriodCounts={ledger.periodCounts}
    />
  )
}
