import React, { Suspense } from 'react'
import { db } from '@/lib/db'
import AllLeadsClient from '@/components/admin/leads/AllLeadsClient'

export const dynamic = 'force-dynamic'

export default async function AdminAllLeadsPage() {
  const [properties, agents] = await Promise.all([
    db.property.findMany({
      where: { isArchived: false },
      select: { id: true, name: true, cityName: true },
      orderBy: { name: 'asc' },
      take: 200,
    }),
    db.agent.findMany({
      select: { id: true, agentCode: true, name: true, verificationStatus: true },
      orderBy: { name: 'asc' },
      take: 200,
    }),
  ])

  return (
    <Suspense fallback={<div className="p-8 text-xs text-gray-500">Loading leads...</div>}>
      <AllLeadsClient properties={properties} agents={agents} />
    </Suspense>
  )
}
