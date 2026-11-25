import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyConsentToken, maskEmail } from '@/lib/consent-dpdp'
import {
  sendConsentWithdrawalConfirmation,
  sendAdminConsentWithdrawalNotice,
} from '@/lib/email'

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') || ''
  if (!token) {
    return NextResponse.json({ valid: false, error: 'Missing verification token.' }, { status: 400 })
  }

  const payload = await verifyConsentToken(token)
  if (!payload) {
    return NextResponse.json(
      { valid: false, error: 'This consent withdrawal link is invalid or has expired.' },
      { status: 400 }
    )
  }

  const activeRecords = await db.enquiry.findMany({
    where: {
      email: { equals: payload.email, mode: 'insensitive' },
      status: { not: 'CONSENT_WITHDRAWN' },
    },
    select: {
      enquiryRef: true,
      submittedAt: true,
      serviceInterest: true,
    },
    orderBy: { submittedAt: 'desc' },
  })

  return NextResponse.json({
    valid: true,
    maskedEmail: maskEmail(payload.email),
    enquiryRef: payload.enquiryRef || null,
    activeCount: activeRecords.length,
    records: activeRecords,
  })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const token = typeof body?.token === 'string' ? body.token.trim() : ''

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Verification token is required.' },
        { status: 400 }
      )
    }

    const payload = await verifyConsentToken(token)
    if (!payload) {
      return NextResponse.json(
        { success: false, error: 'This consent withdrawal link is invalid or has expired.' },
        { status: 400 }
      )
    }

    const originalEmail = payload.email
    const now = new Date()

    const matchingEnquiries = await db.enquiry.findMany({
      where: {
        email: { equals: originalEmail, mode: 'insensitive' },
        status: { not: 'CONSENT_WITHDRAWN' },
      },
      select: { id: true, enquiryRef: true, name: true, phone: true },
    })

    if (matchingEnquiries.length === 0) {
      return NextResponse.json({
        success: true,
        alreadyWithdrawn: true,
        withdrawnRefs: [],
        withdrawnAt: now.toISOString(),
        message: 'Your consent has already been withdrawn and no active personal data remains.',
      })
    }

    const withdrawnRefs = matchingEnquiries.map((e) => e.enquiryRef)
    const withdrawnDetails = matchingEnquiries.map((e) => ({
      enquiryRef: e.enquiryRef,
      name: e.name,
      phone: e.phone,
    }))

    // Atomically erase all PII from Enquiry records and log a DPDP audit note for Admin
    await db.$transaction(async (tx) => {
      for (const item of matchingEnquiries) {
        await tx.enquiry.update({
          where: { id: item.id },
          data: {
            name: 'Withdrawn (DPDP)',
            email: 'withdrawn@redacted.dpdp',
            phone: 'REDACTED',
            country: null,
            subject: 'Consent Withdrawn (DPDP Act, 2023)',
            message: '[Personal data permanently erased upon DPDP consent withdrawal]',
            ipAddress: null,
            status: 'CONSENT_WITHDRAWN',
            isRead: false, // Highlight in Admin Panel so Admin notices the withdrawal
            isClosed: true,
            closedAt: now,
          },
        })

        await tx.enquiryNote.create({
          data: {
            enquiryId: item.id,
            note: `[DPDP CONSENT WITHDRAWN] Client withdrew consent via verified self-service link at ${now.toISOString()}. All personal details (name, email, phone, message, country, IP address) have been permanently erased from the database.`,
          },
        })
      }
    })

    // Send final confirmation email to user (while originalEmail is in memory) + alert Admin
    await Promise.allSettled([
      sendConsentWithdrawalConfirmation(originalEmail, withdrawnRefs, now),
      sendAdminConsentWithdrawalNotice(withdrawnDetails, now),
    ])

    return NextResponse.json({
      success: true,
      alreadyWithdrawn: false,
      withdrawnRefs,
      withdrawnAt: now.toISOString(),
      message:
        'Your consent has been withdrawn and your personal details have been permanently erased from our database.',
    })
  } catch (error) {
    console.error('[CONSENT_WITHDRAW_ERROR]', error)
    return NextResponse.json(
      { success: false, error: 'Failed to process consent withdrawal.' },
      { status: 500 }
    )
  }
}
