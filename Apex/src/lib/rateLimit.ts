/**
 * Bounded in-memory sliding-window rate limiter with automatic TTL eviction.
 * Prevents unbounded memory growth under sustained traffic or DDoS.
 */
export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
}

export class SlidingWindowRateLimiter {
  private store = new Map<string, number[]>()
  private readonly maxRequests: number
  private readonly windowMs: number
  private readonly maxKeys: number

  constructor(options: { maxRequests: number; windowMs: number; maxKeys?: number }) {
    this.maxRequests = options.maxRequests
    this.windowMs = options.windowMs
    this.maxKeys = options.maxKeys ?? 5000
  }

  check(key: string): RateLimitResult {
    const now = Date.now()
    const cutoff = now - this.windowMs

    // Periodic bounded eviction when map grows large
    if (this.store.size >= this.maxKeys) {
      for (const [k, stamps] of this.store.entries()) {
        const active = stamps.filter((t) => t > cutoff)
        if (active.length === 0) {
          this.store.delete(k)
        } else {
          this.store.set(k, active)
        }
        if (this.store.size < this.maxKeys * 0.8) break
      }
      // Hard cap fallback: evict oldest key
      if (this.store.size >= this.maxKeys) {
        const oldestKey = this.store.keys().next().value
        if (oldestKey !== undefined) this.store.delete(oldestKey)
      }
    }

    const recent = (this.store.get(key) || []).filter((t) => t > cutoff)
    if (recent.length >= this.maxRequests) {
      const oldestActive = recent[0] ?? now
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestActive + this.windowMs - now) / 1000))
      this.store.set(key, recent)
      return { allowed: false, remaining: 0, retryAfterSeconds }
    }

    recent.push(now)
    this.store.set(key, recent)
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSeconds: 0,
    }
  }
}
