import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import { formatLuxuryPriceString } from '@/lib/agent/financialCalculator'
import { logAdminActivity } from '@/lib/activityLog'

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export async function POST(request: NextRequest) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const agentId = (agentOrRes as any).id

  try {
    // 1. Verify agent verification status in DB
    const liveAgent = await db.agent.findUnique({
      where: { id: agentId },
      select: {
        id: true,
        agentCode: true,
        name: true,
        email: true,
        verificationStatus: true,
        defaultCommissionPct: true,
      },
    })

    if (!liveAgent) {
      return NextResponse.json(
        { success: false, error: 'Agent profile not found.' },
        { status: 404 }
      )
    }

    if (liveAgent.verificationStatus !== 'VERIFIED') {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden: You must complete profile compliance verification before submitting property listings.',
        },
        { status: 403 }
      )
    }

    const body = await request.json()
    const {
      name,
      cardLabel,
      tagline,
      shortDescription,
      description,
      metaTitle,
      metaDescription,
      type,
      cityName,
      locationLine,
      latitude,
      longitude,
      mapUrl,
      bedroomsCount,
      bathroomsCount,
      areaNumeric,
      areaUnit,
      askingCurrency,
      ownerExpectedPrice,
      agentCommissionPct,
      mandateType,
      mainVideoUrl,
      mainVideoMobileUrl,
      images,
      confidentialDocs,
    } = body

    // 2. Validate mandatory property specs
    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json(
        { success: false, error: 'Property title/name is required.' },
        { status: 400 }
      )
    }

    const ownerNetVal = Number(ownerExpectedPrice)
    if (!ownerNetVal || isNaN(ownerNetVal) || ownerNetVal <= 0) {
      return NextResponse.json(
        { success: false, error: 'A valid positive owner expected net price is required.' },
        { status: 400 }
      )
    }

    const currencyCode = (askingCurrency && typeof askingCurrency === 'string' ? askingCurrency.trim() : 'AED').toUpperCase()
    // Agents cannot set their own or company commission rates.
    // Both Agent Commission and Company (Apex) Commission are added by Admin after document verification.
    const financials = {
      ownerNetPrice: ownerNetVal,
      agentCommissionPct: null as number | null,
      apexCommissionPct: null as number | null,
      totalFeePct: null as number | null,
      publicListingPrice: ownerNetVal,
      agentPayout: null as number | null,
      apexPayout: null as number | null,
      formattedDisplayPrice: formatLuxuryPriceString(ownerNetVal, currencyCode),
      currency: currencyCode,
    }

    // 4. Generate unique slug
    const baseSlug = slugify(name)
    const randomSuffix = crypto.randomBytes(3).toString('hex')
    const finalSlug = `${baseSlug}-${randomSuffix}`

    // 5. Save Property in PostgreSQL with strict security flags:
    // isPublished is hardcoded to false; submissionStatus is hardcoded to PENDING_REVIEW!
    const newProperty = await db.$transaction(async (tx) => {
      const created = await tx.property.create({
        data: {
          slug: finalSlug,
          name: name.trim(),
          cardLabel: cardLabel ? String(cardLabel).trim() : 'Private Mandate',
          tagline: tagline ? String(tagline).trim() : null,
          shortDescription: shortDescription ? String(shortDescription).trim() : null,
          description: description ? String(description).trim() : null,
          metaTitle: typeof metaTitle === 'string' ? metaTitle.trim() || null : null,
          metaDescription: typeof metaDescription === 'string' ? metaDescription.trim() || null : null,
          type: type ? String(type).trim() : 'Villa',
          cityName: cityName ? String(cityName).trim() : null,
          locationLine: locationLine ? String(locationLine).trim() : null,
          latitude: latitude ? parseFloat(latitude) : null,
          longitude: longitude ? parseFloat(longitude) : null,
          mapUrl: mapUrl ? String(mapUrl).trim() : null,
          bedroomsCount: bedroomsCount ? parseInt(bedroomsCount, 10) : null,
          bathroomsCount: bathroomsCount ? parseFloat(bathroomsCount) : null,
          areaNumeric: areaNumeric ? parseFloat(areaNumeric) : null,
          areaSqft: areaNumeric ? parseFloat(areaNumeric) : null,
          areaUnit: areaUnit || 'sqft',
          beds: bedroomsCount ? `${bedroomsCount} Beds` : null,
          baths: bathroomsCount ? `${bathroomsCount} Baths` : null,
          area: areaNumeric ? `${Number(areaNumeric).toLocaleString()} ${areaUnit || 'sq ft'}` : null,

          // Financial fields (both agent & company commissions remain null until Admin verifies & sets them)
          askingCurrency: currencyCode,
          askingPriceNumeric: financials.publicListingPrice,
          price: financials.formattedDisplayPrice,
          ownerExpectedPrice: financials.ownerNetPrice,
          agentCommissionPct: null,
          commissionRatePerSqft: null,
          apexCommissionPct: null,

          // Agent linkage & security enforcement
          agentId: liveAgent.id,
          submissionStatus: 'PENDING_REVIEW',
          mandateType: ['EXCLUSIVE', 'OPEN', 'OFF_MARKET_PRIVATE'].includes(mandateType)
            ? mandateType
            : 'EXCLUSIVE',
          adminFeedbackNotes: null,
          confidentialDocs: confidentialDocs || null,

          // Hardcoded safety flags
          isPublished: false,
          isDraft: true,
          mainVideoUrl: mainVideoUrl && typeof mainVideoUrl === 'string' ? mainVideoUrl.trim() : null,
          mainVideoMobileUrl: mainVideoMobileUrl && typeof mainVideoMobileUrl === 'string' ? mainVideoMobileUrl.trim() : null,
        },
      })

      // If images provided, create PropertyImage records
      if (Array.isArray(images) && images.length > 0) {
        let order = 0
        for (const img of images) {
          if (img.url && typeof img.url === 'string') {
            await tx.propertyImage.create({
              data: {
                propertyId: created.id,
                url: img.url.trim(),
                alt: img.alt || created.name,
                isCover: order === 0,
                order,
              },
            })
            order++
          }
        }
      }

      return created
    })

    // 6. Log admin audit activity
    await logAdminActivity({
      adminEmail: 'agent-system@apexpacificholdings.com',
      action: 'AGENT_PROPERTY_SUBMITTED',
      entityType: 'Property',
      entityId: newProperty.id,
      summary: `Agent ${liveAgent.agentCode} submitted new listing: "${newProperty.name}" (${financials.formattedDisplayPrice}) for review.`,
      metadata: {
        agentCode: liveAgent.agentCode,
        publicPrice: financials.publicListingPrice,
        ownerNet: financials.ownerNetPrice,
        agentCut: financials.agentCommissionPct,
        apexCut: financials.apexCommissionPct,
      },
    })

    return NextResponse.json({
      success: true,
      propertyId: newProperty.id,
      slug: newProperty.slug,
      submissionStatus: 'PENDING_REVIEW',
      financials,
      message: 'Property listing submitted successfully and queued for Apex compliance review.',
    })
  } catch (err: any) {
    console.error('Error in POST /api/agent/properties/create:', err)
    return NextResponse.json(
      { success: false, error: err?.message || 'Internal server error submitting property.' },
      { status: 500 }
    )
  }
}
