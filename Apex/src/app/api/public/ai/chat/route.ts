import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { AiError, toResponse } from '@/lib/ai/errors'
import { checkRateLimit } from '@/lib/ai/rateLimit'
import { parseClientSignals, runScopedRagChat } from '@/lib/ai/ragEngine'
import { sendClientHandoffEmail } from '@/lib/email'
import {
  CLIENT_CHAT_COOKIE,
  attachClientSessionCookie,
  getClientChatSessionIdFromRequest,
  getClientIp,
} from '@/lib/ai/clientChatSession'

export const dynamic = 'force-dynamic'

const MAX_PUBLIC_USER_MESSAGES = 40
const PUBLIC_RATE_LIMIT_PER_MIN = 8
const HANDOFF_FALLBACK_REPLY =
  "I'd be happy to connect you with our advisory team so they can verify those exact details for you. Feel free to ask me anything else about our portfolio in the meantime."

type AdvisorFormState = 'NOT_OFFERED' | 'OFFERED' | 'DISMISSED' | 'SUBMITTED'

function deriveAdvisorFormState(
  messages: Array<{ role: string; metadata: unknown }>,
  hasLead: boolean
): AdvisorFormState {
  if (hasLead) return 'SUBMITTED'
  let state: AdvisorFormState = 'NOT_OFFERED'
  for (const m of messages) {
    const meta = (m.metadata as Record<string, unknown> | null) || null
    const s = meta?.advisorFormState
    if (s === 'SUBMITTED') return 'SUBMITTED'
    if (s === 'DISMISSED') state = 'DISMISSED'
    else if (s === 'OFFERED' && state !== 'DISMISSED') state = 'OFFERED'
  }
  return state
}

function formatPublicMessages(
  messages: Array<{
    id: string
    role: string
    content: string
    metadata: unknown
    createdAt: Date
  }>
) {
  return messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      sender:
        (m.metadata as Record<string, unknown> | null)?.sender === 'HUMAN_ADMIN'
          ? 'HUMAN_ADMIN'
          : m.role === 'user'
            ? 'USER'
            : 'AI',
      createdAt: m.createdAt,
    }))
}

/**
 * GET /api/public/ai/chat
 * Returns the visitor's own Client AI chat session (verified by signed HTTP-only cookie)
 * including live advisorFormState and HUMAN_ADMIN replies.
 */
export async function GET(req: Request) {
  try {
    const sessionId = await getClientChatSessionIdFromRequest(req)
    if (!sessionId) {
      return NextResponse.json({
        success: true,
        session: null,
        messages: [],
      })
    }

    const session = await db.aiChatSession.findFirst({
      where: { id: sessionId, botScope: 'CLIENT' },
      select: {
        id: true,
        mode: true,
        needsHumanAt: true,
        leadId: true,
        updatedAt: true,
        messages: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            role: true,
            content: true,
            metadata: true,
            createdAt: true,
          },
        },
      },
    })

    if (!session) {
      return NextResponse.json({
        success: true,
        session: null,
        messages: [],
      })
    }

    const hasLead = Boolean(session.leadId)
    const advisorFormState = deriveAdvisorFormState(session.messages, hasLead)

    return NextResponse.json({
      success: true,
      session: {
        id: session.id,
        mode: session.mode,
        needsHumanAt: session.needsHumanAt,
        hasLead,
        advisorFormState,
        offerAdvisorForm: advisorFormState === 'OFFERED' && !hasLead,
      },
      messages: formatPublicMessages(session.messages),
    })
  } catch (err) {
    return toResponse(err)
  }
}

/**
 * PATCH /api/public/ai/chat
 * Body: { action: "DISMISS_ADVISOR_FORM" }
 * Persists that the visitor dismissed the inline advisor connection card so it is
 * never repeatedly forced back into the conversation.
 */
