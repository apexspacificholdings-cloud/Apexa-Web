import React from 'react'
import { db } from '@/lib/db'
import SalesRevenueClient, { SalesDealRow } from '@/components/admin/SalesRevenueClient'

export const dynamic = 'force-dynamic'

export default async function AdminSalesRevenuePage() {
  const completedDeals = await db.deal.findMany({
    where: { status: 'COMPLETED' },
    include: {
      property: {
        select: {
          id: true,
          name: true,
          cityName: true,
          country: { select: { name: true, displayName: true } },
          agent: { select: { name: true, agentCode: true } },
        },
      },
      submittedByAgent: { select: { name: true, agentCode: true } },
      closedBy: { select: { name: true, email: true } },
      lead: { select: { id: true, leadRef: true, name: true, email: true, phone: true } },
      adjustments: {
        orderBy: { adjustmentSequence: 'desc' },
        take: 1,
      },
    },
    orderBy: [{ closedAt: 'desc' }, { createdAt: 'desc' }],
  })

  const serialized: SalesDealRow[] = completedDeals.map((d) => {
    const latestAdj = d.adjustments[0]
    const currency = (latestAdj?.adjustedCurrency || d.saleCurrency || 'USD').toUpperCase()
    const amount = Number(latestAdj?.adjustedSalePrice ?? d.actualSalePrice ?? 0)
    const agentObj = d.submittedByAgent || d.property.agent
    const agentName = agentObj
      ? `${agentObj.name} (${agentObj.agentCode})`
      : d.closedBy?.name || d.closedBy?.email || 'Apex Admin'

    return {
      id: d.id,
      dealRef: d.dealRef,
      propertyName: d.property.name,
      propertyCity: d.property.cityName,
      countryName: d.property.country?.displayName || d.property.country?.name || null,
      buyerName: d.buyerName || d.lead?.name || 'Direct Buyer',
      buyerContact: d.buyerContact || d.lead?.email || d.lead?.phone || '—',
      agentName,
      currency,
      amount,
      closedAt: d.closedAt ? d.closedAt.toISOString() : null,
      leadId: d.lead?.id || null,
      leadRef: d.lead?.leadRef || null,
    }
  })

  return <SalesRevenueClient deals={serialized} />
}
