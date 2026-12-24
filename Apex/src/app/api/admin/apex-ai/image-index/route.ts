import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { AiError, toResponse } from '@/lib/ai/errors'
import {
  getPropertyImageIndexStats,
  runPropertyImageIndexBatch,
} from '@/lib/ai/propertyImageIndexer'

export const dynamic = 'force-dynamic'

const triggerSchema = z.object({
  batchSize: z.number().int().min(1).max(25).optional(),
  concurrency: z.number().int().min(1).max(3).optional(),
  retryFailed: z.boolean().optional(),
})

/**
 * GET /api/admin/apex-ai/image-index
 * Returns live progress counts for PropertyImageEmbedding indexing jobs.
 */
export async function GET(req: Request) {
  try {
    await requireAdminOnlyAiUser(req)
    const stats = await getPropertyImageIndexStats()
    return NextResponse.json({ success: true, ...stats })
  } catch (err) {
    return toResponse(err)
  }
}

/**
 * POST /api/admin/apex-ai/image-index
 * Triggers one bounded background indexing batch (Admin only).
 */
export async function POST(req: Request) {
  try {
    await requireAdminOnlyAiUser(req)
    const rawBody = await req.json().catch(() => ({}))
    const parsed = triggerSchema.safeParse(rawBody)
    if (!parsed.success) {
      throw new AiError(
        400,
        parsed.error.issues[0]?.message || 'Invalid image-index batch request.',
        { code: 'AI_INVALID_REQUEST' }
      )
    }

    const result = await runPropertyImageIndexBatch({
      batchSize: parsed.data.batchSize ?? 5,
      concurrency: parsed.data.concurrency ?? 2,
      retryFailed: parsed.data.retryFailed ?? false,
    })
    const stats = await getPropertyImageIndexStats()

    return NextResponse.json({
      success: true,
      batch: result,
      ...stats,
    })
  } catch (err) {
    return toResponse(err)
  }
}
