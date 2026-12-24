import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ countrySlug: string }> }
) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const { countrySlug } = await context.params
  const sp = request.nextUrl.searchParams

  const search = sp.get('search')?.trim() || ''
  const type = sp.get('type')?.trim() || ''
  const bedsRaw = sp.get('beds')?.trim() || ''
  const status = sp.get('status')?.trim().toLowerCase() || ''
  const poa = sp.get('poa')?.trim().toLowerCase() || ''

  try {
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
      return NextResponse.json(
        { success: false, error: 'Country not found.' },
        { status: 404 }
      )
    }

    const baseWhere: Prisma.PropertyWhereInput = {
      countryId: country.id,
      isPublished: true,
      isPubliclyVisible: true,
      isArchived: false,
    }

    const where: Prisma.PropertyWhereInput = { ...baseWhere }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { cityName: { contains: search, mode: 'insensitive' } },
        { locationLine: { contains: search, mode: 'insensitive' } },
        { type: { contains: search, mode: 'insensitive' } },
        { tagline: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (type) {
      where.type = { equals: type, mode: 'insensitive' }
    }

    if (bedsRaw) {
      const minBeds = Number.parseInt(bedsRaw, 10)
      if (!Number.isNaN(minBeds) && minBeds >= 0) {
        where.bedroomsCount = { gte: minBeds }
      }
    }

    if (status === 'available') {
      where.hasCompletedDeal = false
    } else if (status === 'featured') {
      where.isFeaturedLaunch = true
    } else if (status === 'sold') {
      where.hasCompletedDeal = true
    }

    if (poa === 'true') {
      where.isPOA = true
    } else if (poa === 'false') {
      where.isPOA = false
    }

    const [properties, typeRows] = await Promise.all([
      db.property.findMany({
        where,
        orderBy: [
          { hasCompletedDeal: 'asc' },
          { isFeaturedLaunch: 'desc' },
          { updatedAt: 'desc' },
        ],
        // Explicit safe projection — excludes ownerExpectedPrice, apexCommissionPct,
        // adminFeedbackNotes, agentEditNotes, and confidentialDocs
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

    const availableTypes = typeRows
      .map((r) => r.type?.trim())
      .filter((t): t is string => Boolean(t))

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

    return NextResponse.json({
      success: true,
      country,
      projects: formattedProjects,
      availableTypes,
    })
  } catch (error) {
    console.error('[GET /api/agent/projects/[countrySlug]] error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to load country projects.' },
      { status: 500 }
    )
  }
}
