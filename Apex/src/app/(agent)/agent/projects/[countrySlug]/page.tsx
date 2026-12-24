import React from 'react'
import { notFound, redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import AgentCountryProjectsClient from '@/components/agent/AgentCountryProjectsClient'

export const dynamic = 'force-dynamic'

export default async function AgentCountryProjectsPage({
  params,
}: {
  params: Promise<{ countrySlug: string }>
}) {
  const { countrySlug } = await params

  const headersList = await headers()
  const dummyReq = new Request(
    `http://localhost:3000/agent/projects/${encodeURIComponent(countrySlug)}`,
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

  const country = await db.country.findFirst({
    where: {
      slug: countrySlug.toLowerCase(),
      isPublished: true,
    },
    select: {
      id: true,
      slug: true,
      name: true,
      displayName: true,
      region: true,
      cities: true,
      tagline: true,
      description: true,
      cardImage: true,
    },
  })

  if (!country) {
    notFound()
  }

  const baseWhere = {
    countryId: country.id,
    isPublished: true,
    isPubliclyVisible: true,
    isArchived: false,
  }

  const [properties, typeRows] = await Promise.all([
    db.property.findMany({
      where: baseWhere,
      orderBy: [
        { hasCompletedDeal: 'asc' },
        { isFeaturedLaunch: 'desc' },
        { updatedAt: 'desc' },
      ],
      select: {
        id: true,
        slug: true,
        name: true,
        cardLabel: true,
        tagline: true,
        shortDescription: true,
        type: true,
        cityName: true,
        locationLine: true,
        price: true,
        askingPriceNumeric: true,
        askingCurrency: true,
        isPOA: true,
        beds: true,
        baths: true,
        area: true,
        bedroomsCount: true,
        bathroomsCount: true,
        areaNumeric: true,
        areaUnit: true,
        mainImage: true,
        isFeaturedLaunch: true,
        hasCompletedDeal: true,
        updatedAt: true,
        images: {
          where: { isCover: true },
          take: 1,
          select: { url: true },
        },
        _count: {
          select: { images: true },
        },
      },
    }),
    db.property.findMany({
      where: { ...baseWhere, type: { not: null } },
      distinct: ['type'],
      select: { type: true },
      orderBy: { type: 'asc' },
    }),
  ])

  const formattedProjects = properties.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    cardLabel: p.cardLabel,
    tagline: p.tagline,
    shortDescription: p.shortDescription,
    type: p.type,
    cityName: p.cityName,
    locationLine: p.locationLine,
    price: p.price,
    askingPriceNumeric: p.askingPriceNumeric ? Number(p.askingPriceNumeric) : null,
    askingCurrency: p.askingCurrency,
    isPOA: p.isPOA,
    beds: p.beds,
    baths: p.baths,
    area: p.area,
    bedroomsCount: p.bedroomsCount,
    bathroomsCount: p.bathroomsCount ? Number(p.bathroomsCount) : null,
    areaNumeric: p.areaNumeric ? Number(p.areaNumeric) : null,
    areaUnit: p.areaUnit,
    coverImage: p.images[0]?.url || p.mainImage || null,
    imagesCount: p._count.images,
    isFeaturedLaunch: p.isFeaturedLaunch,
    hasCompletedDeal: p.hasCompletedDeal,
    updatedAt: p.updatedAt.toISOString(),
  }))

  const availableTypes = typeRows
    .map((r) => r.type?.trim())
    .filter((t): t is string => Boolean(t))

  return (
    <AgentCountryProjectsClient
      agent={agent}
      country={country}
      initialProjects={formattedProjects}
      availableTypes={availableTypes}
    />
  )
}
