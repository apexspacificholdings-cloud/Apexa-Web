import React from 'react'
import { db } from '@/lib/db'
import SubmissionsManagementClient from '@/components/admin/SubmissionsManagementClient'

export const dynamic = 'force-dynamic'

export default async function AdminSubmissionsPage() {
  const properties = await db.property.findMany({
    where: {
      agentId: { not: null },
    },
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

  const serializedSubmissions = properties.map((p) => {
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
      slug: p.slug,
      type: p.type || 'residential',
      submissionStatus: p.submissionStatus,
      mandateType: p.mandateType || 'EXCLUSIVE',
      adminFeedbackNotes: p.adminFeedbackNotes,
      ownerExpectedPrice: p.ownerExpectedPrice ? Number(p.ownerExpectedPrice) : null,
      agentCommissionPct: p.agentCommissionPct ? Number(p.agentCommissionPct) : null,
      apexCommissionPct: p.apexCommissionPct ? Number(p.apexCommissionPct) : null,
      commissionRatePerSqft: p.commissionRatePerSqft ? Number(p.commissionRatePerSqft) : null,
      askingPriceNumeric: p.askingPriceNumeric ? Number(p.askingPriceNumeric) : null,
      askingCurrency: p.askingCurrency || 'AED',
      price: p.price || '',
      bedrooms: p.bedroomsCount || 0,
      bathrooms: p.bathroomsCount ? Number(p.bathroomsCount) : 0,
      areaSqFt: p.areaNumeric ? Number(p.areaNumeric) : null,
      city: p.cityName,
      locationAddress: p.locationLine,
      videoTourUrl: p.mainVideoUrl,
      mainVideoMobileUrl: p.mainVideoMobileUrl,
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

  return <SubmissionsManagementClient initialSubmissions={serializedSubmissions} />
}
