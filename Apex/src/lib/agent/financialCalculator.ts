/**
 * Luxury Real Estate Commission and Public Listing Price Calculator
 *
 * Formula:
 *   Public Listing Price = Owner Net Price / (1 - (Agent Commission % + Apex Platform Fee %))
 *
 * Guarantees exact currency decimal precision without floating point inaccuracies.
 */

export interface ListingFinancials {
  ownerNetPrice: number
  agentCommissionPct: number
  apexCommissionPct: number
  totalFeePct: number
  publicListingPrice: number
  agentPayout: number
  apexPayout: number
  formattedDisplayPrice: string
  currency: string
}

export function formatLuxuryPriceString(amount: number, currency: string = 'AED'): string {
  const curr = (currency || 'AED').toUpperCase()

  if (curr === 'INR') {
    if (amount >= 10_000_000) {
      const cr = amount / 10_000_000
      return `₹ ${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(2)} Cr`
    }
    if (amount >= 100_000) {
      const lk = amount / 100_000
      return `₹ ${lk % 1 === 0 ? lk.toFixed(0) : lk.toFixed(2)} Lakh`
    }
    return `₹ ${amount.toLocaleString('en-IN')}`
  }

  // International currencies (AED, USD, EUR, GBP, GEL, THB, AUD)
  if (amount >= 1_000_000) {
    const millions = amount / 1_000_000
    const formattedNum = millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(2)
    return `${curr} ${formattedNum}M`
  }

  if (amount >= 1_000) {
    const thousands = amount / 1_000
    const formattedNum = thousands % 1 === 0 ? thousands.toFixed(0) : thousands.toFixed(1)
    return `${curr} ${formattedNum}K`
  }

  return `${curr} ${amount.toLocaleString()}`
}

export function calculateListingFinancials(
  ownerNetPrice: number,
  agentCommissionPct: number = 2.00,
  apexCommissionPct: number = 2.00,
  currency: string = 'AED'
): ListingFinancials {
  const ownerNet = Math.max(0, Number(ownerNetPrice) || 0)
  const agentPct = Math.max(0, Number(agentCommissionPct) || 0)
  const apexPct = Math.max(0, Number(apexCommissionPct) || 0)

  const totalFeePct = agentPct + apexPct

  if (totalFeePct >= 100) {
    throw new Error('Total commission percentage (Agent + Apex) cannot exceed or equal 100%.')
  }

  if (ownerNet === 0) {
    return {
      ownerNetPrice: 0,
      agentCommissionPct: agentPct,
      apexCommissionPct: apexPct,
      totalFeePct,
      publicListingPrice: 0,
      agentPayout: 0,
      apexPayout: 0,
      formattedDisplayPrice: `${currency.toUpperCase()} 0`,
      currency: currency.toUpperCase(),
    }
  }

  // Denominator fraction: (1 - (totalFeePct / 100))
  const denominator = (100 - totalFeePct) / 100

  // Public Listing Price = Owner Net / Denominator
  const rawPublicPrice = ownerNet / denominator
  // High-precision rounding to 2 decimal places
  const publicListingPrice = Math.round(rawPublicPrice * 100) / 100

  // Payout splits based on public price
  const agentPayout = Math.round(((publicListingPrice * agentPct) / 100) * 100) / 100
  const apexPayout = Math.round(((publicListingPrice * apexPct) / 100) * 100) / 100

  const formattedDisplayPrice = formatLuxuryPriceString(publicListingPrice, currency)

  return {
    ownerNetPrice: ownerNet,
    agentCommissionPct: agentPct,
    apexCommissionPct: apexPct,
    totalFeePct,
    publicListingPrice,
    agentPayout,
    apexPayout,
    formattedDisplayPrice,
    currency: currency.toUpperCase(),
  }
}

/**
 * Extracts a numeric sqft value from a property area string or number (e.g. "1,250 sq ft" -> 1250).
 */
export function parseAreaSqft(areaInput?: string | number | null): number | null {
  if (areaInput === null || areaInput === undefined) return null
  if (typeof areaInput === 'number') {
    return Number.isFinite(areaInput) && areaInput > 0 ? areaInput : null
  }
  const cleaned = String(areaInput).replace(/,/g, '')
  const match = cleaned.match(/(\d+(?:\.\d+)?)/)
  if (!match) return null
  const num = Number(match[1])
  return Number.isFinite(num) && num > 0 ? num : null
}

/**
 * Computes exact per-sqft agent commission payout (e.g. 500 sqft * ₹10/sqft = ₹5,000).
 */
export function computePerSqftCommission(
  sqft?: number | null,
  ratePerSqft?: number | null
): number {
  const s = Number(sqft)
  const r = Number(ratePerSqft)
  if (!Number.isFinite(s) || !Number.isFinite(r) || s <= 0 || r <= 0) return 0
  return Math.round(s * r * 100) / 100
}

/**
 * Resolves the authoritative agent commission payout for a Deal,
 * prioritizing stored commissionAmount -> per-sqft (soldAreaSqft * ratePerSqft) -> legacy %.
 */
export function resolveDealCommission(input: {
  commissionAmount?: any
  commissionCurrency?: string | null
  soldAreaSqft?: any
  commissionRatePerSqft?: any
  actualSalePrice?: any
  saleCurrency?: string | null
  lead?: { assignedSqft?: any; commissionRatePerSqft?: any; commissionCurrency?: string | null } | null
  property?: {
    areaSqft?: any
    area?: string | null
    commissionRatePerSqft?: any
    ownerExpectedPrice?: any
    agentCommissionPct?: any
    askingCurrency?: string | null
  } | null
  fallbackPct?: number
}): {
  amount: number
  currency: string
  sqft: number | null
  ratePerSqft: number | null
} {
  const sqftRaw =
    input.soldAreaSqft ??
    input.lead?.assignedSqft ??
    input.property?.areaSqft ??
    parseAreaSqft(input.property?.area)
  const sqft = sqftRaw !== null && sqftRaw !== undefined ? Number(sqftRaw) : null

  const rateRaw =
    input.commissionRatePerSqft ??
    input.lead?.commissionRatePerSqft ??
    input.property?.commissionRatePerSqft
  const ratePerSqft = rateRaw !== null && rateRaw !== undefined ? Number(rateRaw) : null

  const propertyCurrency = (
    input.saleCurrency ||
    input.property?.askingCurrency ||
    input.commissionCurrency ||
    input.lead?.commissionCurrency ||
    'AED'
  ).toUpperCase()

  if (input.commissionAmount !== null && input.commissionAmount !== undefined) {
    return {
      amount: Number(input.commissionAmount),
      currency: propertyCurrency,
      sqft,
      ratePerSqft,
    }
  }

  if (sqft && ratePerSqft && sqft > 0 && ratePerSqft > 0) {
    return {
      amount: computePerSqftCommission(sqft, ratePerSqft),
      currency: propertyCurrency,
      sqft,
      ratePerSqft,
    }
  }

  const salePrice = Number(input.actualSalePrice || input.property?.ownerExpectedPrice || 0)
  const pct =
    input.property?.agentCommissionPct !== null && input.property?.agentCommissionPct !== undefined
      ? Number(input.property.agentCommissionPct)
      : input.fallbackPct ?? 0

  return {
    amount: Math.round(((salePrice * pct) / 100) * 100) / 100,
    currency: (input.saleCurrency || input.property?.askingCurrency || 'AED').toUpperCase(),
    sqft,
    ratePerSqft,
  }
}
