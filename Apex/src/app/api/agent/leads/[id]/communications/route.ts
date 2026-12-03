import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requireVerifiedAgentLead } from '@/lib/agent/agentLeadAuth'
import { sendEnquiryReply } from '@/lib/email'
import { CommunicationChannel, CommunicationDirection } from '@prisma/client'

export const dynamic = 'force-dynamic'

const communicationSchema = z.object({
  channel: z.nativeEnum(CommunicationChannel).default(CommunicationChannel.CALL),
  direction: z.nativeEnum(CommunicationDirection).default(CommunicationDirection.OUTBOUND),
  summary: z.string().trim().min(2, 'Interaction summary is required.'),
  outcome: z.string().trim().optional().nullable(),
  isInternalNote: z.boolean().optional().default(false),
  sendEmail: z.boolean().optional().default(false),
  emailSubject: z.string().trim().optional(),
})

/**
 * POST /api/agent/leads/[id]/communications
 * Records a chronological buyer interaction (Call, WhatsApp, Email, Meeting, Other)
 * or private internal note, optionally dispatches email via existing sendEnquiryReply,
 * and sets Lead.firstContactedAt on first outbound customer interaction.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const ctx = await requireVerifiedAgentLead(request, id)
  if (ctx instanceof NextResponse) return ctx

  const { agent, lead } = ctx

  try {
    const rawBody = await request.json()
    const parsed = communicationSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid communication payload.' },
        { status: 400 }
      )
    }

    const data = parsed.data
    let emailSent = false
    let emailError: string | null = null

    if (data.sendEmail && !data.isInternalNote) {
      if (!lead.email) {
        return NextResponse.json(
          { success: false, error: 'Cannot send email: this lead has no email address on file.' },
          { status: 400 }
        )
      }
      const subject =
        data.emailSubject?.trim() || `Apex Pacific Holdings — Property Advisory [${lead.leadRef}]`
      const emailRes = await sendEnquiryReply({
        to: lead.email,
        subject,
        message: data.summary,
        enquiryRef: lead.leadRef,
        adminName: `${agent.name} (${agent.agentCode})`,
        adminEmail: agent.email,
      })
      emailSent = emailRes.success
      if (!emailRes.success) {
        emailError = emailRes.error || 'Email transport failed'
      }
    }

    const communication = await db.$transaction(async (tx) => {
      const created = await tx.leadCommunication.create({
        data: {
          leadId: lead.id,
          agentId: agent.id,
          channel: data.sendEmail && !data.isInternalNote ? CommunicationChannel.EMAIL : data.channel,
          direction: data.direction,
          summary: data.summary,
          outcome: data.outcome?.trim() || null,
          isInternalNote: data.isInternalNote,
        },
        include: {
          agent: { select: { id: true, name: true, agentCode: true } },
        },
      })

      if (!data.isInternalNote && data.direction === CommunicationDirection.OUTBOUND && !lead.firstContactedAt) {
        await tx.lead.update({
          where: { id: lead.id },
          data: { firstContactedAt: new Date() },
        })
      }

      return created
    })

    return NextResponse.json(
      {
        success: true,
        communication,
        emailSent,
        emailError,
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('Error recording agent lead communication:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to record communication.' },
      { status: 500 }
    )
  }
}
