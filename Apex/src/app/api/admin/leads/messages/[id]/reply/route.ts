import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { logAdminActivity } from '@/lib/activityLog'
import { sendEnquiryReply } from '@/lib/email'
import { sendWhatsAppMessage, isWhatsAppConfigured } from '@/lib/whatsapp'
import { SlidingWindowRateLimiter } from '@/lib/rateLimit'
import { LeadStatus, MessageWorkflowStatus } from '@prisma/client'

const replyBurstLimiter = new SlidingWindowRateLimiter({
  maxRequests: 30,
  windowMs: 5 * 60 * 1000,
  maxKeys: 1000,
})

const replySchema = z.object({
  mode: z.enum(['EMAIL', 'WHATSAPP', 'LOG_COMMUNICATION', 'INTERNAL_NOTE']).default('EMAIL'),
  message: z.string().trim().min(2, 'Message text is required (minimum 2 characters).'),
  subject: z.string().trim().optional(),
  channel: z.enum(['EMAIL', 'WHATSAPP', 'CALL', 'MEETING']).optional(),
  direction: z.enum(['OUTBOUND', 'INBOUND']).optional(),
  nextMessageStatus: z.nativeEnum(MessageWorkflowStatus).optional(),
  idempotencyKey: z.string().trim().optional(),
})

