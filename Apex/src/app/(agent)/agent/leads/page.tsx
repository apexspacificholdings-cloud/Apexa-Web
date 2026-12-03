import React, { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { FollowUpStatus } from '@prisma/client'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentLayoutShell from '@/components/agent/AgentLayoutShell'
import AgentAssignedLeadsClient from '@/components/agent/AgentAssignedLeadsClient'

export const dynamic = 'force-dynamic'

export default async function AgentAssignedLeadsPage() {
  const headersList = await headers()
  const dummyReq = new Request('http://localhost:3000/agent/leads', {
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

  const [unreadNotificationsCount, assignedLeads] = await Promise.all([
    db.agentNotification.count({
      where: { agentId: agent.id, isRead: false },
    }),
    db.lead.findMany({
      where: { assignedAgentId: agent.id },
      include: {
        propertyInterests: {
          include: {
            property: {
              select: {
                id: true,
                name: true,
                slug: true,
                cityName: true,
                price: true,
                askingCurrency: true,
                country: { select: { name: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        communications: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        followUps: {
          where: { status: FollowUpStatus.PENDING },
          orderBy: { dueAt: 'asc' },
          take: 1,
        },
        enquiries: {
          select: {
            id: true,
            enquiryRef: true,
            subject: true,
            message: true,
            submittedAt: true,
          },
          orderBy: { submittedAt: 'desc' },
          take: 3,
        },
      },
      orderBy: [{ assignedAgentAt: 'desc' }, { createdAt: 'desc' }],
    }),
  ])

  const serializedLeads = assignedLeads.map((l) => ({
    id: l.id,
    leadRef: l.leadRef,
    name: l.name,
    email: l.email,
    phone: l.phone,
    country: l.country,
    preferredCountry: l.preferredCountry,
    preferredCategory: l.preferredCategory,
    budgetMin: l.budgetMin !== null ? Number(l.budgetMin) : null,
    budgetMax: l.budgetMax !== null ? Number(l.budgetMax) : null,
    budgetCurrency: l.budgetCurrency,
    status: l.status,
    source: l.source,
    assignedAgentAt: l.assignedAgentAt ? l.assignedAgentAt.toISOString() : null,
    createdAt: l.createdAt.toISOString(),
    propertyInterests: l.propertyInterests.map((pi) => ({
      id: pi.id,
      property: pi.property,
    })),
    lastCommunication: l.communications[0]
      ? {
          id: l.communications[0].id,
          channel: l.communications[0].channel,
          summary: l.communications[0].summary,
          createdAt: l.communications[0].createdAt.toISOString(),
        }
      : null,
    nextFollowUp: l.followUps[0]
      ? {
          id: l.followUps[0].id,
          title: l.followUps[0].title,
          channel: l.followUps[0].channel,
          dueAt: l.followUps[0].dueAt.toISOString(),
        }
      : null,
    enquiries: l.enquiries.map((e) => ({
      ...e,
      submittedAt: e.submittedAt.toISOString(),
    })),
  }))

  return (
    <AgentLayoutShell agent={agent} unreadNotificationsCount={unreadNotificationsCount}>
      <Suspense fallback={<div className="p-8 text-xs text-slate-500">Loading Assigned Leads...</div>}>
        <AgentAssignedLeadsClient initialLeads={serializedLeads} />
      </Suspense>
    </AgentLayoutShell>
  )
}
