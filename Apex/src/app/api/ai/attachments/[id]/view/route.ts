import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getAdminFromRequest } from '@/lib/auth'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { AiError, toResponse } from '@/lib/ai/errors'
import {
  AI_VERIFIED_PREFIX,
  assertKeyHasPrefix,
  createPresignedPrivateGetUrl,
  type AiAttachmentScope,
  type AiOwnerRole,
} from '@/lib/ai/r2Attachments'

export const dynamic = 'force-dynamic'

async function resolveCaller(req: Request): Promise<{
  ownerRole: AiOwnerRole
  ownerId: string
  scope: AiAttachmentScope
}> {
  const [adminToken, agentToken] = await Promise.all([
    getAdminFromRequest(req),
    getAgentFromRequest(req),
  ])

  const preferAgent =
    req.headers.get('x-ai-portal') === 'agent' ||
    (req.headers.get('referer') || '').includes('/agent')

  if (preferAgent && agentToken) {
    if (agentToken.verificationStatus === 'SUSPENDED') {
      throw new AiError(403, 'Your agent account is currently suspended.', {
        code: 'AI_AGENT_SUSPENDED',
      })
    }
    return { ownerRole: 'AGENT', ownerId: agentToken.id, scope: 'AGENT' }
  }

  if (adminToken) {
    const admin = await requireAdminOnlyAiUser(req)
    return { ownerRole: 'ADMIN', ownerId: admin.id, scope: 'ADMIN' }
  }

  if (agentToken) {
    if (agentToken.verificationStatus === 'SUSPENDED') {
      throw new AiError(403, 'Your agent account is currently suspended.', {
        code: 'AI_AGENT_SUSPENDED',
      })
    }
    return { ownerRole: 'AGENT', ownerId: agentToken.id, scope: 'AGENT' }
  }

  throw new AiError(401, 'Unauthorized: Authentication required.', {
    code: 'AI_UNAUTHORIZED',
  })
}

/**
 * GET /api/ai/attachments/[id]/view
 *
 * Generates a short-lived (2 min) private signed GET URL for a verified attachment.
 * - Owner can view their own VERIFIED/READY attachment.
 * - Authorized Admin can view attachments for transcript audit/support.
 * - Cross-agent access is strictly rejected with 403 Forbidden.
 * - Never exposes permanent public CDN URLs or unverified staging files.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const caller = await resolveCaller(req)
    const { id } = await params

    if (!id || !id.trim()) {
      throw new AiError(400, 'Missing attachment ID.', { code: 'AI_INVALID_REQUEST' })
    }

    const attachment = await db.aiChatAttachment.findUnique({
      where: { id },
      select: {
        id: true,
        ownerRole: true,
        ownerId: true,
        scope: true,
        r2Key: true,
        fileName: true,
        detectedMime: true,
        sizeBytes: true,
        status: true,
        expiresAt: true,
      },
    })

    if (!attachment) {
      throw new AiError(404, 'Attachment not found.', { code: 'AI_ATTACHMENT_NOT_FOUND' })
    }

    const isOwner =
      attachment.ownerRole === caller.ownerRole &&
      attachment.ownerId === caller.ownerId &&
      attachment.scope === caller.scope

    if (!isOwner && caller.ownerRole !== 'ADMIN') {
      throw new AiError(403, 'Forbidden: You do not have access to this attachment.', {
        code: 'AI_ATTACHMENT_FORBIDDEN',
      })
    }

    if (attachment.status === 'EXPIRED' || attachment.expiresAt < new Date()) {
      throw new AiError(410, 'This temporary attachment has expired.', {
        code: 'AI_ATTACHMENT_EXPIRED',
      })
    }

    if (
      !attachment.r2Key ||
      (attachment.status !== 'VERIFIED' && attachment.status !== 'READY')
    ) {
      throw new AiError(409, 'Attachment has not been verified yet.', {
        code: 'AI_ATTACHMENT_NOT_VERIFIED',
      })
    }

    const expectedPrefix = `${AI_VERIFIED_PREFIX}/${attachment.scope}/${attachment.ownerRole}/${attachment.ownerId}`
    assertKeyHasPrefix(attachment.r2Key, expectedPrefix)

    const { url, expiresIn } = await createPresignedPrivateGetUrl({
      r2Key: attachment.r2Key,
      downloadFileName: attachment.fileName,
    })

    return NextResponse.json({
      success: true,
      attachmentId: attachment.id,
      fileName: attachment.fileName,
      detectedMime: attachment.detectedMime,
      sizeBytes: attachment.sizeBytes,
      url,
      expiresIn,
    })
  } catch (err) {
    return toResponse(err)
  }
}
