import 'dotenv/config'
import {
  getPropertyImageIndexStats,
  runPropertyImageIndexBatch,
} from '../src/lib/ai/propertyImageIndexer'

function readIntFlag(args: string[], prefix: string, fallback: number): number {
  const match = args.find((a) => a.startsWith(prefix))
  if (!match) return fallback
  const num = Number(match.slice(prefix.length))
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : fallback
}

/**
 * CLI backfill & cron worker for semantic property image indexing.
 *
 * Usage:
 *   npx tsx scripts/index-property-images.ts --batch-size=10 --concurrency=2
 *   npx tsx scripts/index-property-images.ts --batch-size=20 --concurrency=2 --retry-failed
 */
async function main() {
  const args = process.argv.slice(2)
  const batchSize = readIntFlag(args, '--batch-size=', 10)
  const concurrency = readIntFlag(args, '--concurrency=', 2)
  const retryFailed = args.includes('--retry-failed')

  console.log(
    `[image-indexer] Starting batch (batchSize=${batchSize}, concurrency=${concurrency}, retryFailed=${retryFailed})`
  )

  const result = await runPropertyImageIndexBatch({
    batchSize,
    concurrency,
    retryFailed,
  })
  const stats = await getPropertyImageIndexStats()

  console.log('[image-indexer] Batch finished:', result)
  console.log('[image-indexer] Queue stats:', stats)
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[image-indexer] Fatal error:', err)
    process.exit(1)
  })
