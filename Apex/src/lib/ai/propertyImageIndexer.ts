import crypto from 'crypto'
import os from 'os'
import { db } from '@/lib/db'
import { embedText } from '@/lib/ai/embeddings'
import { fetchImageAsDataUrl } from '@/lib/ai/fetchImage'
import { computeSha256 } from '@/lib/ai/fileValidation'
import {
  DESCRIPTOR_VERSION,
  describePropertyImage,
  getActiveEmbeddingModelName,
} from '@/lib/ai/imageSimilarity'
import { AI_TASKS, recordBotAiAudit } from '@/lib/ai/observability'

const LEASE_MINUTES = 3
const DEFAULT_MAX_ATTEMPTS = 3

export interface IndexBatchResult {
  enqueued: number
  claimed: number
  indexed: number
  skipped: number
  failed: number
}

interface ClaimedJobRow {
  id: string
  propertyImageId: string
  propertyId: string
  attempts: number
  maxAttempts: number
  imageHash: string | null
  descriptorVersion: string
  embeddingModel: string | null
}

/**
 * Computes exponential retry delay in seconds: 1m -> 4m -> 9m.
 */
export function computeRetryDelaySeconds(attempts: number): number {
  const safeAttempts = Math.max(1, attempts)
  return safeAttempts * safeAttempts * 60
}

/**
 * Queues PENDING rows in PropertyImageEmbedding for any published, non-archived PropertyImage
 * that does not yet have a tracking record. Safe to call repeatedly (ON CONFLICT DO NOTHING).
 */
export async function enqueueMissingPropertyImages(): Promise<number> {
  const missing = await db.propertyImage.findMany({
    where: {
      embedding: null,
      property: {
        isPublished: true,
        isArchived: false,
      },
    },
    select: {
      id: true,
      propertyId: true,
    },
    take: 500,
  })

  if (missing.length === 0) return 0

  const result = await db.propertyImageEmbedding.createMany({
    data: missing.map((img) => ({
      propertyImageId: img.id,
      propertyId: img.propertyId,
      descriptorVersion: DESCRIPTOR_VERSION,
      status: 'PENDING',
      maxAttempts: DEFAULT_MAX_ATTEMPTS,
    })),
    skipDuplicates: true,
  })

  return result.count
}

/**
 * Atomically claims up to `batchSize` jobs using PostgreSQL FOR UPDATE SKIP LOCKED.
 * Automatically reclaims stuck PROCESSING jobs whose leaseExpiresAt has passed (VPS-restart safe).
 */
async function claimNextJobs(
  batchSize: number,
  workerId: string,
  includeFailed: boolean
): Promise<ClaimedJobRow[]> {
  const safeBatch = Math.min(50, Math.max(1, batchSize))
  const statusClause = includeFailed
    ? `(
         ("status" = 'PENDING' AND "nextRunAt" <= NOW())
         OR ("status" = 'FAILED' AND "attempts" < "maxAttempts" AND "nextRunAt" <= NOW())
         OR ("status" = 'PROCESSING' AND "leaseExpiresAt" < NOW())
       )`
    : `(
         ("status" = 'PENDING' AND "nextRunAt" <= NOW())
         OR ("status" = 'PROCESSING' AND "leaseExpiresAt" < NOW())
       )`

  return db.$queryRawUnsafe<ClaimedJobRow[]>(
    `WITH candidates AS (
       SELECT "id"
       FROM "PropertyImageEmbedding"
       WHERE ${statusClause}
       ORDER BY "nextRunAt" ASC, "createdAt" ASC
       LIMIT $1
       FOR UPDATE SKIP LOCKED
     )
     UPDATE "PropertyImageEmbedding" pie
     SET "status" = 'PROCESSING',
         "lockedAt" = NOW(),
         "lockedBy" = $2,
         "leaseExpiresAt" = NOW() + make_interval(mins => $3::int),
         "attempts" = pie."attempts" + 1,
         "updatedAt" = NOW()
     FROM candidates
     WHERE pie."id" = candidates."id"
     RETURNING
       pie."id",
       pie."propertyImageId",
       pie."propertyId",
       pie."attempts",
       pie."maxAttempts",
       pie."imageHash",
       pie."descriptorVersion",
       pie."embeddingModel"`,
    safeBatch,
    workerId,
    LEASE_MINUTES
  )
}

function dataUrlToBuffer(dataUrl: string): Buffer {
  const idx = dataUrl.indexOf(',')
  const base64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl
  return Buffer.from(base64, 'base64')
}

/**
 * Processes a single claimed PropertyImageEmbedding job with SHA-256 idempotency and retry backoff.
 */
