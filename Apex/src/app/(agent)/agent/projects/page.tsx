import React from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentProjectsClient from '@/components/agent/AgentProjectsClient'

export const dynamic = 'force-dynamic'

export default async function AgentProjectsPage() {
  const headersList = await headers()
  const dummyReq = new Request('http://localhost:3000/agent/projects', {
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
      photoUrl: true,
      agencyName: true,
      locationCity: true,
      verificationStatus: true,
    },
  })

  if (!agent) {
    redirect('/agent/login')
  }

  if (agent.verificationStatus !== 'VERIFIED') {
    redirect('/agent/verify-profile')
  }

  const countries = await db.country.findMany({
    where: { isPublished: true },
    orderBy: { displayOrder: 'asc' },
    select: {
      id: true,
      slug: true,
      name: true,
      displayName: true,
      region: true,
      cities: true,
      tagline: true,
      cardImage: true,
      displayOrder: true,
      _count: {
        select: {
          properties: {
            where: {
              isPublished: true,
              isPubliclyVisible: true,
              isArchived: false,
            },
          },
        },
      },
    },
  })

  const formattedCountries = countries.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    displayName: c.displayName,
    region: c.region,
    cities: c.cities,
    tagline: c.tagline,
    cardImage: c.cardImage,
    displayOrder: c.displayOrder,
    projectCount: c._count.properties,
  }))

  const totalProjects = formattedCountries.reduce(
    (sum, c) => sum + c.projectCount,
    0
  )

  return (
    <AgentProjectsClient
      agent={agent}
      initialCountries={formattedCountries}
      initialTotalProjects={totalProjects}
    />
  )
}
