import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/rbac'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/submissions
 * Lists agent-submitted properties awaiting administrative review,
 * due diligence audit, or revision tracking.
 */
export async function GET(request: NextRequest) {
  const adminOrRes = await requireAdmin(request)
  if (adminOrRes instanceof Response) return adminOrRes

  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')?.toUpperCase()
    const search = searchParams.get('search')?.trim()

    const where: any = {
      agentId: { not: null },
    }

    if (
      status &&
      ['PENDING_REVIEW', 'CHANGES_REQUESTED', 'EDIT_REQUESTED', 'APPROVED', 'REJECTED', 'DRAFT'].includes(status)
    ) {
      where.submissionStatus = status
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { cityName: { contains: search, mode: 'insensitive' } },
        { locationLine: { contains: search, mode: 'insensitive' } },
        {
          agent: {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { agentCode: { contains: search, mode: 'insensitive' } },
            ],
          },
        },
      ]
    }

    const properties = await db.property.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        agent: {
          select: {
            id: true,
            agentCode: true,
            name: true,
            email: true,
            phone: true,
            verificationStatus: true,
            agencyName: true,
            locationCity: true,
          },
        },
        images: {
          orderBy: { order: 'asc' },
          select: {
            id: true,
            url: true,
            alt: true,
            description: true,
            order: true,
            isCover: true,
          },
        },
        country: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    })

    const submissions = properties.map((p) => {
      let confidentialDocs: any[] = []
      if (p.confidentialDocs) {
        if (typeof p.confidentialDocs === 'string') {
          try {
            confidentialDocs = JSON.parse(p.confidentialDocs)
          } catch {
            confidentialDocs = []
          }
        } else if (Array.isArray(p.confidentialDocs)) {
          confidentialDocs = p.confidentialDocs
        }
      }

      return {
        id: p.id,
        title: p.name,
        name: p.name,
        slug: p.slug,
        type: p.type,
        submissionStatus: p.submissionStatus,
        mandateType: p.mandateType,
        adminFeedbackNotes: p.adminFeedbackNotes,
        agentEditNotes: p.agentEditNotes,
        ownerExpectedPrice: p.ownerExpectedPrice ? Number(p.ownerExpectedPrice) : null,
        agentCommissionPct: p.agentCommissionPct ? Number(p.agentCommissionPct) : null,
        apexCommissionPct: p.apexCommissionPct ? Number(p.apexCommissionPct) : null,
        askingPriceNumeric: p.askingPriceNumeric ? Number(p.askingPriceNumeric) : null,
        askingCurrency: p.askingCurrency,
        price: p.price,
        bedrooms: p.bedroomsCount,
        bathrooms: p.bathroomsCount ? Number(p.bathroomsCount) : null,
        areaSqFt: p.areaNumeric ? Number(p.areaNumeric) : null,
        city: p.cityName,
        locationAddress: p.locationLine,
        videoTourUrl: p.mainVideoUrl,
        confidentialDocs,
        isPublished: p.isPublished,
        isPubliclyVisible: p.isPubliclyVisible,
        isArchived: p.isArchived,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        agent: p.agent,
        images: p.images.map((img) => ({
          id: img.id,
          url: img.url,
          caption: img.alt || img.description || null,
          order: img.order,
          isCover: img.isCover,
        })),
        country: p.country,
      }
    })

    return NextResponse.json({
      success: true,
      count: submissions.length,
      submissions,
    })
  } catch (error) {
    console.error('Error fetching submissions:', error)
    return NextResponse.json(
      { error: 'Failed to retrieve agent submissions.' },
      { status: 500 }
    )
  }
}
