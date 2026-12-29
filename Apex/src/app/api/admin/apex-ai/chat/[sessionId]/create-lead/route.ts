import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { AiError, toResponse } from '@/lib/ai/errors'

export const dynamic = 'force-dynamic'

function generateLeadRef(): string {
  return `LEAD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`
}

/**
 * POST /api/admin/apex-ai/chat/[sessionId]/create-lead
 * Converts a verified Client AI chat contact into a CRM Lead (deduped by phone)
 * and links AiChatSession.leadId so Admin can assign it to any agent.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    await requireAdminOnlyAiUser(req)
    const { sessionId } = await context.params

    const session = await db.aiChatSession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        botScope: true,
        leadId: true,
        messages: {
          where: { role: 'system' },
          orderBy: { createdAt: 'desc' },
          select: { metadata: true },
        },
      },
    })

    if (!session || session.botScope !== 'CLIENT') {
      throw new AiError(404, 'Client chat session not found.', { code: 'NOT_FOUND' })
    }

    if (session.leadId) {
      return NextResponse.json({
        success: true,
        leadId: session.leadId,
        alreadyLinked: true,
      })
    }

    const contactMeta = session.messages
      .map((m) => (m.metadata as Record<string, unknown> | null) || null)
      .find((m) => m?.advisorFormState === 'SUBMITTED' && m?.contactPhone)

    const name = String(contactMeta?.contactName || '').trim()
    const phone = String(contactMeta?.contactPhone || '').trim()
    const email = contactMeta?.contactEmail
      ? String(contactMeta.contactEmail).trim().toLowerCase()
      : null

    if (!name || !phone) {
      throw new AiError(
        400,
        'This visitor has not submitted their name and phone number yet.',
        { code: 'NO_CONTACT_INFO' }
      )
    }

    const digits = phone.replace(/[^\d]/g, '')
    const tail = digits.slice(-8)

    let lead = await db.lead.findFirst({
      where: {
        isDeleted: false,
        phone: { contains: tail },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, leadRef: true, name: true, phone: true },
    })

    if (!lead) {
      lead = await db.lead.create({
        data: {
          leadRef: generateLeadRef(),
          name,
          phone,
          email,
          status: 'NEW',
          source: 'WEBSITE_CONTACT',
          notes: `Verified and added from Client AI chat session (${session.id}).`,
        },
        select: { id: true, leadRef: true, name: true, phone: true },
      })
    }

    await db.aiChatSession.update({
      where: { id: session.id },
      data: { leadId: lead.id },
    })

    return NextResponse.json({
      success: true,
      leadId: lead.id,
      leadRef: lead.leadRef,
    })
  } catch (err) {
    return toResponse(err)
  }
}