export async function PATCH(req: Request) {
  try {
    const sessionId = await getClientChatSessionIdFromRequest(req)
    if (!sessionId) {
      return NextResponse.json({ success: true, advisorFormState: 'DISMISSED' })
    }

    const body = await req.json().catch(() => ({}))
    if (body?.action !== 'DISMISS_ADVISOR_FORM') {
      throw new AiError(400, 'Invalid action.', { code: 'INVALID_ACTION' })
    }

    const session = await db.aiChatSession.findFirst({
      where: { id: sessionId, botScope: 'CLIENT' },
      select: { id: true },
    })

    if (session) {
      await db.aiChatMessage.create({
        data: {
          sessionId: session.id,
          role: 'system',
          content: 'Advisor connection card dismissed by visitor.',
          metadata: { advisorFormState: 'DISMISSED' },
        },
      })
    }

    return NextResponse.json({ success: true, advisorFormState: 'DISMISSED' })
  } catch (err) {
    return toResponse(err)
  }
}

/**
 * DELETE /api/public/ai/chat
 * Clears the visitor's active chat session cookie so they can start a new chat
 * while preserving the old session in DB/Admin history.
 */
export async function DELETE() {
  const res = NextResponse.json({ success: true })
  res.cookies.set(CLIENT_CHAT_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
  return res
}

/**
 * POST /api/public/ai/chat
 * Body: { message: string }
 * Public text-only Client RAG Concierge.
 * - Strictly isolated to kbScope = "CLIENT" using CLIENT_BOT_KEY + CLIENT_BOT_MODEL.
 * - Zero image/file attachments allowed.
 * - Uses conversation-aware state (advisorFormState + hasLead) so the AI behaves like
 *   a consultative real estate advisor instead of pushing a form on every turn.
 */
export async function POST(req: Request) {
  try {
    const ip = getClientIp(req)
    checkRateLimit(`public-client-chat:${ip}`, {
      limitPerMin: PUBLIC_RATE_LIMIT_PER_MIN,
    })

    const body = await req.json().catch(() => ({}))
    const message = String(body?.message || '').trim()

    if (!message) {
      throw new AiError(400, 'Please enter a message.', { code: 'EMPTY_MESSAGE' })
    }
    if (message.length > 1000) {
      throw new AiError(400, 'Message is too long (max 1000 characters).', {
        code: 'MESSAGE_TOO_LONG',
      })
    }

    const existingSessionId = await getClientChatSessionIdFromRequest(req)
    const session = existingSessionId
      ? await db.aiChatSession.findFirst({
          where: { id: existingSessionId, botScope: 'CLIENT' },
          select: {
            id: true,
            mode: true,
            leadId: true,
            needsHumanAt: true,
            messages: {
              orderBy: { createdAt: 'asc' },
              select: { role: true, metadata: true },
            },
          },
        })
      : null

    const hasLead = Boolean(session?.leadId)
    const prevFormState: AdvisorFormState = session
      ? deriveAdvisorFormState(session.messages, hasLead)
      : 'NOT_OFFERED'

    if (session) {
      const userCount = session.messages.filter((m) => m.role === 'user').length
      if (userCount >= MAX_PUBLIC_USER_MESSAGES) {
        throw new AiError(
          429,
          'You have reached the chat limit for this session. Please share your phone number so our advisor can continue assisting you.',
          { code: 'AI_SESSION_LIMIT' }
        )
      }
    }

    // If a human admin owns this conversation, save visitor message without calling the AI.
    if (session && session.mode === 'HUMAN') {
      const userMsg = await db.aiChatMessage.create({
        data: {
          sessionId: session.id,
          role: 'user',
          content: message,
        },
        select: { id: true, createdAt: true },
      })

      await db.aiChatSession.update({
        where: { id: session.id },
        data: {
          updatedAt: new Date(),
          ...(session.needsHumanAt ? {} : { needsHumanAt: new Date() }),
        },
      })

      const res = NextResponse.json({
        success: true,
        sessionId: session.id,
        mode: 'HUMAN',
        waitingForHuman: true,
        handoffTriggered: false,
        hasLead,
        advisorFormState: prevFormState,
        offerAdvisorForm: prevFormState === 'OFFERED' && !hasLead,
        reply: null,
        messageId: userMsg.id,
      })
      return attachClientSessionCookie(res, session.id)
    }

    // Inject lightweight conversation state into the system prompt
    const stateNote = [
      `Advisor Form State: ${prevFormState}`,
      `Contact Details Already Shared: ${hasLead ? 'YES' : 'NO'}`,
      `Previous Visitor Turns: ${session ? session.messages.filter((m) => m.role === 'user').length : 0}`,
      prevFormState === 'DISMISSED'
        ? 'IMPORTANT: The visitor dismissed the contact form earlier. Do NOT ask for their name/phone again and do NOT emit [[OFFER_ADVISOR]].'
        : prevFormState === 'SUBMITTED'
          ? 'IMPORTANT: Contact details are already saved. Do NOT ask for their name/phone again and do NOT emit [[OFFER_ADVISOR]].'
          : 'Only emit [[OFFER_ADVISOR]] once the visitor demonstrates real buying intent or asks for pricing/viewing/booking/callback.',
    ].join('\n')

    const result = await runScopedRagChat({
      scope: 'CLIENT',
      userId: null,
      userRole: 'PUBLIC',
      message,
      sessionId: session?.id ?? null,
      topK: 6,
      liveContext: stateNote,
      attachmentIds: undefined, // Strictly text-only on client side
    })

    const { cleanReply, shouldHandoff, shouldOfferAdvisor } = parseClientSignals(
      result.reply
    )
    const finalReply = shouldHandoff
      ? cleanReply || HANDOFF_FALLBACK_REPLY
      : cleanReply

    // Persist cleaned reply & optional advisorFormState update on latest assistant message
    const latestAssistant = await db.aiChatMessage.findFirst({
      where: { sessionId: result.sessionId, role: 'assistant' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, metadata: true },
    })

    let nextFormState: AdvisorFormState = prevFormState
    const allowOffer =
      !hasLead && prevFormState !== 'DISMISSED' && prevFormState !== 'SUBMITTED'
    const shouldShowForm = allowOffer && (shouldOfferAdvisor || shouldHandoff)
    if (shouldShowForm) {
      nextFormState = 'OFFERED'
    }

    if (latestAssistant && (finalReply !== result.reply || shouldShowForm)) {
      const existingMeta =
        (latestAssistant.metadata as Record<string, unknown> | null) || {}
      await db.aiChatMessage.update({
        where: { id: latestAssistant.id },
        data: {
          content: finalReply,
          ...(shouldShowForm
            ? { metadata: { ...existingMeta, advisorFormState: 'OFFERED' } }
            : {}),
        },
      })
    }

    let mode: 'AI' | 'HUMAN' = 'AI'
    if (shouldHandoff) {
      mode = 'HUMAN'
      const updated = await db.aiChatSession.update({
        where: { id: result.sessionId },
        data: {
          mode: 'HUMAN',
          needsHumanAt: new Date(),
          handoffReason: 'AI_HANDOFF',
        },
        select: { leadId: true },
      })

      let visitorName: string | null = null
      let visitorPhone: string | null = null
      if (updated.leadId) {
        const lead = await db.lead.findUnique({
          where: { id: updated.leadId },
          select: { name: true, phone: true },
        })
        visitorName = lead?.name ?? null
        visitorPhone = lead?.phone ?? null
      }

      // Non-fatal SMTP alert to ADMIN_EMAIL
      void sendClientHandoffEmail({
        sessionId: result.sessionId,
        visitorMessage: message,
        visitorName,
        visitorPhone,
        reason: 'AI_HANDOFF',
      })
    }

    const res = NextResponse.json({
      success: true,
      sessionId: result.sessionId,
      mode,
      waitingForHuman: mode === 'HUMAN',
      handoffTriggered: shouldHandoff,
      hasLead,
      advisorFormState: nextFormState,
      offerAdvisorForm: nextFormState === 'OFFERED' && !hasLead,
      reply: finalReply,
      sources: result.sources,
    })
    return attachClientSessionCookie(res, result.sessionId)
  } catch (err) {
    return toResponse(err)
  }
}
