import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

const LIVE_PROPERTY_WHERE = {
  isPublished: true,
  isPubliclyVisible: true,
  isArchived: false,
} as const

export async function GET(request: NextRequest) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const search = request.nextUrl.searchParams.get('search')?.trim() || ''

  try {
    const [countries, matchingProjects] = await Promise.all([
      db.country.findMany({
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
                where: LIVE_PROPERTY_WHERE,
              },
            },
          },
        },
      }),
      search
        ? db.property.findMany({
            where: {
              ...LIVE_PROPERTY_WHERE,
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { cityName: { contains: search, mode: 'insensitive' } },
                { locationLine: { contains: search, mode: 'insensitive' } },
                { type: { contains: search, mode: 'insensitive' } },
                {
                  country: {
                    name: { contains: search, mode: 'insensitive' },
                  },
                },
              ],
            },
            orderBy: [{ isFeaturedLaunch: 'desc' }, { updatedAt: 'desc' }],
            take: 30,
            // Explicit safe projection — excludes ownerExpectedPrice, apexCommissionPct,
            // adminFeedbackNotes, agentEditNotes, and confidentialDocs
            select: {
              id: true,
              slug: true,
              name: true,
              cardLabel: true,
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
              country: {
                select: {
                  slug: true,
                  name: true,
                  displayName: true,
                },
              },
              images: {
                where: { isCover: true },
                take: 1,
                select: { url: true },
              },
            },
          })
        : Promise.resolve([]),
    ])

    const formattedCountries = countries.map((country) => ({
      id: country.id,
      slug: country.slug,
      name: country.name,
      displayName: country.displayName,
      region: country.region,
      cities: country.cities,
      tagline: country.tagline,
      cardImage: country.cardImage,
      displayOrder: country.displayOrder,
      projectCount: country._count.properties,
    }))

    const formattedProjects = matchingProjects.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      cardLabel: p.cardLabel,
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
      isFeaturedLaunch: p.isFeaturedLaunch,
      hasCompletedDeal: p.hasCompletedDeal,
      country: p.country,
    }))

    return NextResponse.json({
      success: true,
      countries: formattedCountries,
      totalProjects: formattedCountries.reduce((sum, c) => sum + c.projectCount, 0),
      searchResults: search ? formattedProjects : undefined,
    })
  } catch (error) {
    console.error('[GET /api/agent/projects] error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to load projects overview.' },
      { status: 500 }
    )
  }
}
