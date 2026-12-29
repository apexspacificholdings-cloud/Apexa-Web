import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { AiError, toResponse } from '@/lib/ai/errors'
import { checkRateLimit } from '@/lib/ai/rateLimit'
import { sendChatTranscriptEmail } from '@/lib/email'
import {
  getClientChatSessionIdFromRequest,
  getClientIp,
} from '@/lib/ai/clientChatSession'

export const dynamic = 'force-dynamic'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * POST /api/public/ai/transcript
 * Body: { email: string }
 * Sends the visitor's own Client AI chat transcript via SMTP.
 */
export async function POST(req: Request) {
  try {
    const ip = getClientIp(req)
    checkRateLimit(`public-chat-transcript:${ip}`, { limitPerMin: 3 })

    const sessionId = await getClientChatSessionIdFromRequest(req)
    if (!sessionId) {
      throw new AiError(404, 'No active conversation found to email.', {
        code: 'NO_SESSION',
      })
    }

    const body = await req.json().catch(() => ({}))
    const email = String(body?.email || '').trim().toLowerCase()
    if (!EMAIL_REGEX.test(email) || email.length > 180) {
      throw new AiError(400, 'Please enter a valid email address.', {
        code: 'INVALID_EMAIL',
      })
    }

    const session = await db.aiChatSession.findFirst({
      where: { id: sessionId, botScope: 'CLIENT' },
      select: {
        id: true,
        messages: {
          where: { role: { in: ['user', 'assistant'] } },
          orderBy: { createdAt: 'asc' },
          select: {
            role: true,
            content: true,
            metadata: true,
            createdAt: true,
          },
        },
      },
    })

    if (!session || session.messages.length === 0) {
      throw new AiError(404, 'No messages to send yet.', { code: 'EMPTY_CHAT' })
    }

    const sent = await sendChatTranscriptEmail({
      toEmail: email,
      messages: session.messages.map((m) => ({
        sender:
          (m.metadata as Record<string, unknown> | null)?.sender === 'HUMAN_ADMIN'
            ? 'HUMAN_ADMIN'
            : m.role === 'user'
              ? 'USER'
              : 'AI',
        content: m.content,
        createdAt: m.createdAt,
      })),
    })

    if (!sent) {
      throw new AiError(503, 'Email service is temporarily unavailable.', {
        code: 'SMTP_UNAVAILABLE',
      })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return toResponse(err)
  }
}
