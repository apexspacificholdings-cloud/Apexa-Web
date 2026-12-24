import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { getAdminFromRequest } from '@/lib/auth'
import { getAgentFromRequest } from '@/lib/agent/agentAuth'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { AiError, toResponse } from '@/lib/ai/errors'
import { checkRateLimit } from '@/lib/ai/rateLimit'
import { validatePresignHint } from '@/lib/ai/fileValidation'
import {
  buildStagingKey,
  createPresignedStagingPutUrl,
  sanitizeAttachmentFileName,
  type AiAttachmentScope,
  type AiOwnerRole,
} from '@/lib/ai/r2Attachments'

export const dynamic = 'force-dynamic'

const presignSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().max(150).optional(),
  sizeBytes: z.number().int().positive(),
})

const DEFAULT_RETENTION_DAYS = 7

function getRetentionExpiryDate(): Date {
  const raw = Number(process.env.AI_ATTACHMENT_RETENTION_DAYS)
  const days = Number.isFinite(raw) && raw >= 1 && raw <= 90 ? Math.floor(raw) : DEFAULT_RETENTION_DAYS
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
}

/**
 * Resolves ownerRole, ownerId, and scope strictly from server-side session cookies.
 * Never trusts client-supplied scope or owner fields.
 * Preserves existing Agent Portal access rules (UNVERIFIED & PENDING_REVIEW allowed; SUSPENDED blocked).
 */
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
    return {
      ownerRole: 'AGENT',
      ownerId: agentToken.id,
      scope: 'AGENT',
    }
  }

  if (adminToken) {
    const admin = await requireAdminOnlyAiUser(req)
    return {
      ownerRole: 'ADMIN',
      ownerId: admin.id,
      scope: 'ADMIN',
    }
  }

  if (agentToken) {
    if (agentToken.verificationStatus === 'SUSPENDED') {
      throw new AiError(403, 'Your agent account is currently suspended.', {
        code: 'AI_AGENT_SUSPENDED',
      })
    }
    return {
      ownerRole: 'AGENT',
      ownerId: agentToken.id,
      scope: 'AGENT',
    }
  }

  throw new AiError(401, 'Unauthorized: Authentication required.', {
    code: 'AI_UNAUTHORIZED',
  })
}

/**
 * POST /api/ai/attachments/presign
 * Body: { fileName: string, mimeType?: string, sizeBytes: number }
 *
 * Returns a short-lived (5 min) presigned PUT URL pointing ONLY to the R2 staging prefix.
 * Creates an AiChatAttachment row in PENDING_UPLOAD status.
 */
export async function POST(req: Request) {
  try {
    const caller = await resolveCaller(req)

    checkRateLimit(`ai-upload:${caller.ownerRole}:${caller.ownerId}`, {
      limitPerMin: 20,
    })

    const rawBody = await req.json().catch(() => null)
    const parsed = presignSchema.safeParse(rawBody)
    if (!parsed.success) {
      throw new AiError(
        400,
        parsed.error.issues[0]?.message || 'Invalid attachment presign request.',
        { code: 'AI_INVALID_REQUEST' }
      )
    }

    const safeFileName = sanitizeAttachmentFileName(parsed.data.fileName)
    const hint = validatePresignHint({
      fileName: safeFileName,
      mimeType: parsed.data.mimeType,
      sizeBytes: parsed.data.sizeBytes,
    })

    const uploadId = crypto.randomUUID()
    const stagingKey = buildStagingKey({
      scope: caller.scope,
      ownerRole: caller.ownerRole,
      ownerId: caller.ownerId,
      uploadId,
    })

    const { uploadUrl, expiresIn } = await createPresignedStagingPutUrl({
      stagingKey,
      contentType: parsed.data.mimeType || 'application/octet-stream',
    })

    const attachment = await db.aiChatAttachment.create({
      data: {
        ownerRole: caller.ownerRole,
        ownerId: caller.ownerId,
        scope: caller.scope,
        stagingKey,
        fileName: safeFileName,
        status: 'PENDING_UPLOAD',
        expiresAt: getRetentionExpiryDate(),
      },
      select: {
        id: true,
        status: true,
        expiresAt: true,
      },
    })

    return NextResponse.json({
      success: true,
      attachmentId: attachment.id,
      status: attachment.status,
      stagingKey,
      uploadUrl,
      expiresIn,
      maxBytes: hint.maxBytes,
      category: hint.category,
    })
  } catch (err) {
    return toResponse(err)
  }
}
