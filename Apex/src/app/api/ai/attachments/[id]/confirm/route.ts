import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getAdminFromRequest } from '@/lib/auth'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { AiError, toResponse } from '@/lib/ai/errors'
import {
  MAX_ABSOLUTE_ATTACHMENT_BYTES,
  validateUploadedBuffer,
} from '@/lib/ai/fileValidation'
import {
  AI_STAGING_PREFIX,
  assertKeyHasPrefix,
  buildVerifiedKey,
  copyPrivateR2Object,
  deletePrivateR2Object,
  headR2Object,
  readR2ObjectBounded,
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

async function rejectAndCleanup(attachmentId: string, stagingKey: string): Promise<void> {
  await Promise.allSettled([
    deletePrivateR2Object(stagingKey),
    db.aiChatAttachment.update({
      where: { id: attachmentId },
      data: {
        status: 'REJECTED',
        stagingKey: null,
      },
    }),
  ])
}

/**
 * POST /api/ai/attachments/[id]/confirm
 *
 * Authoritative server-side verification gate after direct browser PUT to R2 staging:
 * 1. Verifies ownership strictly against server session cookies.
 * 2. Checks ACTUAL object size via HeadObjectCommand (does not trust client hints).
 * 3. Streams bytes with bounded reader (readR2ObjectBounded).
 * 4. Runs magic-byte + structural validation (sharp / pdf-parse / yauzl / UTF-8).
 * 5. Copies verified object to server-controlled ai-verified/ key.
 * 6. Deletes ai-staging/ key immediately so the original presigned PUT URL cannot overwrite verified data.
 */
export async function POST(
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
    })

    if (!attachment) {
      throw new AiError(404, 'Attachment not found.', { code: 'AI_ATTACHMENT_NOT_FOUND' })
    }

    // Strict ownership & scope check
    if (
      attachment.ownerRole !== caller.ownerRole ||
      attachment.ownerId !== caller.ownerId ||
      attachment.scope !== caller.scope
    ) {
      throw new AiError(403, 'Forbidden: You do not own this attachment.', {
        code: 'AI_ATTACHMENT_FORBIDDEN',
      })
    }

    // Idempotent return if already confirmed
    if (attachment.status === 'VERIFIED' || attachment.status === 'READY') {
      return NextResponse.json({
        success: true,
        attachmentId: attachment.id,
        status: attachment.status,
        fileName: attachment.fileName,
        detectedMime: attachment.detectedMime,
        sizeBytes: attachment.sizeBytes,
        sha256: attachment.sha256,
      })
    }

    if (attachment.status !== 'PENDING_UPLOAD' || !attachment.stagingKey) {
      throw new AiError(409, `Attachment cannot be confirmed from status "${attachment.status}".`, {
        code: 'AI_ATTACHMENT_INVALID_STATE',
      })
    }

    const stagingKey = attachment.stagingKey
    const expectedStagingPrefix = `${AI_STAGING_PREFIX}/${caller.scope}/${caller.ownerRole}/${caller.ownerId}`
    assertKeyHasPrefix(stagingKey, expectedStagingPrefix)

    // 1. Check actual object existence & byte size in R2 (zero download)
    const head = await headR2Object(stagingKey)
    if (!head) {
      throw new AiError(400, 'Uploaded file was not found in staging storage.', {
        code: 'AI_ATTACHMENT_NOT_UPLOADED',
      })
    }

    if (head.contentLength <= 0) {
      await rejectAndCleanup(attachment.id, stagingKey)
      throw new AiError(400, 'Uploaded file is empty.', {
        code: 'AI_ATTACHMENT_EMPTY',
      })
    }

    if (head.contentLength > MAX_ABSOLUTE_ATTACHMENT_BYTES) {
      await rejectAndCleanup(attachment.id, stagingKey)
      throw new AiError(
        400,
        `Uploaded file exceeds maximum allowed size (${Math.round(MAX_ABSOLUTE_ATTACHMENT_BYTES / (1024 * 1024))} MB).`,
        { code: 'AI_ATTACHMENT_TOO_LARGE' }
      )
    }

    // 2. Bounded download & authoritative validation
    let validated
    try {
      const buffer = await readR2ObjectBounded(stagingKey, MAX_ABSOLUTE_ATTACHMENT_BYTES)
      validated = await validateUploadedBuffer({
        buffer,
        fileName: attachment.fileName,
      })
    } catch (validationErr) {
      await rejectAndCleanup(attachment.id, stagingKey)
      throw validationErr
    }

    // 3. Copy to server-controlled verified key inside R2 (client never gets PUT access here)
    const verifiedKey = buildVerifiedKey({
      scope: caller.scope,
      ownerRole: caller.ownerRole,
      ownerId: caller.ownerId,
      attachmentId: attachment.id,
      ext: validated.ext,
    })

    await copyPrivateR2Object({
      sourceKey: stagingKey,
      destKey: verifiedKey,
      contentType: validated.detectedMime,
    })

    // 4. Delete staging object immediately so the presigned PUT URL can never overwrite verified data
    await deletePrivateR2Object(stagingKey).catch((err) => {
      console.warn('[ai:attachments] Non-fatal staging delete warning:', stagingKey, err)
    })

    // 5. Persist verified metadata
    const updated = await db.aiChatAttachment.update({
      where: { id: attachment.id },
      data: {
        stagingKey: null,
        r2Key: verifiedKey,
        detectedMime: validated.detectedMime,
        sizeBytes: validated.sizeBytes,
        sha256: validated.sha256,
        status: 'VERIFIED',
      },
      select: {
        id: true,
        status: true,
        fileName: true,
        detectedMime: true,
        sizeBytes: true,
        sha256: true,
      },
    })

    return NextResponse.json({
      success: true,
      attachmentId: updated.id,
      status: updated.status,
      fileName: updated.fileName,
      detectedMime: updated.detectedMime,
      sizeBytes: updated.sizeBytes,
      sha256: updated.sha256,
    })
  } catch (err) {
    return toResponse(err)
  }
}
