import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { AiError, toResponse } from '@/lib/ai/errors'

export const dynamic = 'force-dynamic'

/**
 * POST /api/admin/apex-ai/chat/[sessionId]/reply
 * Body: { message: string }
 * Allows an authenticated Admin to reply directly to a Client AI chat session.
 * Automatically places the session in HUMAN mode so the AI stays silent until
 * the Admin clicks "Return to AI".
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    const admin = await requireAdminOnlyAiUser(req)
    const { sessionId } = await context.params
    const body = await req.json().catch(() => ({}))
    const message = String(body?.message || '').trim()

    if (!message) {
      throw new AiError(400, 'Reply message cannot be empty.', {
        code: 'EMPTY_MESSAGE',
      })
    }
    if (message.length > 2000) {
      throw new AiError(400, 'Reply message is too long (max 2000 chars).', {
        code: 'MESSAGE_TOO_LONG',
      })
    }

    const session = await db.aiChatSession.findUnique({
      where: { id: sessionId },
      select: { id: true, botScope: true },
    })

    if (!session) {
      throw new AiError(404, 'Chat session not found.', { code: 'NOT_FOUND' })
    }
    if (session.botScope !== 'CLIENT') {
      throw new AiError(400, 'Live human replies are supported only on CLIENT chats.', {
        code: 'INVALID_SCOPE',
      })
    }

    const msg = await db.aiChatMessage.create({
      data: {
        sessionId: session.id,
        role: 'assistant',
        content: message,
        metadata: {
          sender: 'HUMAN_ADMIN',
          adminId: admin.id,
          adminName: admin.name || admin.email,
        },
      },
      select: {
        id: true,
        role: true,
        content: true,
        metadata: true,
        createdAt: true,
      },
    })

    await db.aiChatSession.update({
      where: { id: session.id },
      data: {
        mode: 'HUMAN',
        needsHumanAt: null,
        handoffReason: 'ADMIN_TAKEOVER',
        updatedAt: new Date(),
      },
    })

    return NextResponse.json({
      success: true,
      mode: 'HUMAN',
      message: msg,
    })
  } catch (err) {
    return toResponse(err)
  }
}
