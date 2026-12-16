import { AiError } from './errors'

const WINDOW_MS = 60_000
const DEFAULT_LIMIT_PER_MIN = 10

// Sliding-window timestamps per key (userId or IP)
const buckets = new Map<string, number[]>()

function getLimitPerMinute(overrideLimit?: number): number {
  if (overrideLimit && overrideLimit > 0) return overrideLimit
  const envVal = Number(process.env.AI_RATE_LIMIT_PER_MIN)
  if (Number.isFinite(envVal) && envVal > 0) return Math.floor(envVal)
  return DEFAULT_LIMIT_PER_MIN
}

/**
 * Enforces a 60-second sliding-window rate limit for an AI caller key
 * (e.g. `admin:<id>`, `agent:<id>`, or `ip:<address>`).
 * Throws AiError(429) with `retryAfter` seconds when exceeded.
 */
export function checkRateLimit(
  key: string,
  opts?: { limitPerMin?: number; nowMs?: number }
): { remaining: number; limit: number } {
  const now = opts?.nowMs ?? Date.now()
  const limit = getLimitPerMinute(opts?.limitPerMin)
  const cutoff = now - WINDOW_MS

  const existing = buckets.get(key) ?? []
  const active = existing.filter((ts) => ts > cutoff)

  if (active.length >= limit) {
    const oldestInWindow = active[0] ?? now
    const retryAfter = Math.max(1, Math.ceil((oldestInWindow + WINDOW_MS - now) / 1000))
    buckets.set(key, active)
    throw new AiError(
      429,
      `Rate limit exceeded (${limit} AI requests/minute). Please wait ${retryAfter}s and try again.`,
      { code: 'AI_RATE_LIMITED', retryAfter }
    )
  }

  active.push(now)
  buckets.set(key, active)

  // Periodic cleanup if map grows large
  if (buckets.size > 1000) {
    for (const [k, list] of buckets.entries()) {
      const fresh = list.filter((ts) => ts > cutoff)
      if (fresh.length === 0) buckets.delete(k)
      else buckets.set(k, fresh)
    }
  }

  return { remaining: limit - active.length, limit }
}

/**
 * Resets rate-limit buckets (for automated tests).
 */
export function resetRateLimitsForTest(key?: string) {
  if (key) buckets.delete(key)
  else buckets.clear()
}
