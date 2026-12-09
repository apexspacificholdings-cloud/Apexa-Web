import React from 'react'
import { db } from '@/lib/db'
import DataManagementClient from '@/components/admin/DataManagementClient'

export const dynamic = 'force-dynamic'

export default async function AdminDataManagementPage() {
  const [leads, properties] = await Promise.all([
    db.lead.findMany({
      where: { isDeleted: false },
      select: { id: true, leadRef: true, name: true, email: true },
      orderBy: { createdAt: 'desc' },
      take: 250,
    }),
    db.property.findMany({
      where: { isArchived: false },
      select: { id: true, name: true, cityName: true },
      orderBy: { createdAt: 'desc' },
      take: 250,
    }),
  ])

  return <DataManagementClient leads={leads} properties={properties} />
}
