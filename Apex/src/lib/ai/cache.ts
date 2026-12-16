import crypto from 'crypto'

interface CacheEntry {
  value: unknown
  expiresAt: number
}

const DEFAULT_TTL_MS = 15 * 60 * 1000 // 15 minutes
const MAX_CACHE_ENTRIES = 500

const cacheStore = new Map<string, CacheEntry>()

/**
 * Builds a deterministic SHA-256 cache key from the AI request parameters.
 */
export function buildAiCacheKey(parts: {
  task: string
  name: string
  provider: string
  modelName: string
  system: string
  content: unknown
}): string {
  const payload = JSON.stringify(parts)
  return crypto.createHash('sha256').update(payload).digest('hex')
}

/**
 * Returns a cached AI response if present and not expired, otherwise null.
 */
export function getCachedAiResponse<T>(key: string): T | null {
  const entry = cacheStore.get(key)
  if (!entry) return null

  if (Date.now() > entry.expiresAt) {
    cacheStore.delete(key)
    return null
  }

  return entry.value as T
}

/**
 * Stores an AI response in the in-memory TTL cache, evicting expired or oldest entries if full.
 */
export function setCachedAiResponse(
  key: string,
  value: unknown,
  ttlMs?: number
): void {
  const envTtl = Number(process.env.AI_CACHE_TTL_MS)
  const effectiveTtl =
    ttlMs && ttlMs > 0
      ? ttlMs
      : Number.isFinite(envTtl) && envTtl > 0
        ? envTtl
        : DEFAULT_TTL_MS

  if (cacheStore.size >= MAX_CACHE_ENTRIES) {
    const now = Date.now()
    for (const [k, entry] of cacheStore.entries()) {
      if (now > entry.expiresAt) cacheStore.delete(k)
    }
    if (cacheStore.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = cacheStore.keys().next().value
      if (oldestKey) cacheStore.delete(oldestKey)
    }
  }

  cacheStore.set(key, {
    value,
    expiresAt: Date.now() + effectiveTtl,
  })
}

/**
 * Clears the AI cache (for automated tests).
 */
export function clearAiCacheForTest(): void {
  cacheStore.clear()
}
