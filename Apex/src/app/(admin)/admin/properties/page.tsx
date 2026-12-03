import React, { Suspense } from 'react'
import { db } from '@/lib/db'
import PropertiesListClient from '@/components/admin/PropertiesListClient'

export const dynamic = 'force-dynamic'

export default async function AdminPropertiesPage() {
  const [propertiesRaw, countriesRaw] = await Promise.all([
    db.property.findMany({
      include: {
        country: {
          select: { id: true, name: true, displayName: true, slug: true },
        },
        deals: {
          where: { status: { in: ['COMPLETED', 'UNDER_CONTRACT'] } },
          include: {
            closedBy: { select: { id: true, name: true, email: true } },
            adjustments: { orderBy: { adjustmentSequence: 'desc' }, take: 1 },
          },
          orderBy: { createdAt: 'desc' },
        },
        archivedBy: {
          select: { id: true, name: true, email: true },
        },
        _count: {
          select: { images: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    db.country.findMany({
      select: { id: true, name: true, displayName: true, slug: true, region: true },
      orderBy: { displayOrder: 'asc' },
    }),
  ])

  // Convert Decimal and Date fields to plain serializable JSON across server/client boundary
  const properties = JSON.parse(JSON.stringify(propertiesRaw))
  const countries = JSON.parse(JSON.stringify(countriesRaw))

  return (
    <Suspense fallback={<div className="p-8 text-xs font-mono text-gray-400">Loading Portfolio Inventory...</div>}>
      <PropertiesListClient
        initialProperties={properties as any}
        countries={countries}
      />
    </Suspense>
  )
}
