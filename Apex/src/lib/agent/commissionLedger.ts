import { db } from '@/lib/db'
import { resolveDealCommission } from '@/lib/agent/financialCalculator'

export interface CommissionRecord {
  id: string
  dealRef: string
  propertyId: string
  propertyName: string
  propertySlug: string
  propertyCity: string
  propertyCountry: string
  mandateType: string
  salePrice: number
  currency: string
  agentCommissionPct: number
  soldAreaSqft: number | null
  commissionRatePerSqft: number | null
  commissionCurrency: string
  commissionAmount: number
  payoutCurrency: string | null
  exchangeRate: number | null
  remittedAmount: number | null
  dealStatus: string
  settlementStatus: 'SETTLED_OFFLINE' | 'PENDING_CLOSURE'
  settlementMethod: string
  settlementRef: string | null
  settlementDate: string | null
  closedAt: string
  timestamp: number
}

export interface CurrencyBreakdownItem {
  currency: string
  totalAmount: number
  settledAmount: number
  pendingAmount: number
  dealCount: number
}

export interface CommissionsSummary {
  closedDealsCount: number
  settledDealsCount: number
  pendingSettlementCount: number
  activeOpportunitiesCount: number
}

export interface PeriodCounts {
  '1m': number
  '3m': number
  '6m': number
  '1y': number
  all: number
}

