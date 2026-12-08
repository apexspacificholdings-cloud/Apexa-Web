import { db } from '@/lib/db'

// Fallback USD-per-unit rates used only if both live FX API and ExchangeRate table are unavailable
export const FALLBACK_USD_PER_UNIT: Record<string, number> = {
  USD: 1,
  AED: 0.27229,
  MYR: 0.225,
  THB: 0.029,
  GEL: 0.365,
  AUD: 0.65,
  EUR: 1.08,
  GBP: 1.26,
  INR: 0.0118,
  SGD: 0.74,
  CHF: 1.13,
  CAD: 0.72,
  JPY: 0.0066,
}

interface CachedFxRates {
  usdPerUnit: Record<string, number>
  fetchedAt: string
  source: 'LIVE_MARKET' | 'DB_EXCHANGE_RATE' | 'FALLBACK'
  expiresAt: number
}

let fxCache: CachedFxRates | null = null

/**
 * Returns a map of currency -> USD per 1 unit of that currency,
 * prioritizing today's live international market rates (cached 1h),
 * then DB ExchangeRate rows, then static fallback rates.
 */
export async function getLiveUsdPerUnitRates(): Promise<{
  usdPerUnit: Record<string, number>
  fetchedAt: string
  source: 'LIVE_MARKET' | 'DB_EXCHANGE_RATE' | 'FALLBACK'
}> {
  if (fxCache && Date.now() < fxCache.expiresAt) {
    return {
      usdPerUnit: fxCache.usdPerUnit,
      fetchedAt: fxCache.fetchedAt,
      source: fxCache.source,
    }
  }

  const usdPerUnit: Record<string, number> = { ...FALLBACK_USD_PER_UNIT }
  let source: 'LIVE_MARKET' | 'DB_EXCHANGE_RATE' | 'FALLBACK' = 'FALLBACK'
  let fetchedAt = new Date().toISOString()

  try {
    const dbRates = await db.exchangeRate.findMany({ orderBy: { createdAt: 'desc' } })
    if (dbRates.length > 0) {
      for (const r of dbRates) {
        const val = Number(r.rateToBase)
        if (val > 0) usdPerUnit[r.fromCurrency.toUpperCase()] = val
      }
      source = 'DB_EXCHANGE_RATE'
    }
  } catch {
    // Non-fatal
  }

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
      cache: 'no-store',
    })
    clearTimeout(timer)

    if (res.ok) {
      const data = await res.json()
      if (data?.result === 'success' && data?.rates && typeof data.rates === 'object') {
        for (const [code, perUsd] of Object.entries(data.rates)) {
          const n = Number(perUsd)
          if (n > 0) {
            usdPerUnit[code.toUpperCase()] = 1 / n
          }
        }
        usdPerUnit.USD = 1
        source = 'LIVE_MARKET'
        fetchedAt = new Date().toISOString()
      }
    }
  } catch {
    // Offline or timeout — retain DB / fallback rates
  }

  fxCache = {
    usdPerUnit,
    fetchedAt,
    source,
    expiresAt: Date.now() + 60 * 60 * 1000,
  }

  return { usdPerUnit, fetchedAt, source }
}

export function convertCurrencyAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  usdPerUnit: Record<string, number>
): number | null {
  const from = (fromCurrency || 'USD').toUpperCase()
  const to = (toCurrency || 'USD').toUpperCase()
  const fromRate = usdPerUnit[from]
  const toRate = usdPerUnit[to]
  if (!fromRate || !toRate || !Number.isFinite(amount)) return null
  if (from === to) return amount
  const usdValue = amount * fromRate
  return usdValue / toRate
}
