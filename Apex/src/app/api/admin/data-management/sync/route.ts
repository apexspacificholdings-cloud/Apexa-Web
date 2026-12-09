import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { syncLegacyVaultDocuments } from '@/lib/vaultSync'

export async function POST(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.DATA_MANAGEMENT_WRITE)
  if (auth instanceof Response) return auth

  try {
    const result = await syncLegacyVaultDocuments()

    await db.adminActivityLog.create({
      data: {
        adminId: auth.id,
        adminEmail: auth.email,
        action: 'VAULT_LEGACY_SYNC',
        entityType: 'VaultDocument',
        entityId: 'sync',
        summary: `Synced legacy documents: ${result.syncedAgentDocs} agent doc(s), ${result.syncedProjectDocs} project doc(s)`,
      },
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error syncing legacy vault documents:', error)
    return NextResponse.json({ error: 'Failed to sync legacy documents' }, { status: 500 })
  }
}
