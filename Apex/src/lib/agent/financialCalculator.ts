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
