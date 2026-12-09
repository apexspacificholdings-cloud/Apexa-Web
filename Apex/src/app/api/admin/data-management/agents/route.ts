import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'

export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.DATA_MANAGEMENT_READ)
  if (auth instanceof Response) return auth

  try {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q')?.trim()

    const agents = await db.agent.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              { agentCode: { contains: q, mode: 'insensitive' } },
              { agencyName: { contains: q, mode: 'insensitive' } },
            ],
          }
        : undefined,
      select: {
        id: true,
        agentCode: true,
        name: true,
        email: true,
        phone: true,
        agencyName: true,
        verificationStatus: true,
        encryptedCredential: true,
        tempPassword: true,
        credentialUpdatedAt: true,
        passwordUpdatedAt: true,
        _count: {
          select: {
            vaultDocuments: {
              where: { isArchived: false },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    const sanitized = agents.map((a) => ({
      id: a.id,
      agentCode: a.agentCode,
      name: a.name,
      email: a.email,
      phone: a.phone,
      agencyName: a.agencyName,
      verificationStatus: a.verificationStatus,
      hasVaultCredential: Boolean(a.encryptedCredential || a.tempPassword),
      credentialUpdatedAt: a.credentialUpdatedAt || a.passwordUpdatedAt,
      passwordUpdatedAt: a.passwordUpdatedAt,
      documentCount: a._count.vaultDocuments,
    }))

    return NextResponse.json(sanitized)
  } catch (error) {
    console.error('Error fetching agent vault list:', error)
    return NextResponse.json({ error: 'Failed to fetch agent vault list' }, { status: 500 })
  }
}
