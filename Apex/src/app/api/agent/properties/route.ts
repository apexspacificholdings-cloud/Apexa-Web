import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'

export async function GET(request: NextRequest) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const agentId = (agentOrRes as any).id

  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const search = searchParams.get('search')?.trim()

    const where: any = {
      agentId,
      isArchived: false,
    }

    if (status === 'SOLD') {
      where.hasCompletedDeal = true
    } else if (
      status &&
      ['DRAFT', 'PENDING_REVIEW', 'CHANGES_REQUESTED', 'EDIT_REQUESTED', 'APPROVED', 'REJECTED'].includes(status)
    ) {
      where.submissionStatus = status
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { locationLine: { contains: search, mode: 'insensitive' } },
        { cityName: { contains: search, mode: 'insensitive' } },
      ]
    }

    const properties = await db.property.findMany({
      where,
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

    return NextResponse.json({
      success: true,
      properties: properties.map((p) => ({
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
        submissionStatus: p.submissionStatus,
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
      })),
    })
  } catch (err: any) {
    console.error('Error in GET /api/agent/properties:', err)
    return NextResponse.json(
      { success: false, error: 'Internal server error fetching agent properties.' },
      { status: 500 }
    )
  }
}
