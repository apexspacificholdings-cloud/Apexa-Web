import React from 'react'
import { db } from '@/lib/db'
import ClosedLeadsClient from '@/components/admin/leads/ClosedLeadsClient'

export const dynamic = 'force-dynamic'

export default async function AdminClosedLeadsPage() {
  const closedLeads = await db.lead.findMany({
    where: { status: 'CONVERTED', isDeleted: false },
    include: {
      assignedAgent: { select: { id: true, name: true, agentCode: true } },
      deals: {
        include: {
          property: { select: { id: true, name: true, cityName: true } },
        },
        orderBy: { closedAt: 'desc' },
      },
      _count: {
        select: { communications: true, followUps: true },
      },
    },
    orderBy: [{ convertedAt: 'desc' }, { updatedAt: 'desc' }],
  })

  const serialized = closedLeads.map((l) => ({
    ...l,
    convertedAt: l.convertedAt ? l.convertedAt.toISOString() : null,
    deals: l.deals.map((d) => ({
      ...d,
      actualSalePrice: d.actualSalePrice ? Number(d.actualSalePrice) : null,
      closedAt: d.closedAt ? d.closedAt.toISOString() : null,
    })),
  }))

  return <ClosedLeadsClient initialLeads={serialized} />
}
