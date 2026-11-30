import React from 'react'
import { redirect, notFound } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentPropertyEditClient from '@/components/agent/AgentPropertyEditClient'
import AgentLayoutShell from '@/components/agent/AgentLayoutShell'

export const dynamic = 'force-dynamic'

export default async function AgentPropertyEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const headersList = await headers()
  const dummyReq = new Request('http://localhost:3000/agent/properties', {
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

  // Strict verification check
  if (agent.verificationStatus !== 'VERIFIED') {
    redirect('/agent/verify-profile')
  }

  const { id } = await params

  const property = await db.property.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      cityName: true,
      submissionStatus: true,
      adminFeedbackNotes: true,
      confidentialDocs: true,
      askingCurrency: true,
      askingPriceNumeric: true,
      agentId: true,
    },
  })

  if (!property) {
    notFound()
  }

  // Strict agent data isolation: cannot edit another agent's property
  if (property.agentId !== agent.id) {
    redirect('/agent/properties')
  }

  const unreadCount = await db.agentNotification.count({
    where: { agentId: agent.id, isRead: false },
  })

  return (
    <AgentLayoutShell agent={agent} unreadNotificationsCount={unreadCount}>
      <AgentPropertyEditClient
        property={{
          id: property.id,
          name: property.name,
          cityName: property.cityName,
          submissionStatus: property.submissionStatus,
          adminFeedbackNotes: property.adminFeedbackNotes,
          confidentialDocs: property.confidentialDocs,
          askingCurrency: property.askingCurrency,
          askingPriceNumeric: property.askingPriceNumeric ? Number(property.askingPriceNumeric) : null,
        }}
      />
    </AgentLayoutShell>
  )
}