async function processSingleJob(job: ClaimedJobRow): Promise<'indexed' | 'skipped' | 'failed'> {
  const startedAt = Date.now()
  const embeddingModel = getActiveEmbeddingModelName()

  try {
    const imageRow = await db.propertyImage.findUnique({
      where: { id: job.propertyImageId },
      select: {
        id: true,
        url: true,
        property: { select: { isPublished: true, isArchived: true } },
      },
    })

    if (!imageRow || !imageRow.property.isPublished || imageRow.property.isArchived) {
      await db.propertyImageEmbedding.update({
        where: { id: job.id },
        data: {
          status: 'PENDING',
          lockedAt: null,
          lockedBy: null,
          leaseExpiresAt: null,
          lastError: 'Property is unpublished or archived.',
          nextRunAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      })
      return 'skipped'
    }

    // SSRF-safe R2 image fetch + normalization
    const fetched = await fetchImageAsDataUrl(imageRow.url)
    const imageBuffer = dataUrlToBuffer(fetched.dataUrl)
    const imageHash = computeSha256(imageBuffer)

    // Idempotency: if already indexed with same hash, descriptor version, and embedding model, skip Vision API call
    const existing = await db.propertyImageEmbedding.findUnique({
      where: { id: job.id },
      select: {
        imageHash: true,
        descriptorVersion: true,
        embeddingModel: true,
        indexedAt: true,
      },
    })
    if (
      existing?.indexedAt &&
      existing.imageHash === imageHash &&
      existing.descriptorVersion === DESCRIPTOR_VERSION &&
      existing.embeddingModel === embeddingModel
    ) {
      await db.propertyImageEmbedding.update({
        where: { id: job.id },
        data: {
          status: 'INDEXED',
          lockedAt: null,
          lockedBy: null,
          leaseExpiresAt: null,
          lastError: null,
        },
      })
      return 'skipped'
    }

    const { descriptor, descriptorText, usage } = await describePropertyImage(imageBuffer)
    const vector = await embedText(descriptorText, { useBotKey: true })
    const vectorLit = `[${vector.join(',')}]`

    await db.$executeRawUnsafe(
      `UPDATE "PropertyImageEmbedding"
       SET "imageHash" = $2,
           "visualDescriptor" = $3::jsonb,
           "descriptorText" = $4,
           "descriptorVersion" = $5,
           "visionProvider" = $6,
           "visionModel" = $7,
           "embeddingModel" = $8,
           "embedding" = $9::vector,
           "status" = 'INDEXED',
           "lockedAt" = NULL,
           "lockedBy" = NULL,
           "leaseExpiresAt" = NULL,
           "lastError" = NULL,
           "indexedAt" = NOW(),
           "updatedAt" = NOW()
       WHERE "id" = $1`,
      job.id,
      imageHash,
      JSON.stringify(descriptor),
      descriptorText,
      DESCRIPTOR_VERSION,
      usage.provider,
      usage.model,
      embeddingModel,
      vectorLit
    )

    await recordBotAiAudit({
      userRole: 'ADMIN',
      task: AI_TASKS.PROPERTY_IMAGE_INDEX,
      provider: usage.provider,
      model: usage.model,
      latencyMs: Date.now() - startedAt,
      promptTokens: usage.promptTokens,
      completionTokens: usage.completionTokens,
      status: 'SUCCESS',
    })

    return 'indexed'
  } catch (err: any) {
    const delaySec = computeRetryDelaySeconds(job.attempts)
    const nextRunAt = new Date(Date.now() + delaySec * 1000)
    const errMsg = String(err?.message || 'Unknown indexing error').slice(0, 1000)

    await db.propertyImageEmbedding.update({
      where: { id: job.id },
      data: {
        status: 'FAILED',
        lockedAt: null,
        lockedBy: null,
        leaseExpiresAt: null,
        lastError: errMsg,
        nextRunAt,
      },
    })

    await recordBotAiAudit({
      userRole: 'ADMIN',
      task: AI_TASKS.PROPERTY_IMAGE_INDEX,
      provider: 'vision',
      model: embeddingModel,
      latencyMs: Date.now() - startedAt,
      status: 'ERROR',
      errorCode: err?.code || 'PROPERTY_IMAGE_INDEX_ERROR',
    })

    return 'failed'
  }
}

/**
 * Runs one bounded batch of property image indexing jobs with controlled concurrency.
 */
export async function runPropertyImageIndexBatch(opts?: {
  batchSize?: number
  concurrency?: number
  retryFailed?: boolean
  workerId?: string
}): Promise<IndexBatchResult> {
  const batchSize = Math.min(50, Math.max(1, opts?.batchSize ?? 10))
  const concurrency = Math.min(5, Math.max(1, opts?.concurrency ?? 2))
  const workerId = opts?.workerId || `${os.hostname()}-${process.pid}-${crypto.randomBytes(2).toString('hex')}`

  const enqueued = await enqueueMissingPropertyImages()
  const jobs = await claimNextJobs(batchSize, workerId, Boolean(opts?.retryFailed))

  const result: IndexBatchResult = {
    enqueued,
    claimed: jobs.length,
    indexed: 0,
    skipped: 0,
    failed: 0,
  }

  let cursor = 0
  const workers = Array.from({ length: Math.min(concurrency, jobs.length) }, async () => {
    while (cursor < jobs.length) {
      const idx = cursor++
      const outcome = await processSingleJob(jobs[idx])
      result[outcome] += 1
    }
  })

  await Promise.all(workers)
  return result
}

/**
 * Returns live queue progress counts grouped by status for Admin monitoring.
 */
export async function getPropertyImageIndexStats(): Promise<{
  totalPublishedImages: number
  counts: { PENDING: number; PROCESSING: number; INDEXED: number; FAILED: number }
}> {
  const [totalPublishedImages, grouped] = await Promise.all([
    db.propertyImage.count({
      where: { property: { isPublished: true, isArchived: false } },
    }),
    db.propertyImageEmbedding.groupBy({
      by: ['status'],
      _count: { status: true },
    }),
  ])

  const counts = { PENDING: 0, PROCESSING: 0, INDEXED: 0, FAILED: 0 }
  for (const row of grouped) {
    if (row.status in counts) {
      counts[row.status as keyof typeof counts] = row._count.status
    }
  }

  return { totalPublishedImages, counts }
}
