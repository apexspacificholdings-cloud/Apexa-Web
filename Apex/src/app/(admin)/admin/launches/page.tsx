import React from 'react'
import { db } from '@/lib/db'
import LaunchesManagementClient from '@/components/admin/LaunchesManagementClient'

export const dynamic = 'force-dynamic'

export default async function AdminLaunchesPage() {
  const [launches, candidates] = await Promise.all([
    db.property.findMany({
      where: { isFeaturedLaunch: true },
      include: {
        country: {
          select: { name: true, displayName: true, slug: true },
        },
      },
      orderBy: [{ launchOrder: 'asc' }, { launchDate: 'desc' }],
    }),
    db.property.findMany({
      where: { isPublished: true },
      select: {
        id: true,
        name: true,
        slug: true,
        isFeaturedLaunch: true,
        country: {
          select: { displayName: true, slug: true },
        },
      },
      orderBy: { name: 'asc' },
    }),
  ])

  // Convert Decimal and Date fields to plain serializable JSON across server/client boundary
  const serializedLaunches = JSON.parse(JSON.stringify(launches))
  const serializedCandidates = JSON.parse(JSON.stringify(candidates))

  return (
    <LaunchesManagementClient
      initialLaunches={serializedLaunches}
      availableCandidates={serializedCandidates}
    />
  )
}
