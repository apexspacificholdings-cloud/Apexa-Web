export const SUPPORTED_CURRENCIES = [
  { code: 'AED', label: 'AED (UAE Dirham)' },
  { code: 'USD', label: 'USD (US Dollar)' },
  { code: 'EUR', label: 'EUR (Euro)' },
  { code: 'GBP', label: 'GBP (British Pound)' },
  { code: 'INR', label: 'INR (Indian Rupee)' },
  { code: 'GEL', label: 'GEL (Georgian Lari)' },
  { code: 'SAR', label: 'SAR (Saudi Riyal)' },
  { code: 'QAR', label: 'QAR (Qatari Riyal)' },
  { code: 'SGD', label: 'SGD (Singapore Dollar)' },
  { code: 'CHF', label: 'CHF (Swiss Franc)' },
  { code: 'AUD', label: 'AUD (Australian Dollar)' },
  { code: 'CAD', label: 'CAD (Canadian Dollar)' },
] as const

/**
 * Formats a numeric amount using the explicit ISO currency code.
 * Falls back safely to "<CODE> <amount>" if Intl rejects a custom code.
 */
export function formatCurrencyAmount(amount: number, currencyCode?: string | null): string {
  const code = (currencyCode || 'USD').trim().toUpperCase()
  const safeAmount = Number.isFinite(amount) ? amount : 0
  try {
    return safeAmount.toLocaleString('en-US', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 0,
    })
  } catch {
    return `${code} ${Math.round(safeAmount).toLocaleString('en-US')}`
  }
}

/**
 * Formats a map of currency -> total amount into a concise display string.
 * Returns "—" when no currency totals exist yet.
 */
export function formatMultiCurrencyTotals(
  byCurrency?: Record<string, number> | null,
  emptyLabel = '—'
): string {
  if (!byCurrency) return emptyLabel
  const entries = Object.entries(byCurrency).filter(([, val]) => Number(val) > 0)
  if (entries.length === 0) return emptyLabel
  return entries
    .map(([code, val]) => formatCurrencyAmount(val, code))
    .join(' + ')
}
