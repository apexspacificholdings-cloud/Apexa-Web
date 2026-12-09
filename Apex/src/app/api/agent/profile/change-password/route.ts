import { NextRequest, NextResponse } from 'next/server'
import { requireAgent } from '@/lib/agent/agentAuth'
import { db } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { encryptVaultCredential } from '@/lib/vaultCrypto'

export async function POST(request: NextRequest) {
  const agentOrRes = await requireAgent(request)
  if (agentOrRes instanceof Response) return agentOrRes

  const agentId = (agentOrRes as any).id

  try {
    const body = await request.json()
    const { currentPassword, newPassword } = body

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { success: false, error: 'Current password and new password are required.' },
        { status: 400 }
      )
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { success: false, error: 'New password must be at least 8 characters in length.' },
        { status: 400 }
      )
    }

    const agent = await db.agent.findUnique({
      where: { id: agentId },
      select: { id: true, passwordHash: true },
    })

    if (!agent) {
      return NextResponse.json({ success: false, error: 'Agent not found.' }, { status: 404 })
    }

    const isMatch = await bcrypt.compare(currentPassword, agent.passwordHash)
    if (!isMatch) {
      return NextResponse.json(
        { success: false, error: 'Current password provided is incorrect.' },
        { status: 401 }
      )
    }

    const newHash = await bcrypt.hash(newPassword, 10)
    const vaultPayload = encryptVaultCredential(newPassword)
    const now = new Date()

    await db.agent.update({
      where: { id: agentId },
      data: {
        passwordHash: newHash,
        tempPassword: null,
        encryptedCredential: vaultPayload.encryptedCredential,
        credentialIv: vaultPayload.credentialIv,
        credentialTag: vaultPayload.credentialTag,
        credentialUpdatedAt: now,
        passwordUpdatedAt: now,
      },
    })

    return NextResponse.json({
      success: true,
      message: 'Password changed successfully. Your credentials have been updated.',
      passwordUpdatedAt: now.toISOString(),
    })
  } catch (err: any) {
    console.error('Error in change-password route:', err)
    return NextResponse.json({ success: false, error: 'Failed to update password.' }, { status: 500 })
  }
}