/**
 * POST /api/admin/leads/messages/[id]/reply
 * Sends an email/WhatsApp reply, logs offline communication, or adds an internal note,
 * and synchronizes Enquiry.messageStatus + Lead.status.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_REPLY)
  if (auth instanceof Response) return auth

  const rate = replyBurstLimiter.check(auth.id)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many reply requests. Please wait a moment before sending again.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    )
  }

  try {
    const { id } = await params
    const enquiry = await db.enquiry.findUnique({
      where: { id },
      select: {
        id: true,
        enquiryRef: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        messageStatus: true,
        leadId: true,
        readAt: true,
      },
    })

    if (!enquiry) {
      return NextResponse.json({ error: 'Lead message not found.' }, { status: 404 })
    }

    const rawBody = await request.json()
    const parsed = replySchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid reply payload.' },
        { status: 400 }
      )
    }

    const { mode, message, subject, channel, direction, nextMessageStatus, idempotencyKey } = parsed.data

    // Internal note does not dispatch external communication
    if (mode === 'INTERNAL_NOTE') {
      const note = await db.enquiryNote.create({
        data: {
          enquiryId: id,
          authorId: auth.id,
          note: message,
        },
        include: {
          author: { select: { id: true, name: true, email: true } },
        },
      })

      await logAdminActivity({
        adminId: auth.id,
        adminEmail: auth.email,
        action: 'ADD_LEAD_MESSAGE_NOTE',
        entityType: 'ENQUIRY',
        entityId: id,
        summary: `Added internal note on ${enquiry.enquiryRef}`,
      })

      return NextResponse.json({ ok: true, mode, note }, { status: 201 })
    }

    if (enquiry.status?.toUpperCase() === 'CONSENT_WITHDRAWN') {
      return NextResponse.json(
        { error: 'Consent has been withdrawn under the DPDP Act. Outbound communication is disabled.' },
        { status: 403 }
      )
    }

    if (idempotencyKey) {
      const existingReply = await db.enquiryReply.findUnique({
        where: { idempotencyKey },
        include: { sender: { select: { id: true, name: true, email: true } } },
      })
      if (existingReply) {
        return NextResponse.json({ ok: true, idempotent: true, reply: existingReply }, { status: 200 })
      }
    }

    const replySubject =
      subject && subject.length > 0
        ? subject
        : `Re: Enquiry [${enquiry.enquiryRef}] — Apex Pacific Holdings`

    let deliveryStatus = 'SENT'
    let externalMessageId: string | null = null
    let failureReason: string | null = null
    const resolvedChannel = channel || (mode === 'WHATSAPP' ? 'WHATSAPP' : 'EMAIL')
    const resolvedDirection = direction || 'OUTBOUND'
    const recipient = resolvedChannel === 'EMAIL' ? enquiry.email : enquiry.phone

    if (mode === 'EMAIL') {
      const emailResult = await sendEnquiryReply({
        to: enquiry.email,
        subject: replySubject,
        message,
        enquiryRef: enquiry.enquiryRef,
        adminName: auth.name || 'Private Client Advisory',
        adminEmail: auth.email,
      })
      if (emailResult.success) {
        deliveryStatus = 'SENT'
        externalMessageId = emailResult.messageId || null
      } else {
        deliveryStatus = 'FAILED'
        failureReason = emailResult.error || 'SMTP transmission failure'
      }
    } else if (mode === 'WHATSAPP') {
      if (!isWhatsAppConfigured()) {
        return NextResponse.json(
          { error: 'WhatsApp Business Platform is not configured.', providerConfigured: false },
          { status: 400 }
        )
      }
      const waResult = await sendWhatsAppMessage({
        to: enquiry.phone,
        message,
        enquiryRef: enquiry.enquiryRef,
      })
      if (waResult.success) {
        deliveryStatus = 'SENT'
        externalMessageId = waResult.externalMessageId || null
      } else {
        deliveryStatus = 'FAILED'
        failureReason = waResult.error || 'WhatsApp dispatch failure'
      }
    } else if (mode === 'LOG_COMMUNICATION') {
      deliveryStatus = resolvedDirection === 'INBOUND' ? 'DELIVERED' : 'SENT'
    }

    const targetMessageStatus =
      nextMessageStatus ||
      (resolvedDirection === 'INBOUND'
        ? MessageWorkflowStatus.IN_PROGRESS
        : mode === 'LOG_COMMUNICATION'
          ? MessageWorkflowStatus.ALREADY_CONTACTED
          : MessageWorkflowStatus.AWAITING_RESPONSE)

    const { reply, updatedEnquiry } = await db.$transaction(async (tx) => {
      const createdReply = await tx.enquiryReply.create({
        data: {
          enquiryId: id,
          senderId: auth.id,
          senderEmail: auth.email,
          recipient,
          channel: resolvedChannel,
          direction: resolvedDirection,
          deliveryStatus,
          idempotencyKey: idempotencyKey || null,
          externalMessageId,
          subject: replySubject,
          body: message,
          failureReason,
        },
        include: {
          sender: { select: { id: true, name: true, email: true } },
        },
      })

      const updatedEnq = await tx.enquiry.update({
        where: { id },
        data: {
          isRead: true,
          readAt: enquiry.readAt || new Date(),
          messageStatus: targetMessageStatus,
          status: targetMessageStatus === MessageWorkflowStatus.RESOLVED ? 'CLOSED' : 'IN_PROGRESS',
          isClosed: targetMessageStatus === MessageWorkflowStatus.RESOLVED,
        },
      })

      if (enquiry.leadId) {
        await tx.lead.updateMany({
          where: {
            id: enquiry.leadId,
            status: LeadStatus.NEW,
          },
          data: { status: LeadStatus.IN_PROGRESS },
        })
      }

      return { reply: createdReply, updatedEnquiry: updatedEnq }
    })

    await logAdminActivity({
      adminId: auth.id,
      adminEmail: auth.email,
      action: mode === 'LOG_COMMUNICATION' ? 'LOG_LEAD_COMMUNICATION' : 'REPLY_LEAD_MESSAGE',
      entityType: 'ENQUIRY',
      entityId: id,
      summary: `${mode} (${resolvedChannel}) on ${enquiry.enquiryRef} -> ${targetMessageStatus}`,
    })

    return NextResponse.json(
      { ok: true, mode, reply, message: updatedEnquiry },
      { status: 201 }
    )
  } catch (error) {
    console.error('Error processing lead message reply:', error)
    return NextResponse.json({ error: 'Failed to process reply.' }, { status: 500 })
  }
}
