import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requireAiUser } from '@/lib/ai/auth'
import { AiError, toResponse } from '@/lib/ai/errors'
import { checkRateLimit } from '@/lib/ai/rateLimit'
import { assertAttachmentOwnership } from '@/lib/ai/ragEngine'
import { readR2ObjectBounded } from '@/lib/ai/r2Attachments'
import { ALLOWED_IMAGE_MIMES, MAX_IMAGE_ATTACHMENT_BYTES } from '@/lib/ai/fileValidation'
import { findSimilarProperties } from '@/lib/ai/imageSimilarity'

export const dynamic = 'force-dynamic'

const similarSchema = z.object({
  attachmentId: z.string().trim().min(1),
  limit: z.number().int().min(1).max(20).optional(),
  countrySlug: z.string().trim().max(64).optional().nullable(),
  propertyType: z.string().trim().max(64).optional().nullable(),
})

/**
 * POST /api/ai/similar-properties
 * Body: { attachmentId: string, limit?: number, countrySlug?: string, propertyType?: string }
 *
 * Uses semantic visual descriptor similarity (Gemini Vision -> JSON descriptor -> 768-dim embedding -> pgvector).
 * Strictly returns ONLY published, non-archived properties.
 */
export async function POST(req: Request) {
  try {
    const user = await requireAiUser(req)
    const userRole = user.kind === 'admin' ? 'ADMIN' : 'AGENT'
    const scope = user.kind === 'admin' ? 'ADMIN' : 'AGENT'

    checkRateLimit(`ai-similar:${userRole}:${user.id}`, { limitPerMin: 15 })

    const rawBody = await req.json().catch(() => null)
    const parsed = similarSchema.safeParse(rawBody)
    if (!parsed.success) {
      throw new AiError(
        400,
        parsed.error.issues[0]?.message || 'Invalid similar-properties request.',
        { code: 'AI_INVALID_REQUEST' }
      )
    }

    const attachment = await db.aiChatAttachment.findUnique({
      where: { id: parsed.data.attachmentId },
    })

    if (!attachment) {
      throw new AiError(404, 'Attachment not found.', {
        code: 'AI_ATTACHMENT_NOT_FOUND',
      })
    }

    assertAttachmentOwnership(attachment, {
      userRole,
      userId: user.id,
      scope,
    })

    const mime = (attachment.detectedMime || '').toLowerCase()
    if (!ALLOWED_IMAGE_MIMES.has(mime)) {
      throw new AiError(
        400,
        'Only verified image attachments (JPEG, PNG, WebP, AVIF) can be used for property similarity search.',
        { code: 'AI_UNSUPPORTED_IMAGE_TYPE' }
      )
    }

    const queryBuffer = await readR2ObjectBounded(
      attachment.r2Key!,
      MAX_IMAGE_ATTACHMENT_BYTES
    )

    const result = await findSimilarProperties({
      queryBuffer,
      limit: parsed.data.limit ?? 6,
      countrySlug: parsed.data.countrySlug,
      propertyType: parsed.data.propertyType,
      scope,
    })

    return NextResponse.json({
      success: true,
      ...result,
    })
  } catch (err) {
    return toResponse(err)
  }
}
