import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { sendConsentWithdrawalVerification } from '@/lib/email'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address.' },
        { status: 400 }
      )
    }

    const matchingEnquiries = await db.enquiry.findMany({
      where: {
        email: { equals: email, mode: 'insensitive' },
        status: { not: 'CONSENT_WITHDRAWN' },
      },
      select: { id: true },
    })

    if (matchingEnquiries.length > 0) {
      const origin = request.headers.get('origin') || request.nextUrl.origin
      await sendConsentWithdrawalVerification(email, origin)
    }

    return NextResponse.json({
      success: true,
      message:
        'If an active enquiry record exists for this email address, a secure consent withdrawal link has been sent to your inbox.',
    })
  } catch (error) {
    console.error('[CONSENT_REQUEST_ERROR]', error)
    return NextResponse.json(
      { success: false, error: 'Failed to process consent withdrawal request.' },
      { status: 500 }
    )
  }
}