export interface AgentCommissionLedgerData {
  summary: CommissionsSummary
  currencyBreakdown: CurrencyBreakdownItem[]
  periodCounts: PeriodCounts
  records: CommissionRecord[]
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000

function getPeriodCutoff(period: string, nowMs: number): number | null {
  switch (period) {
    case '1m':
      return nowMs - 30 * ONE_DAY_MS
    case '3m':
      return nowMs - 90 * ONE_DAY_MS
    case '6m':
      return nowMs - 180 * ONE_DAY_MS
    case '1y':
      return nowMs - 365 * ONE_DAY_MS
    case 'all':
    default:
      return null
  }
}

/**
 * Loads the authorized commission ledger for a single agent without altering
 * existing commission calculation logic or combining disparate currencies.
 */
export async function getAgentCommissionLedger(
  agentId: string,
  defaultCommissionPct: unknown,
  period: string = 'all'
): Promise<AgentCommissionLedgerData> {
  const [allDeals, activeOpportunitiesCount] = await Promise.all([
    db.deal.findMany({
      where: {
        OR: [
          { property: { agentId } },
          { submittedByAgentId: agentId },
        ],
      },
      include: {
        lead: {
          select: {
            assignedSqft: true,
            commissionRatePerSqft: true,
            commissionCurrency: true,
          },
        },
        property: {
          select: {
            id: true,
            name: true,
            slug: true,
            cityName: true,
            mandateType: true,
            askingCurrency: true,
            ownerExpectedPrice: true,
            agentCommissionPct: true,
            area: true,
            areaSqft: true,
            commissionRatePerSqft: true,
            country: {
              select: {
                name: true,
                displayName: true,
              },
            },
          },
        },
      },
      orderBy: [{ closedAt: 'desc' }, { createdAt: 'desc' }],
    }),
    db.property.count({
      where: {
        agentId,
        submissionStatus: 'APPROVED',
        isArchived: false,
        hasCompletedDeal: false,
      },
    }),
  ])

  const nowMs = Date.now()
  const periodCutoff = getPeriodCutoff(period, nowMs)

  const allRecords: CommissionRecord[] = allDeals.map((d) => {
    const salePrice = Number(d.actualSalePrice || d.property?.ownerExpectedPrice || 0)
    const pct = d.property?.agentCommissionPct !== null && d.property?.agentCommissionPct !== undefined
      ? Number(d.property.agentCommissionPct)
      : 0
    const resolved = resolveDealCommission({ ...d, fallbackPct: pct })
    const isCompleted = d.status === 'COMPLETED'
    const recordDate = d.closedAt
      ? new Date(d.closedAt)
      : d.transactionDate
        ? new Date(d.transactionDate)
        : new Date(d.createdAt)

    const dealCurrency = (
      d.saleCurrency ||
      d.property?.askingCurrency ||
      'AED'
    ).toUpperCase()
    const commissionCurrency = (resolved.currency || dealCurrency).toUpperCase()

    return {
      id: d.id,
      dealRef: d.dealRef,
      propertyId: d.propertyId,
      propertyName: d.property?.name || 'Private Mandate',
      propertySlug: d.property?.slug || '',
      propertyCity: d.property?.cityName || '—',
      propertyCountry:
        d.property?.country?.displayName || d.property?.country?.name || '',
      mandateType: d.property?.mandateType || 'EXCLUSIVE',
      salePrice,
      currency: dealCurrency,
      agentCommissionPct: pct,
      soldAreaSqft: resolved.sqft,
      commissionRatePerSqft: resolved.ratePerSqft,
      commissionCurrency,
      commissionAmount: resolved.amount,
      payoutCurrency: null,
      exchangeRate: null,
      remittedAmount: isCompleted ? resolved.amount : null,
      dealStatus: d.status,
      settlementStatus: isCompleted ? 'SETTLED_OFFLINE' : 'PENDING_CLOSURE',
      settlementMethod: 'Corporate Wire Remittance (Offline)',
      settlementRef: isCompleted ? `WIRE-APX-${d.dealRef}` : null,
      settlementDate: isCompleted && d.closedAt ? new Date(d.closedAt).toISOString() : null,
      closedAt: recordDate.toISOString(),
      timestamp: recordDate.getTime(),
    }
  })

  const filteredRecords = periodCutoff
    ? allRecords.filter((r) => r.timestamp >= periodCutoff)
    : allRecords

  const closedDealsCount = filteredRecords.filter((r) => r.commissionAmount > 0).length
  const settledDealsCount = filteredRecords.filter(
    (r) => r.settlementStatus === 'SETTLED_OFFLINE'
  ).length
  const pendingSettlementCount = filteredRecords.filter(
    (r) => r.settlementStatus !== 'SETTLED_OFFLINE'
  ).length

  // Group strictly by commissionCurrency (never mix currencies)
  const currencyMap = new Map<string, CurrencyBreakdownItem>()
  for (const r of filteredRecords) {
    const cur = r.commissionCurrency
    const existing = currencyMap.get(cur) || {
      currency: cur,
      totalAmount: 0,
      settledAmount: 0,
      pendingAmount: 0,
      dealCount: 0,
    }
    existing.totalAmount = Math.round((existing.totalAmount + r.commissionAmount) * 100) / 100
    if (r.settlementStatus === 'SETTLED_OFFLINE') {
      existing.settledAmount = Math.round((existing.settledAmount + r.commissionAmount) * 100) / 100
    } else {
      existing.pendingAmount = Math.round((existing.pendingAmount + r.commissionAmount) * 100) / 100
    }
    existing.dealCount += 1
    currencyMap.set(cur, existing)
  }

  const currencyBreakdown = Array.from(currencyMap.values()).sort(
    (a, b) => b.totalAmount - a.totalAmount
  )

  const periodCounts: PeriodCounts = {
    '1m': allRecords.filter((r) => r.timestamp >= nowMs - 30 * ONE_DAY_MS).length,
    '3m': allRecords.filter((r) => r.timestamp >= nowMs - 90 * ONE_DAY_MS).length,
    '6m': allRecords.filter((r) => r.timestamp >= nowMs - 180 * ONE_DAY_MS).length,
    '1y': allRecords.filter((r) => r.timestamp >= nowMs - 365 * ONE_DAY_MS).length,
    all: allRecords.length,
  }

  return {
    summary: {
      closedDealsCount,
      settledDealsCount,
      pendingSettlementCount,
      activeOpportunitiesCount,
    },
    currencyBreakdown,
    periodCounts,
    records: filteredRecords,
  }
}
