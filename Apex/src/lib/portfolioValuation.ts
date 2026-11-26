import { Prisma } from '@prisma/client'
import { extractPriceAndCurrency } from './priceParser'
export { extractPriceAndCurrency } from './priceParser'

/**
 * Standard foreign exchange conversion rates relative to local destination currency.
 * Used when a property in Georgia is listed in USD or a Dubai property is listed in USD/EUR/INR,
 * ensuring accurate corporate portfolio valuation without dropping foreign currency listings to 0.
 */
export const COUNTRY_FX_RATES: Record<string, Record<string, number>> = {
  thailand: {
    THB: 1.0,
    USD: 35.5,
    EUR: 38.5,
    GBP: 45.0,
    SGD: 26.5,
    AED: 9.65,
  },
  dubai: {
    AED: 1.0,
    USD: 3.6725,
    EUR: 4.0,
    GBP: 4.65,
    INR: 0.044, // 1 INR = 0.044 AED (1 Crore = 10M INR = 440,000 AED)
    THB: 0.104,
    AUD: 2.37,
  },
  georgia: {
    GEL: 1.0,
    USD: 2.75, // Standard USD/GEL rate for international investment sales
    EUR: 2.98,
    AED: 0.75,
    GBP: 3.50,
  },
  australia: {
    AUD: 1.0,
    USD: 1.55,
    EUR: 1.65,
    GBP: 1.95,
    NZD: 0.92,
    AED: 0.42,
  },
  malaysia: {
    MYR: 1.0,
    USD: 4.45,
    SGD: 3.32,
    EUR: 4.75,
    GBP: 5.60,
    AED: 1.21,
  },
}



/**
 * Normalizes property valuation into the destination's native operational currency.
 */
export function resolvePropertyValuation(
  property: {
    price?: string | null
    askingPriceNumeric?: number | string | Prisma.Decimal | null
    askingCurrency?: string | null
    isPOA?: boolean
  },
  countrySlug: string,
  destinationCurrency: string
): {
  nativeAmount: number
  originalAmount: number
  originalCurrency: string
} | null {
  if (property.isPOA) return null

  let numeric: number | null = null
  let currency: string | null = null

  // 1. Check structured askingPriceNumeric first
  if (property.askingPriceNumeric !== null && property.askingPriceNumeric !== undefined) {
    const parsed = Number(property.askingPriceNumeric)
    if (!isNaN(parsed) && parsed > 0) {
      numeric = parsed
      currency = property.askingCurrency ? property.askingCurrency.toUpperCase() : destinationCurrency
    }
  }

  // 2. If askingPriceNumeric is missing or is obviously smaller than the price string (e.g. 255555 while price says AED 8.2M),
  // extract from human-readable price string
  if (property.price && typeof property.price === 'string') {
    const extracted = extractPriceAndCurrency(property.price, destinationCurrency)
    if (extracted) {
      if (!numeric || extracted.amount > numeric * 10) {
        numeric = extracted.amount
        currency = extracted.currency
      }
    }
  }

  if (!numeric || numeric <= 0 || !currency) {
    return null
  }

  // Convert to destination's native currency if different
  let nativeAmount = numeric
  if (currency !== destinationCurrency) {
    const rateTable = COUNTRY_FX_RATES[countrySlug.toLowerCase()]
    const rate = rateTable?.[currency] ?? 1.0
    nativeAmount = numeric * rate
  }

  return {
    nativeAmount,
    originalAmount: numeric,
    originalCurrency: currency,
  }
}
