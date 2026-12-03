import { NextRequest, NextResponse } from 'next/server'
import { requireVerifiedAgent } from '@/lib/agent/agentLeadAuth'
import { db } from '@/lib/db'
import { Prisma } from '@prisma/client'

export const dynamic = 'force-dynamic'

// Reference USD rates used only when ExchangeRate table has no entry for a currency
const FALLBACK_USD_RATES: Record<string, number> = {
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

/**
 * GET /api/agent/properties/inventory
 * Read-only search of existing published, unsold Apex Pacific property inventory
 * across all countries & currencies, with optional multi-currency budget (+tolerance%) filter.
 */
export async function GET(request: NextRequest) {
  const agentOrRes = await requireVerifiedAgent(request)
  if (agentOrRes instanceof NextResponse) return agentOrRes

  try {
    const sp = request.nextUrl.searchParams
    const search = sp.get('search')?.trim()
    const country = sp.get('country')?.trim()
    const currency = sp.get('currency')?.trim().toUpperCase()
    const budgetRaw = sp.get('budget')?.trim()
    const budgetCurrency = (sp.get('budgetCurrency') || 'USD').trim().toUpperCase()
    const tolerancePct = Math.min(100, Math.max(0, Number(sp.get('tolerancePct') ?? 20) || 20))
    const budgetNum = budgetRaw ? Number(budgetRaw) : null

    const where: Prisma.PropertyWhereInput = {
      isArchived: false,
      isPublished: true,
      hasCompletedDeal: false,
    }

    if (currency && currency !== 'ALL') {
      where.askingCurrency = currency
    }

    if (country && country !== 'ALL') {
      where.country = {
        OR: [
          { name: { equals: country, mode: 'insensitive' } },
          { slug: { equals: country, mode: 'insensitive' } },
        ],
      }
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { cityName: { contains: search, mode: 'insensitive' } },
        { type: { contains: search, mode: 'insensitive' } },
        { country: { name: { contains: search, mode: 'insensitive' } } },
      ]
    }

    const [propertiesRaw, exchangeRates] = await Promise.all([
      db.property.findMany({
        where,
        select: {
          id: true,
          name: true,
          slug: true,
          cityName: true,
          locationLine: true,
          shortDescription: true,
          description: true,
          highlights: true,
          mainImage: true,
          type: true,
          beds: true,
          baths: true,
          area: true,
          price: true,
          askingPriceNumeric: true,
          askingCurrency: true,
          isPOA: true,
          country: { select: { id: true, name: true, slug: true } },
        },
        orderBy: { name: 'asc' },
        take: 150,
      }),
      db.exchangeRate.findMany({ orderBy: { createdAt: 'desc' } }),
    ])

    const rateToBase = new Map<string, number>()
    for (const r of exchangeRates) {
      const k = r.fromCurrency.toUpperCase()
      if (!rateToBase.has(k)) rateToBase.set(k, Number(r.rateToBase))
    }

    const getUsdRate = (code: string) => rateToBase.get(code) ?? FALLBACK_USD_RATES[code] ?? 1
    const budgetInBase =
      budgetNum !== null && Number.isFinite(budgetNum) && budgetNum > 0
        ? budgetNum * getUsdRate(budgetCurrency)
        : null
    const maxAllowedInBase =
      budgetInBase !== null ? budgetInBase * (1 + tolerancePct / 100) : null

    const mapped = propertiesRaw.map((p) => {
      const numPrice = p.askingPriceNumeric !== null ? Number(p.askingPriceNumeric) : null
      const propCur = (p.askingCurrency || 'USD').toUpperCase()
      const priceInBase = numPrice !== null ? numPrice * getUsdRate(propCur) : null
      const convertedPriceInBudgetCurrency =
        priceInBase !== null ? Math.round(priceInBase / getUsdRate(budgetCurrency)) : null

      return {
        ...p,
        askingPriceNumeric: numPrice,
        convertedPriceInBudgetCurrency,
        budgetCurrency,
        _priceInBase: priceInBase,
      }
    })

    const filtered =
      maxAllowedInBase !== null
        ? mapped
            .filter((p) => p._priceInBase !== null && p._priceInBase <= maxAllowedInBase)
            .sort((a, b) => (a._priceInBase || 0) - (b._priceInBase || 0))
        : mapped

    const properties = filtered.map(({ _priceInBase, ...rest }) => rest)

    return NextResponse.json({ success: true, properties })
  } catch (error) {
    console.error('Error searching property inventory:', error)
    return NextResponse.json({ success: false, error: 'Failed to load property inventory.' }, { status: 500 })
  }
}
