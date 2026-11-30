import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { sendAgentPasswordResetEmail } from '@/lib/email'
import crypto from 'crypto'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''

    if (!email) {
      return NextResponse.json({ success: false, error: 'Email address is required.' }, { status: 400 })
    }

    const agent = await db.agent.findFirst({
      where: {
        OR: [
          { email: { equals: email, mode: 'insensitive' } },
          { agentCode: { equals: email.toUpperCase(), mode: 'insensitive' } },
        ],
      },
    })

    // Security best practice: don't reveal if user does not exist
    if (!agent) {
      return NextResponse.json({
        success: true,
        message: 'If an account exists with this email or agent ID, a secure password reset link has been dispatched.',
      })
    }

    const token = crypto.randomBytes(32).toString('hex')
    const expires = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

    await db.agent.update({
      where: { id: agent.id },
      data: {
        resetPasswordToken: token,
        resetPasswordExpires: expires,
      },
    })

    // Send reset email asynchronously
    sendAgentPasswordResetEmail({
      agentName: agent.name,
      agentEmail: agent.email,
      agentCode: agent.agentCode,
      resetToken: token,
    }).catch((err) => {
      console.error('Non-fatal: Failed to send password reset email:', err)
    })

    return NextResponse.json({
      success: true,
      message: 'If an account exists with this email or agent ID, a secure password reset link has been dispatched.',
    })
  } catch (err: any) {
    console.error('Error in forgot-password route:', err)
    return NextResponse.json({ success: false, error: 'Failed to process password reset request.' }, { status: 500 })
  }
}
