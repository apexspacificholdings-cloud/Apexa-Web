import React from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentMessagesClient, { SupportEnquiry } from '@/components/agent/AgentMessagesClient'

export const dynamic = 'force-dynamic'

export default async function AgentMessagesPage() {
  const headersList = await headers()
  const dummyReq = new Request('http://localhost:3000/agent/messages', {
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

  const enquiries = await db.enquiry.findMany({
    where: {
      OR: [
        { email: agent.email },
        { serviceInterest: { contains: agent.agentCode } },
      ],
    },
    include: {
      replies: {
        orderBy: { id: 'asc' },
        select: {
          id: true,
          senderEmail: true,
          body: true,
          direction: true,
          deliveryStatus: true,
          subject: true,
        },
      },
    },
    orderBy: { submittedAt: 'desc' },
    take: 50,
  })

  const serializedEnquiries: SupportEnquiry[] = enquiries.map((e) => ({
    id: e.id,
    enquiryRef: e.enquiryRef,
    subject: e.subject,
    message: e.message,
    serviceInterest: e.serviceInterest,
    status: e.status,
    submittedAt: e.submittedAt.toISOString(),
    replies: e.replies.map((r) => ({
      id: r.id,
      senderEmail: r.senderEmail,
      body: r.body,
      direction: r.direction,
      deliveryStatus: r.deliveryStatus,
      subject: r.subject,
    })),
  }))

  return (
    <AgentMessagesClient
      agent={agent}
      initialEnquiries={serializedEnquiries}
    />
  )
}
