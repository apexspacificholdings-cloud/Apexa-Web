import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { encryptVaultCredential } from '@/lib/vaultCrypto'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const { token, newPassword } = body

    if (!token || typeof token !== 'string') {
      return NextResponse.json({ success: false, error: 'Reset token is required.' }, { status: 400 })
    }

    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      return NextResponse.json(
        { success: false, error: 'New password must be at least 8 characters long.' },
        { status: 400 }
      )
    }

    const agent = await db.agent.findFirst({
      where: {
        resetPasswordToken: token,
        resetPasswordExpires: {
          gt: new Date(),
        },
      },
    })

    if (!agent) {
      return NextResponse.json(
        { success: false, error: 'The password reset link is invalid or has expired. Please request a new link.' },
        { status: 400 }
      )
    }

    const newHash = await bcrypt.hash(newPassword, 10)
    const vaultPayload = encryptVaultCredential(newPassword)
    const now = new Date()

    await db.agent.update({
      where: { id: agent.id },
      data: {
        passwordHash: newHash,
        tempPassword: null,
        encryptedCredential: vaultPayload.encryptedCredential,
        credentialIv: vaultPayload.credentialIv,
        credentialTag: vaultPayload.credentialTag,
        credentialUpdatedAt: now,
        passwordUpdatedAt: now,
        resetPasswordToken: null,
        resetPasswordExpires: null,
      },
    })

    return NextResponse.json({
      success: true,
      message: 'Your password has been successfully reset. You may now sign in with your new credentials.',
    })
  } catch (err: any) {
    console.error('Error in reset-password route:', err)
    return NextResponse.json({ success: false, error: 'Failed to reset password.' }, { status: 500 })
  }
}
