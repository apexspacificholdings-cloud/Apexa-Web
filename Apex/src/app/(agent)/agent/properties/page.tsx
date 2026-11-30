import React from 'react'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentPropertiesClient from '@/components/agent/AgentPropertiesClient'

export const dynamic = 'force-dynamic'

export default async function AgentPropertiesPage() {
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
      phone: true,
      photoUrl: true,
      agencyName: true,
      verificationStatus: true,
    },
  })

  if (!agent) {
    redirect('/agent/login')
  }

  // Strict verification gate: only VERIFIED agents can access listings
  if (agent.verificationStatus !== 'VERIFIED') {
    redirect('/agent/verify-profile')
  }

  // Strict agent-isolated listings query
  const properties = await db.property.findMany({
    where: { agentId: agent.id, isArchived: false },
    orderBy: { updatedAt: 'desc' },
    include: {
      country: {
        select: { slug: true },
      },
      images: {
        take: 1,
        where: { isCover: true },
        select: { url: true },
      },
      _count: {
        select: { images: true, enquiries: true },
      },
    },
  })

  const serialized = properties.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    countrySlug: p.country?.slug || null,
    cardLabel: p.cardLabel,
    tagline: p.tagline,
    cityName: p.cityName,
    locationLine: p.locationLine,
    bedroomsCount: p.bedroomsCount,
    bathroomsCount: p.bathroomsCount ? Number(p.bathroomsCount) : null,
    areaNumeric: p.areaNumeric ? Number(p.areaNumeric) : null,
    areaUnit: p.areaUnit || 'sqft',
    askingCurrency: p.askingCurrency || 'AED',
    askingPriceNumeric: p.askingPriceNumeric ? Number(p.askingPriceNumeric) : null,
    ownerExpectedPrice: p.ownerExpectedPrice ? Number(p.ownerExpectedPrice) : null,
    agentCommissionPct: p.agentCommissionPct ? Number(p.agentCommissionPct) : null,
    apexCommissionPct: p.apexCommissionPct ? Number(p.apexCommissionPct) : null,
    submissionStatus: p.submissionStatus as any,
    mandateType: p.mandateType,
    adminFeedbackNotes: p.adminFeedbackNotes,
    agentEditNotes: p.agentEditNotes,
    hasCompletedDeal: p.hasCompletedDeal,
    isPublished: p.isPublished,
    coverImageUrl: p.images[0]?.url || p.mainImage || null,
    imagesCount: p._count.images,
    enquiriesCount: p._count.enquiries,
    updatedAt: p.updatedAt.toISOString(),
    createdAt: p.createdAt.toISOString(),
  }))

  return (
    <AgentPropertiesClient
      agent={agent}
      initialProperties={serialized}
    />
  )
}
