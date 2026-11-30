import React from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentDocumentsClient, { SupplementaryDoc } from '@/components/agent/AgentDocumentsClient'

export const dynamic = 'force-dynamic'

export default async function AgentDocumentsPage() {
  const headersList = await headers()
  const dummyReq = new Request('http://localhost:3000/agent/documents', {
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
      govtIdUrl: true,
      licenseUrl: true,
      additionalDocs: true,
    },
  })

  if (!agent) {
    redirect('/agent/login')
  }

  // Strict verification gate: only VERIFIED agents can access documents hub
  if (agent.verificationStatus !== 'VERIFIED') {
    redirect('/agent/verify-profile')
  }

  const rawDocs = (agent as any)?.additionalDocs
  const supplementaryDocs: SupplementaryDoc[] = Array.isArray(rawDocs)
    ? (rawDocs as unknown as SupplementaryDoc[])
    : []

  return (
    <AgentDocumentsClient
      agent={agent}
      initialSupplementaryDocs={supplementaryDocs}
    />
  )
}
