import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { encryptVaultCredential } from '@/lib/vaultCrypto'

function getClientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || null
  return request.headers.get('x-real-ip')
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.VAULT_CREDENTIALS_REVEAL)
  if (auth instanceof Response) return auth

  try {
    const { id } = await context.params
    const body = await request.json().catch(() => ({}))
    const customPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : ''

    if (customPassword && customPassword.length < 8) {
      return NextResponse.json(
        { error: 'Custom password must be at least 8 characters.' },
        { status: 400 }
      )
    }

    const agent = await db.agent.findUnique({
      where: { id },
      select: { id: true, agentCode: true, name: true, email: true },
    })
    if (!agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
    }

    const newPlainPassword =
      customPassword || `Apex#${crypto.randomBytes(4).toString('hex').toUpperCase()}@26`

    const passwordHash = await bcrypt.hash(newPlainPassword, 10)
    const vaultPayload = encryptVaultCredential(newPlainPassword)
    const now = new Date()

    await db.agent.update({
      where: { id: agent.id },
      data: {
        passwordHash,
        tempPassword: null,
        encryptedCredential: vaultPayload.encryptedCredential,
        credentialIv: vaultPayload.credentialIv,
        credentialTag: vaultPayload.credentialTag,
        credentialUpdatedAt: now,
        passwordUpdatedAt: now,
      },
    })

    await db.adminActivityLog.create({
      data: {
        adminId: auth.id,
        adminEmail: auth.email,
        action: 'RESET_AGENT_CREDENTIAL',
        entityType: 'Agent',
        entityId: agent.id,
        summary: `Reset & encrypted vault credential for agent ${agent.name} (${agent.agentCode})`,
        metadata: { agentCode: agent.agentCode, agentEmail: agent.email },
        ipAddress: getClientIp(request),
      },
    })

    return NextResponse.json({
      agentId: agent.id,
      agentCode: agent.agentCode,
      name: agent.name,
      email: agent.email,
      password: newPlainPassword,
      credentialUpdatedAt: now.toISOString(),
    })
  } catch (error) {
    console.error('Error resetting agent credential:', error)
    return NextResponse.json({ error: 'Failed to reset agent credential' }, { status: 500 })
  }
}
