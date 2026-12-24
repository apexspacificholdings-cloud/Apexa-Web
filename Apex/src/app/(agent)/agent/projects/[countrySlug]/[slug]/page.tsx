import React from 'react'
import { notFound, redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentProjectDetailClient from '@/components/agent/AgentProjectDetailClient'

export const dynamic = 'force-dynamic'

export default async function AgentProjectDetailPage({
  params,
}: {
  params: Promise<{ countrySlug: string; slug: string }>
}) {
  const { countrySlug, slug } = await params

  const headersList = await headers()
  const dummyReq = new Request(
    `http://localhost:3000/agent/projects/${encodeURIComponent(countrySlug)}/${encodeURIComponent(slug)}`,
    { headers: headersList }
  )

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

  const property = await db.property.findFirst({
    where: {
      slug,
      isPublished: true,
      isPubliclyVisible: true,
      isArchived: false,
      country: {
        slug: countrySlug.toLowerCase(),
        isPublished: true,
      },
    },
    // Explicit safe projection — excludes ownerExpectedPrice, apexCommissionPct,
    // adminFeedbackNotes, agentEditNotes, and confidentialDocs
    select: {
      id: true,
      slug: true,
      name: true,
      cardLabel: true,
      tagline: true,
      shortDescription: true,
      description: true,
      type: true,
      beds: true,
      baths: true,
      area: true,
      price: true,
      askingPriceNumeric: true,
      askingCurrency: true,
      isPOA: true,
      bedroomsCount: true,
      bathroomsCount: true,
      areaNumeric: true,
      areaUnit: true,
      cityName: true,
      locationLine: true,
      latitude: true,
      longitude: true,
      mapUrl: true,
      mainImage: true,
      mainVideoUrl: true,
      mainVideoThumb: true,
      mainVideoMobileUrl: true,
      mainVideoMobileThumb: true,
      highlights: true,
      isFeaturedLaunch: true,
      launchDate: true,
      hasCompletedDeal: true,
      updatedAt: true,
      country: {
        select: {
          id: true,
          slug: true,
          name: true,
          displayName: true,
          region: true,
        },
      },
      images: {
        orderBy: [{ isCover: 'desc' }, { order: 'asc' }],
        select: {
          id: true,
          url: true,
          alt: true,
          description: true,
          isCover: true,
          order: true,
        },
      },
      services: {
        select: {
          service: {
            select: {
              id: true,
              slug: true,
              name: true,
            },
          },
        },
      },
    },
  })

  if (!property) {
    notFound()
  }

  const serializedProject = {
    id: property.id,
    slug: property.slug,
    name: property.name,
    cardLabel: property.cardLabel,
    tagline: property.tagline,
    shortDescription: property.shortDescription,
    description: property.description,
    type: property.type,
    beds: property.beds,
    baths: property.baths,
    area: property.area,
    price: property.price,
    askingPriceNumeric: property.askingPriceNumeric
      ? Number(property.askingPriceNumeric)
      : null,
    askingCurrency: property.askingCurrency,
    isPOA: property.isPOA,
    bedroomsCount: property.bedroomsCount,
    bathroomsCount: property.bathroomsCount
      ? Number(property.bathroomsCount)
      : null,
    areaNumeric: property.areaNumeric ? Number(property.areaNumeric) : null,
    areaUnit: property.areaUnit,
    cityName: property.cityName,
    locationLine: property.locationLine,
    latitude: property.latitude,
    longitude: property.longitude,
    mapUrl: property.mapUrl,
    mainImage: property.mainImage,
    mainVideoUrl: property.mainVideoUrl,
    mainVideoThumb: property.mainVideoThumb,
    mainVideoMobileUrl: property.mainVideoMobileUrl,
    mainVideoMobileThumb: property.mainVideoMobileThumb,
    highlights: property.highlights,
    isFeaturedLaunch: property.isFeaturedLaunch,
    launchDate: property.launchDate ? property.launchDate.toISOString() : null,
    hasCompletedDeal: property.hasCompletedDeal,
    updatedAt: property.updatedAt.toISOString(),
    country: property.country,
    images: property.images,
    services: property.services.map((s) => s.service),
  }

  return (
    <AgentProjectDetailClient agent={agent} project={serializedProject} />
  )
}
