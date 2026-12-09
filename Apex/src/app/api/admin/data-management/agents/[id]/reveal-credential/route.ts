import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { decryptVaultCredential, encryptVaultCredential } from '@/lib/vaultCrypto'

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
    const adminPassword = typeof body.adminPassword === 'string' ? body.adminPassword : ''

    if (!adminPassword) {
      return NextResponse.json(
        { error: 'Admin password verification is required to reveal vault credentials.' },
        { status: 400 }
      )
    }

    // Step-up verification against the authenticated AdminUser's live passwordHash
    const adminRecord = await db.adminUser.findUnique({
      where: { id: auth.id },
      select: { id: true, passwordHash: true, isActive: true },
    })

    if (!adminRecord || !adminRecord.isActive) {
      return NextResponse.json({ error: 'Admin account is inactive.' }, { status: 403 })
    }

    const passwordValid = await bcrypt.compare(adminPassword, adminRecord.passwordHash)
    const ipAddress = getClientIp(request)

    if (!passwordValid) {
      await db.adminActivityLog.create({
        data: {
          adminId: auth.id,
          adminEmail: auth.email,
          action: 'VAULT_CREDENTIAL_REVEAL_FAILED',
          entityType: 'Agent',
          entityId: id,
          summary: `Failed step-up password verification while attempting to reveal credential for agent ${id}`,
          ipAddress,
        },
      })
      return NextResponse.json(
        { error: 'Incorrect admin password. Step-up verification failed.' },
        { status: 403 }
      )
    }

    const agent = await db.agent.findUnique({
      where: { id },
      select: {
        id: true,
        agentCode: true,
        name: true,
        email: true,
        encryptedCredential: true,
        credentialIv: true,
        credentialTag: true,
        tempPassword: true,
        credentialUpdatedAt: true,
        passwordUpdatedAt: true,
      },
    })

    if (!agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
    }

    let revealedPassword: string | null = null

    if (agent.encryptedCredential && agent.credentialIv && agent.credentialTag) {
      revealedPassword = decryptVaultCredential({
        encryptedCredential: agent.encryptedCredential,
        credentialIv: agent.credentialIv,
        credentialTag: agent.credentialTag,
      })
    } else if (agent.tempPassword) {
      // Upgrade legacy plaintext tempPassword into AES-256-GCM vault automatically
      revealedPassword = agent.tempPassword
      const encrypted = encryptVaultCredential(agent.tempPassword)
      await db.agent.update({
        where: { id: agent.id },
        data: {
          tempPassword: null,
          encryptedCredential: encrypted.encryptedCredential,
          credentialIv: encrypted.credentialIv,
          credentialTag: encrypted.credentialTag,
          credentialUpdatedAt: agent.passwordUpdatedAt || new Date(),
        },
      })
    }

    if (!revealedPassword) {
      return NextResponse.json(
        {
          error:
            'No vault credential is stored for this legacy agent yet. Use "Reset & Store Credential" to issue a new encrypted password.',
        },
        { status: 404 }
      )
    }

    await db.adminActivityLog.create({
      data: {
        adminId: auth.id,
        adminEmail: auth.email,
        action: 'REVEAL_AGENT_CREDENTIAL',
        entityType: 'Agent',
        entityId: agent.id,
        summary: `Revealed vault credentials for agent ${agent.name} (${agent.agentCode})`,
        metadata: { agentCode: agent.agentCode, agentEmail: agent.email },
        ipAddress,
      },
    })

    return NextResponse.json({
      agentId: agent.id,
      agentCode: agent.agentCode,
      name: agent.name,
      email: agent.email,
      password: revealedPassword,
      credentialUpdatedAt: agent.credentialUpdatedAt || agent.passwordUpdatedAt,
    })
  } catch (error) {
    console.error('Error revealing agent credential:', error)
    return NextResponse.json({ error: 'Failed to reveal agent credential' }, { status: 500 })
  }
}
