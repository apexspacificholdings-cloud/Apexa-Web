/**
 * Client-safe and server-safe utility for parsing freeform price strings
 * (e.g. "AED 60 million", "₹ 12.5 Cr", "AED 8.2M", "$2.8M USD", "Starting from GEL 1.85 Million")
 * into normalized numeric amount and currency code.
 */

export function extractPriceAndCurrency(
  rawPrice: string | null | undefined,
  defaultCurrency: string = 'AED'
): { amount: number; currency: string } | null {
  if (!rawPrice || typeof rawPrice !== 'string') return null
  const cleaned = rawPrice.trim()
  if (!cleaned) return null

  // Skip text status flags
  const lower = cleaned.toLowerCase()
  if (
    lower === 'sold' ||
    lower === 'acquired' ||
    lower === 'price on application' ||
    lower === 'poa' ||
    lower === 'inquire'
  ) {
    return null
  }

  // Detect currency
  let detectedCurrency = defaultCurrency.toUpperCase()
  const upper = cleaned.toUpperCase()
  if (upper.includes('THB') || upper.includes('฿') || upper.includes('BAHT')) {
    detectedCurrency = 'THB'
  } else if (upper.includes('AED') || upper.includes('DIRHAM')) {
    detectedCurrency = 'AED'
  } else if (upper.includes('GEL') || upper.includes('₾') || upper.includes('LARI')) {
    detectedCurrency = 'GEL'
  } else if (upper.includes('AUD') || upper.includes('A$')) {
    detectedCurrency = 'AUD'
  } else if (upper.includes('MYR') || upper.includes('RM') || upper.includes('RINGGIT')) {
    detectedCurrency = 'MYR'
  } else if (upper.includes('USD') || upper.includes('$')) {
    detectedCurrency = 'USD'
  } else if (upper.includes('EUR') || upper.includes('€')) {
    detectedCurrency = 'EUR'
  } else if (upper.includes('GBP') || upper.includes('£')) {
    detectedCurrency = 'GBP'
  } else if (upper.includes('₹') || upper.includes('INR') || upper.includes(' CR') || upper.includes('CRORE')) {
    detectedCurrency = 'INR'
  }

  // Determine multiplier (case-insensitive check for Million / M, Crore / Cr, Thousand / K)
  let multiplier = 1
  if (/million|(?:\d+(?:\.\d+)?)\s*m\b/i.test(cleaned)) {
    multiplier = 1_000_000
  } else if (/crore|\bcr\b/i.test(cleaned)) {
    multiplier = 10_000_000
  } else if (/thousand|(?:\d+(?:\.\d+)?)\s*k\b/i.test(cleaned)) {
    multiplier = 1_000
  }

  // Extract numeric digits
  const numMatch = cleaned.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/)
  if (!numMatch) return null

  const baseNum = parseFloat(numMatch[1])
  if (isNaN(baseNum) || baseNum <= 0) return null

  const amount = baseNum * multiplier
  return { amount, currency: detectedCurrency }
}
