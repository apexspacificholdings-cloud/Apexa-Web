import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const agentId = (agentOrRes as any).id
  const { id } = await params

  try {
    const property = await db.property.findUnique({
      where: { id },
      include: {
        images: {
          orderBy: { order: 'asc' },
          select: { id: true, url: true, alt: true, isCover: true, order: true },
        },
      },
    })

    if (!property) {
      return NextResponse.json(
        { success: false, error: 'Property listing not found.' },
        { status: 404 }
      )
    }

    // STRICT DATA ISOLATION GUARD:
    // If this property belongs to a different agent, strictly reject with 403 Forbidden!
    if (property.agentId !== agentId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden: You do not have permission to access this property listing.',
        },
        { status: 403 }
      )
    }

    return NextResponse.json({
      success: true,
      property: {
        id: property.id,
        name: property.name,
        slug: property.slug,
        cardLabel: property.cardLabel,
        tagline: property.tagline,
        shortDescription: property.shortDescription,
        description: property.description,
        metaTitle: property.metaTitle,
        metaDescription: property.metaDescription,
        cityName: property.cityName,
        locationLine: property.locationLine,
        latitude: property.latitude,
        longitude: property.longitude,
        mapUrl: property.mapUrl,
        bedroomsCount: property.bedroomsCount,
        bathroomsCount: property.bathroomsCount ? Number(property.bathroomsCount) : null,
        areaNumeric: property.areaNumeric ? Number(property.areaNumeric) : null,
        areaUnit: property.areaUnit || 'sqft',
        askingCurrency: property.askingCurrency || 'AED',
        askingPriceNumeric: property.askingPriceNumeric ? Number(property.askingPriceNumeric) : null,
        ownerExpectedPrice: property.ownerExpectedPrice ? Number(property.ownerExpectedPrice) : null,
        agentCommissionPct: property.agentCommissionPct ? Number(property.agentCommissionPct) : null,
        apexCommissionPct: property.apexCommissionPct ? Number(property.apexCommissionPct) : null,
        submissionStatus: property.submissionStatus,
        mandateType: property.mandateType,
        adminFeedbackNotes: property.adminFeedbackNotes,
        confidentialDocs: property.confidentialDocs,
        isPublished: property.isPublished,
        mainVideoUrl: property.mainVideoUrl,
        images: property.images,
        updatedAt: property.updatedAt.toISOString(),
        createdAt: property.createdAt.toISOString(),
      },
    })
  } catch (err: any) {
    console.error('Error fetching agent property by id:', err)
    return NextResponse.json(
      { success: false, error: 'Internal server error retrieving property details.' },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const agentId = (agentOrRes as any).id
  const { id } = await params

  try {
    const property = await db.property.findUnique({
      where: { id },
    })

    if (!property) {
      return NextResponse.json({ success: false, error: 'Property not found.' }, { status: 404 })
    }

    if (property.agentId !== agentId) {
      return NextResponse.json({ success: false, error: 'Forbidden.' }, { status: 403 })
    }

    const body = await request.json()
    const { confidentialDocs, submitForReview, agentNote } = body

    const updateData: any = {
      updatedAt: new Date(),
    }

    if (confidentialDocs !== undefined) {
      updateData.confidentialDocs = confidentialDocs
    }

    if (submitForReview) {
      updateData.submissionStatus = 'PENDING_REVIEW'
      if (agentNote) {
        updateData.agentEditNotes = agentNote
      }
    }

    const updated = await db.property.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({
      success: true,
      property: updated,
      message: submitForReview
        ? 'Documents attached and listing queued for Apex compliance review.'
        : 'Documents updated successfully.',
    })
  } catch (err: any) {
    console.error('Error updating property documents:', err)
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update property documents.' },
      { status: 500 }
    )
  }
}
