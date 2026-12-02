import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { sendEnquiryNotification, sendEnquiryConfirmation } from '@/lib/email'
import { isAgentMandateEnquiry, upsertLeadFromEnquiry } from '@/lib/leads'
import { MessageWorkflowStatus } from '@prisma/client'

// Simple in-memory rate limiting map (IP -> timestamps[])
const rateLimitMap = new Map<string, number[]>()

const ALLOWED_SERVICES = [
  'Luxury Villas',
  'Commercial Properties',
  'Sky Residences',
  'Waterfront Residences',
  'General Enquiry',
]

export async function POST(request: Request) {
  try {
    // 1. IP rate limiting (max 10 requests per 10 minutes per IP)
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'anonymous'
    const now = Date.now()
    const windowMs = 10 * 60 * 1000
    const timestamps = (rateLimitMap.get(ip) || []).filter((t) => now - t < windowMs)
    if (timestamps.length >= 10) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Please try again later.' },
        { status: 429 }
      )
    }
    timestamps.push(now)
    rateLimitMap.set(ip, timestamps)

    // 2. Parse body
    const body = await request.json()
    const {
      name,
      phone,
      email,
      country,
      subject,
      source = 'WEBSITE_CONTACT',
      service,
      message,
      consent,
      propertyId,
      honeypot, // Spam honeypot
    } = body

    // 3. Honeypot check
    if (honeypot) {
      return NextResponse.json({ success: true, message: 'Enquiry received' }, { status: 200 })
    }

    // 4. Validate Full Name
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid full name (minimum 2 characters).' },
        { status: 400 }
      )
    }

    // 5. Validate Email Address
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!email || typeof email !== 'string' || !emailRegex.test(email.trim())) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address.' },
        { status: 400 }
      )
    }

    // 6. Validate Phone (E.164 format)
    const phoneRegex = /^\+[1-9]\d{6,14}$/
    if (!phone || typeof phone !== 'string' || !phoneRegex.test(phone.replace(/[\s-]/g, ''))) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid international phone number with country code.' },
        { status: 400 }
      )
    }

    // 7. Validate Service Interest (allow flexible or default to General Enquiry if not passed)
    const selectedService = service && ALLOWED_SERVICES.includes(service) ? service : 'General Enquiry'

    // 8. Validate DPDP Consent
    if (consent !== true) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Consent to process your enquiry is required in accordance with privacy and data protection standards.',
        },
        { status: 400 }
      )
    }

    // 9. Generate secure enquiry ID
    const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    const randomSuffix = Math.random().toString(36).substring(2, 7).toUpperCase()
    const enquiryId = `APX-${datePrefix}-${randomSuffix}`

    // 10. Verify optional propertyId if passed
    let validPropertyId: string | null = null
    let targetPropertyName: string | null = null
    if (propertyId && typeof propertyId === 'string') {
      const existingProp = await db.property.findFirst({
        where: { OR: [{ id: propertyId }, { slug: propertyId }] },
        select: { id: true, name: true },
      })
      if (existingProp) {
        validPropertyId = existingProp.id
        targetPropertyName = existingProp.name
      }
    }

    // 11. Store in Database (atomically link/create buyer Lead unless this is an agent listing mandate)
    const isAgentMandate = isAgentMandateEnquiry({
      source: typeof source === 'string' ? source : null,
      subject: typeof subject === 'string' ? subject : null,
      message: typeof message === 'string' ? message : null,
    })

    const savedEnquiry = await db.$transaction(async (tx) => {
      let linkedLeadId: string | null = null

      if (!isAgentMandate) {
        const { lead } = await upsertLeadFromEnquiry(tx, {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          country: country && typeof country === 'string' ? country.trim() : null,
          source: typeof source === 'string' ? source.trim() : 'WEBSITE_CONTACT',
          propertyId: validPropertyId,
        })
        linkedLeadId = lead.id
      }

      return tx.enquiry.create({
        data: {
          enquiryRef: enquiryId,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          country: country && typeof country === 'string' ? country.trim() : null,
          subject: subject && typeof subject === 'string' ? subject.trim() : null,
          source: typeof source === 'string' ? source.trim() : 'WEBSITE_CONTACT',
          serviceInterest: selectedService,
          message: message && typeof message === 'string' ? message.trim() : null,
          propertyId: validPropertyId,
          leadId: linkedLeadId,
          status: 'NEW',
          messageStatus: MessageWorkflowStatus.NEW_INTEREST,
          isRead: false,
          ipAddress: ip,
        },
      })
    })

    // 12. Non-blocking email dispatch (never fails API response if email transport fails)
    sendEnquiryNotification({
      enquiryRef: savedEnquiry.enquiryRef,
      name: savedEnquiry.name,
      email: savedEnquiry.email,
      phone: savedEnquiry.phone,
      serviceInterest: savedEnquiry.serviceInterest,
      message: savedEnquiry.message,
      propertyId: savedEnquiry.propertyId,
      propertyName: targetPropertyName,
      submittedAt: savedEnquiry.submittedAt,
      ipAddress: ip,
    }).catch((err) => {
      console.error('[EMAIL_NOTIFY_ERROR]', savedEnquiry.enquiryRef, err)
    })

    const requestOrigin = request.headers.get('origin') || new URL(request.url).origin
    sendEnquiryConfirmation(savedEnquiry.email, savedEnquiry.enquiryRef, savedEnquiry.name, requestOrigin).catch(
      (err) => {
        console.error('[EMAIL_CONFIRM_ERROR]', savedEnquiry.enquiryRef, err)
      }
    )

    return NextResponse.json(
      {
        success: true,
        message: 'Thank you for your enquiry. Our team will be in touch.',
        enquiryId,
        enquiryRef: enquiryId,
        submittedAt: savedEnquiry.submittedAt.toISOString(),
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('[ENQUIRY_ERROR]', error)
    return NextResponse.json(
      { success: false, error: 'Unable to process enquiry. Please try again.' },
      { status: 500 }
    )
  }
}
