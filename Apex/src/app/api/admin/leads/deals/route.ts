import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, PERMISSIONS } from '@/lib/rbac'
import { DealStatus, Prisma } from '@prisma/client'

/**
 * GET /api/admin/leads/deals
 * Returns lead-linked deals & closed property transactions with multi-currency
 * revenue aggregation via ExchangeRate and DealFinancialAdjustment awareness.
 */
export async function GET(request: NextRequest) {
  const auth = await requirePermission(request, PERMISSIONS.LEADS_READ)
  if (auth instanceof Response) return auth

  try {
    const sp = request.nextUrl.searchParams
    const statusFilter = (sp.get('status') || 'ALL').trim().toUpperCase()
    const search = sp.get('search')?.trim()
    const onlyLeadLinked = sp.get('onlyLeadLinked') !== 'false'

    const where: Prisma.DealWhereInput = {}
    if (onlyLeadLinked) {
      where.leadId = { not: null }
    }

    if (statusFilter === 'COMPLETED') {
      where.status = DealStatus.COMPLETED
    } else if (statusFilter === 'ACTIVE') {
      where.status = {
        in: [DealStatus.INQUIRY, DealStatus.CONTACTED, DealStatus.OFFER_MADE, DealStatus.UNDER_CONTRACT],
      }
    } else if (statusFilter === 'LOST') {
      where.status = DealStatus.LOST
    }

    if (search) {
      where.OR = [
        { dealRef: { contains: search, mode: 'insensitive' } },
        { buyerName: { contains: search, mode: 'insensitive' } },
        { buyerContact: { contains: search, mode: 'insensitive' } },
        { property: { name: { contains: search, mode: 'insensitive' } } },
        { lead: { name: { contains: search, mode: 'insensitive' } } },
        { lead: { leadRef: { contains: search, mode: 'insensitive' } } },
      ]
    }

    const [deals, exchangeRates] = await Promise.all([
      db.deal.findMany({
        where,
        include: {
          lead: {
            select: { id: true, leadRef: true, name: true, email: true, phone: true, status: true, country: true },
          },
          property: {
            select: {
              id: true,
              name: true,
              slug: true,
              cityName: true,
              country: { select: { name: true, slug: true } },
            },
          },
          closedBy: { select: { id: true, name: true, email: true } },
          submittedByAgent: { select: { id: true, name: true, agentCode: true } },
          adjustments: { orderBy: { adjustmentSequence: 'desc' }, take: 1 },
        },
        orderBy: [{ closedAt: 'desc' }, { createdAt: 'desc' }],
      }),
      db.exchangeRate.findMany({
        orderBy: { createdAt: 'desc' },
      }),
    ])

    const rateMap = new Map<string, number>()
    for (const rate of exchangeRates) {
      const key = rate.fromCurrency.toUpperCase()
      if (!rateMap.has(key)) {
        rateMap.set(key, Number(rate.rateToBase))
      }
    }

    let totalRevenueBase = 0
    let completedDeals = 0
    let activeDeals = 0
    const byCurrency: Record<string, { currency: string; amount: number; count: number }> = {}

    const enrichedDeals = deals.map((deal) => {
      const latestAdj = deal.adjustments[0]
      const effectivePrice = latestAdj
        ? Number(latestAdj.adjustedSalePrice)
        : deal.actualSalePrice !== null
          ? Number(deal.actualSalePrice)
          : null
      const effectiveCurrency = (
        latestAdj?.adjustedCurrency ||
        deal.saleCurrency ||
        ''
      ).toUpperCase()

      let baseEquivalent: number | null =
        deal.actualSalePriceBase !== null ? Number(deal.actualSalePriceBase) : null

      if (baseEquivalent === null && effectivePrice !== null && effectiveCurrency) {
        const rate = rateMap.get(effectiveCurrency)
        if (rate) {
          baseEquivalent = Number((effectivePrice * rate).toFixed(2))
        } else if (effectiveCurrency === 'USD') {
          baseEquivalent = effectivePrice
        }
      }

      if (deal.status === DealStatus.COMPLETED) {
        completedDeals += 1
        if (baseEquivalent !== null) {
          totalRevenueBase += baseEquivalent
        }
        if (effectivePrice !== null && effectiveCurrency) {
          if (!byCurrency[effectiveCurrency]) {
            byCurrency[effectiveCurrency] = { currency: effectiveCurrency, amount: 0, count: 0 }
          }
          byCurrency[effectiveCurrency].amount += effectivePrice
          byCurrency[effectiveCurrency].count += 1
        }
      } else if (deal.status !== DealStatus.LOST) {
        activeDeals += 1
      }

      return {
        ...deal,
        effectivePrice,
        effectiveCurrency: effectiveCurrency || null,
        baseEquivalent,
      }
    })

    return NextResponse.json({
      deals: enrichedDeals,
      summary: {
        totalDeals: enrichedDeals.length,
        completedDeals,
        activeDeals,
        totalRevenueBase: Number(totalRevenueBase.toFixed(2)),
        byCurrency: Object.values(byCurrency).map((item) => ({
          ...item,
          amount: Number(item.amount.toFixed(2)),
        })),
      },
    })
  } catch (error) {
    console.error('Error loading lead deals & revenue:', error)
    return NextResponse.json({ error: 'Failed to load deals and revenue.' }, { status: 500 })
  }
}
