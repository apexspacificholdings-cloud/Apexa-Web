import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { AiError, toResponse } from '@/lib/ai/errors'

export const dynamic = 'force-dynamic'

/**
 * PATCH /api/admin/apex-ai/chat/[sessionId]/mode
 * Body: { mode: "AI" | "HUMAN" }
 * Toggles a Client chat session between human takeover and AI assistant mode.
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    await requireAdminOnlyAiUser(req)
    const { sessionId } = await context.params
    const body = await req.json().catch(() => ({}))
    const mode = String(body?.mode || '').trim().toUpperCase()

    if (mode !== 'AI' && mode !== 'HUMAN') {
      throw new AiError(400, 'Mode must be "AI" or "HUMAN".', {
        code: 'INVALID_MODE',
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
      throw new AiError(400, 'Mode switching is supported only on CLIENT chats.', {
        code: 'INVALID_SCOPE',
      })
    }

    await db.aiChatSession.update({
      where: { id: session.id },
      data:
        mode === 'AI'
          ? {
              mode: 'AI',
              needsHumanAt: null,
              handoffReason: null,
              updatedAt: new Date(),
            }
          : {
              mode: 'HUMAN',
              handoffReason: 'ADMIN_TAKEOVER',
              updatedAt: new Date(),
            },
    })

    return NextResponse.json({
      success: true,
      sessionId: session.id,
      mode,
    })
  } catch (err) {
    return toResponse(err)
  }
}
