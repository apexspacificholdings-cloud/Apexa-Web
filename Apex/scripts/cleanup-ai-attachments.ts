import 'dotenv/config'
import { db } from '../src/lib/db'
import {
  AI_KB_PREFIX,
  deletePrivateR2Object,
} from '../src/lib/ai/r2Attachments'

/**
 * Daily scheduled cleanup for EXPIRED temporary AI chat attachments.
 *
 * SAFETY GUARANTEE:
 * - Only processes rows in `AiChatAttachment` where `expiresAt < NOW()`.
 * - Hard-refuses to delete ANY key starting with `ai-kb/` (permanent Knowledge Base docs).
 * - Never touches `KnowledgeDocument` or `KnowledgeChunk`.
 *
 * Usage:
 *   npx tsx scripts/cleanup-ai-attachments.ts
 *   npx tsx scripts/cleanup-ai-attachments.ts --dry-run
 */
async function main() {
  const dryRun = process.argv.includes('--dry-run')
  const now = new Date()

  const expired = await db.aiChatAttachment.findMany({
    where: {
      expiresAt: { lt: now },
      status: { not: 'EXPIRED' },
    },
    select: {
      id: true,
      stagingKey: true,
      r2Key: true,
      fileName: true,
      expiresAt: true,
    },
    take: 200,
  })

  console.log(
    `[ai-cleanup] Found ${expired.length} expired temporary attachment(s) (dryRun=${dryRun})`
  )

  let deletedObjects = 0
  let expiredRows = 0
  let skippedKbKeys = 0

  for (const row of expired) {
    const keysToDelete = [row.stagingKey, row.r2Key].filter(
      (k): k is string => Boolean(k)
    )

    for (const key of keysToDelete) {
      // Hard safety guard: NEVER delete permanent KB source files
      if (key.startsWith(`${AI_KB_PREFIX}/`)) {
        console.warn(`[ai-cleanup] REFUSED to delete permanent KB key: ${key}`)
        skippedKbKeys += 1
        continue
      }

      if (!dryRun) {
        await deletePrivateR2Object(key).catch((err) => {
          console.warn(`[ai-cleanup] Non-fatal R2 delete error for ${key}:`, err)
        })
      }
      deletedObjects += 1
    }

    if (!dryRun) {
      await db.aiChatAttachment.update({
        where: { id: row.id },
        data: {
          status: 'EXPIRED',
          stagingKey: null,
          r2Key: null,
          extractedText: null,
        },
      })
    }
    expiredRows += 1
  }

  console.log('[ai-cleanup] Done:', {
    dryRun,
    expiredRows,
    deletedObjects,
    skippedKbKeys,
  })
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[ai-cleanup] Fatal error:', err)
    process.exit(1)
  })
