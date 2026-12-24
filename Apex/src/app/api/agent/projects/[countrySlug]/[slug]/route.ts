import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ countrySlug: string; slug: string }> }
) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const { countrySlug, slug } = await context.params

  try {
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
      return NextResponse.json(
        { success: false, error: 'Project not found.' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      project: {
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
      },
    })
  } catch (error) {
    console.error('[GET /api/agent/projects/[countrySlug]/[slug]] error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to load project details.' },
      { status: 500 }
    )
  }
}
