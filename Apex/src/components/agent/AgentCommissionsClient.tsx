'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Building,
  CheckCircle2,
  Clock,
  ArrowRight,
  Info,
  X,
  ChevronRight,
  Globe2,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'
import { formatCurrencyAmount } from '@/lib/currency'
import type {
  CommissionRecord,
  CurrencyBreakdownItem,
  CommissionsSummary,
  PeriodCounts,
} from '@/lib/agent/commissionLedger'

export type {
  CommissionRecord,
  CurrencyBreakdownItem,
  CommissionsSummary,
  PeriodCounts,
}

interface AgentCommissionsClientProps {
  agent: {
    id: string
    agentCode: string
    name: string
    email?: string
    phone?: string
    avatarUrl?: string | null
    agencyName?: string | null
    verificationStatus: string
  }
  initialSummary: CommissionsSummary
  initialCurrencyBreakdown: CurrencyBreakdownItem[]
  initialRecords: CommissionRecord[]
  initialPeriodCounts: PeriodCounts
}

const PERIOD_TABS = [
  { id: '1m', label: '1 Month' },
  { id: '3m', label: '3 Months' },
  { id: '6m', label: '6 Months' },
  { id: '1y', label: '1 Year' },
  { id: 'all', label: 'All Time' },
] as const

function formatShortDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function AgentCommissionsClient({
  agent,
  initialSummary,
  initialCurrencyBreakdown,
  initialRecords,
  initialPeriodCounts,
}: AgentCommissionsClientProps) {
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all')
  const [records, setRecords] = useState<CommissionRecord[]>(initialRecords)
  const [summary, setSummary] = useState<CommissionsSummary>(initialSummary)
  const [currencyBreakdown, setCurrencyBreakdown] = useState<CurrencyBreakdownItem[]>(
    initialCurrencyBreakdown
  )
  const [periodCounts, setPeriodCounts] = useState<PeriodCounts>(initialPeriodCounts)
  const [loading, setLoading] = useState(false)
  const [showProtocolInfo, setShowProtocolInfo] = useState(false)
  const [selectedRecord, setSelectedRecord] = useState<CommissionRecord | null>(null)

  async function handlePeriodChange(p: string) {
    setSelectedPeriod(p)
    setLoading(true)
    try {
      const res = await fetch(`/api/agent/commissions?period=${p}`, {
        cache: 'no-store',
      })
      if (res.ok) {
        const data = await res.json()
        setSummary(data.summary)
        setCurrencyBreakdown(data.currencyBreakdown || [])
        setRecords(data.records || [])
        setPeriodCounts(data.periodCounts)
        setSelectedRecord(null)
      }
    } catch (e) {
      console.error('Failed to change commission period filter', e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AgentLayoutShell agent={agent}>
      <div className="space-y-6 font-sans">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#0B1320]/10">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-serif text-[#0B1320] tracking-tight">
                My Commission Ledger
              </h1>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowProtocolInfo((prev) => !prev)}
                  aria-label="Settlement protocol information"
                  title="Corporate settlement protocol"
                  className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-[#0B1320]/15 bg-white text-[#0B1320]/60 hover:text-[#0B1320] hover:border-[#0B1320]/30 transition cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
                {showProtocolInfo && (
                  <div className="absolute left-0 sm:left-auto sm:right-0 top-8 z-30 w-72 sm:w-80 rounded-xl border border-[#0B1320]/15 bg-white p-3.5 shadow-lg text-xs text-[#0B1320]/80 leading-relaxed">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-[#0B1320]">
                        Settlement Protocol
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowProtocolInfo(false)}
                        className="text-[#0B1320]/50 hover:text-[#0B1320] cursor-pointer"
                        aria-label="Close settlement info"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p>
                      Commissions are recorded in each deal&apos;s designated commission currency without mixing currencies. Upon conveyance clearance, Corporate Treasury executes offline wire settlement and records remittance references here.
                    </p>
                  </div>
                )}
              </div>
            </div>
            <p className="text-xs text-[#0B1320]/60">
              International deal commissions, currency-isolated balances, and offline wire settlements.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/agent/properties?status=APPROVED"
              className="px-3.5 py-2 rounded-lg border border-[#0B1320]/15 bg-white text-[#0B1320] text-xs font-medium hover:bg-[#0B1320]/5 transition"
            >
              View Active Portfolio
            </Link>
          </div>
        </div>

        {/* Period Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-white border border-[#0B1320]/10 rounded-xl shadow-xs overflow-x-auto max-w-full sm:w-max [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {PERIOD_TABS.map((tab) => {
            const count = periodCounts[tab.id as keyof PeriodCounts] || 0
            const active = selectedPeriod === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handlePeriodChange(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#0B1320] text-white'
                    : 'text-[#0B1320]/70 hover:bg-[#0B1320]/5 hover:text-[#0B1320]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    active ? 'bg-white/20 text-white' : 'bg-[#0B1320]/10 text-[#0B1320]/80'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* 4 Status-Oriented Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-white rounded-xl border border-[#0B1320]/10 shadow-xs space-y-1">
            <span className="text-xs font-medium text-[#0B1320]/65 block">
              Closed Deals
            </span>
            <div className="text-2xl font-serif font-semibold text-[#0B1320] tabular-nums">
              {summary.closedDealsCount}
            </div>
            <p className="text-[11px] text-[#0B1320]/50">
              Commission-bearing transactions
            </p>
          </div>

          <div className="p-4 bg-white rounded-xl border border-emerald-200/80 shadow-xs space-y-1">
            <span className="text-xs font-medium text-emerald-800 block">
              Settled Deals
            </span>
            <div className="text-2xl font-serif font-semibold text-emerald-950 tabular-nums">
              {summary.settledDealsCount}
            </div>
            <p className="text-[11px] text-emerald-700/80">
              Payment completed
            </p>
          </div>

          <div className="p-4 bg-white rounded-xl border border-amber-200/80 shadow-xs space-y-1">
            <span className="text-xs font-medium text-amber-800 block">
              Pending Settlement
            </span>
            <div className="text-2xl font-serif font-semibold text-amber-950 tabular-nums">
              {summary.pendingSettlementCount}
            </div>
            <p className="text-[11px] text-amber-700/80">
              Awaiting payment confirmation
            </p>
          </div>

          <div className="p-4 bg-white rounded-xl border border-sky-200/80 shadow-xs space-y-1">
            <span className="text-xs font-medium text-sky-900 block">
              Active Opportunities
            </span>
            <div className="text-2xl font-serif font-semibold text-[#0B1320] tabular-nums">
              {summary.activeOpportunitiesCount}
            </div>
            <p className="text-[11px] text-sky-800/75">
              Approved live mandates
            </p>
          </div>
        </div>

        {/* Commission by Currency */}
        <div className="bg-white rounded-xl border border-[#0B1320]/10 shadow-xs p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-serif font-semibold text-[#0B1320] flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-[#0B1320]/60" />
                <span>Commission by Currency</span>
              </h2>
              <p className="text-[11px] text-[#0B1320]/50 mt-0.5">
                Totals shown separately in each transaction&apos;s commission currency without cross-currency aggregation.
              </p>
            </div>
          </div>

          {currencyBreakdown.length === 0 ? (
            <p className="text-xs text-[#0B1320]/50 py-3">
              No currency commissions recorded for the selected period.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {currencyBreakdown.map((item) => (
                <div
                  key={item.currency}
                  className="rounded-lg border border-[#0B1320]/10 bg-[#FAF8F5] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-[#0B1320] tracking-wide">
                      {item.currency}
                    </span>
                    <span className="text-[10px] font-mono text-[#0B1320]/55">
                      {item.dealCount} {item.dealCount === 1 ? 'deal' : 'deals'}
                    </span>
                  </div>

                  <div className="text-base font-serif font-semibold text-[#0B1320] tabular-nums">
                    {formatCurrencyAmount(item.totalAmount, item.currency)}
                  </div>

                  <div className="pt-2 border-t border-[#0B1320]/10 grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-[#0B1320]/50 block text-[10px]">Settled</span>
                      <span className="font-mono font-medium text-emerald-800 tabular-nums">
                        {formatCurrencyAmount(item.settledAmount, item.currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#0B1320]/50 block text-[10px]">Pending</span>
                      <span className="font-mono font-medium text-amber-800 tabular-nums">
                        {formatCurrencyAmount(item.pendingAmount, item.currency)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Commission Remittance Ledger */}
        <div className="bg-white rounded-xl border border-[#0B1320]/10 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#0B1320]/10 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-serif font-semibold text-[#0B1320]">
                Commission Remittance Ledger
              </h2>
              <p className="text-xs text-[#0B1320]/50 mt-0.5">
                Select any transaction row to inspect full deal, currency, and settlement details.
              </p>
            </div>
            <span className="text-[11px] font-mono text-[#0B1320]/50">
              {records.length} {records.length === 1 ? 'transaction' : 'transactions'}
            </span>
          </div>

          {loading ? (
            <div className="py-16 text-center text-xs text-[#0B1320]/50">
              Loading remittance ledger...
            </div>
          ) : records.length === 0 ? (
            <div className="py-16 text-center space-y-3 px-4">
              <Building className="w-8 h-8 text-[#0B1320]/20 mx-auto" />
              <p className="text-xs text-[#0B1320]/60 max-w-sm mx-auto">
                No commission-bearing transactions recorded for this period. As deals close, your commission entries and wire settlements will appear here.
              </p>
              <Link
                href="/agent/properties"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition"
              >
                <span>Check Submissions</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div>
              {/* MOBILE LEDGER CARD LIST */}
              <div className="block md:hidden divide-y divide-[#0B1320]/10">
                {records.map((r) => {
                  const isSettled = r.settlementStatus === 'SETTLED_OFFLINE'
                  const locationText = [r.propertyCity, r.propertyCountry]
                    .filter((v) => v && v !== '—')
                    .join(', ')

                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRecord(r)}
                      className="w-full text-left p-4 space-y-3 hover:bg-[#0B1320]/[0.02] transition cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="font-semibold text-[#0B1320] text-sm truncate">
                            {r.propertyName}
                          </h4>
                          <div className="font-mono text-[11px] text-[#0B1320]/55 mt-0.5">
                            {r.dealRef}
                            {locationText ? ` · ${locationText}` : ''}
                          </div>
                        </div>
                        <div className="shrink-0">
                          {isSettled ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Settled
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                              <Clock className="w-3 h-3 text-amber-600" />
                              Pending
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs p-2.5 rounded-lg bg-[#FAF8F5] border border-[#0B1320]/5">
                        <div>
                          <span className="text-[10px] font-mono text-[#0B1320]/50 uppercase block">
                            Deal Value
                          </span>
                          <span className="font-mono font-medium text-[#0B1320]">
                            {r.currency} {r.salePrice.toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono text-[#0B1320]/50 uppercase block">
                            Commission Earned
                          </span>
                          <span className="font-mono font-semibold text-emerald-800">
                            {r.commissionCurrency}{' '}
                            {r.commissionAmount.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[#0B1320]/60 font-mono">
                        <span>Closed: {formatShortDate(r.closedAt)}</span>
                        <span className="inline-flex items-center gap-1 text-[#0B1320]/70 font-sans font-medium">
                          Details <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* DESKTOP & TABLET LEDGER TABLE */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs text-[#0B1320]">
                  <thead className="bg-[#0B1320]/[0.02] border-b border-[#0B1320]/10 text-[11px] uppercase tracking-wider text-[#0B1320]/60 font-semibold">
                    <tr>
                      <th className="py-3 px-4">Deal &amp; Property</th>
                      <th className="py-3 px-4 whitespace-nowrap">Closing Date</th>
                      <th className="py-3 px-4 whitespace-nowrap">Deal Value</th>
                      <th className="py-3 px-4 whitespace-nowrap">Agent Commission</th>
                      <th className="py-3 px-4 whitespace-nowrap">Commission Earned</th>
                      <th className="py-3 px-4 whitespace-nowrap">Settlement Date</th>
                      <th className="py-3 px-4 whitespace-nowrap">Settlement Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0B1320]/5">
                    {records.map((r) => {
                      const isSettled = r.settlementStatus === 'SETTLED_OFFLINE'
                      const locationText = [r.propertyCity, r.propertyCountry]
                        .filter((v) => v && v !== '—')
                        .join(', ')

                      return (
                        <tr
                          key={r.id}
                          onClick={() => setSelectedRecord(r)}
                          className="hover:bg-[#FAF8F5] transition cursor-pointer"
                        >
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#0B1320]">
                              {r.propertyName}
                            </div>
                            <div className="font-mono text-[11px] text-[#0B1320]/55 mt-0.5">
                              {r.dealRef}
                              {locationText ? ` · ${locationText}` : ''}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-[#0B1320]/75 font-mono text-[11px] whitespace-nowrap">
                            {formatShortDate(r.closedAt)}
                          </td>
                          <td className="py-3.5 px-4 font-mono font-medium whitespace-nowrap tabular-nums">
                            {r.currency} {r.salePrice.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#0B1320]/85 whitespace-nowrap">
                            {r.soldAreaSqft && r.commissionRatePerSqft
                              ? `${r.soldAreaSqft.toLocaleString()} sqft × ${formatCurrencyAmount(
                                  r.commissionRatePerSqft,
                                  r.commissionCurrency
                                )}/sqft`
                              : `${r.agentCommissionPct}%`}
                          </td>
                          <td className="py-3.5 px-4 font-mono font-semibold text-[#0B1320] whitespace-nowrap tabular-nums">
                            {r.commissionCurrency}{' '}
                            {r.commissionAmount.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-[#0B1320]/70 whitespace-nowrap">
                            {isSettled && r.settlementDate
                              ? formatShortDate(r.settlementDate)
                              : 'Pending'}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {isSettled ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                Settled &amp; Remitted
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                                <Clock className="w-3 h-3 text-amber-600" />
                                Pending
                              </span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transaction Details Drawer */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0B1320]/40 backdrop-blur-[1px]">
          <div
            className="fixed inset-0"
            onClick={() => setSelectedRecord(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="Commission Transaction Details"
            className="relative z-10 w-full sm:w-[440px] max-w-full h-full bg-white shadow-2xl border-l border-[#0B1320]/10 flex flex-col"
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#0B1320]/10 bg-[#FAF8F5]">
              <div className="min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#0B1320]/50 block">
                  Commission Voucher
                </span>
                <h3 className="text-base font-serif font-semibold text-[#0B1320] truncate">
                  {selectedRecord.propertyName}
                </h3>
                <p className="text-[11px] font-mono text-[#0B1320]/60 mt-0.5">
                  {selectedRecord.dealRef}
                  {selectedRecord.propertyCity !== '—'
                    ? ` · ${[selectedRecord.propertyCity, selectedRecord.propertyCountry]
                        .filter(Boolean)
                        .join(', ')}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                aria-label="Close transaction details"
                className="p-1.5 rounded-lg text-[#0B1320]/60 hover:text-[#0B1320] hover:bg-[#0B1320]/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* Highlighted Commission Summary */}
              <div className="rounded-xl border border-[#0B1320]/10 bg-[#FAF8F5] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[#0B1320]/60">
                    Total Commission Earned
                  </span>
                  {selectedRecord.settlementStatus === 'SETTLED_OFFLINE' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Settled &amp; Remitted
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                      <Clock className="w-3 h-3 text-amber-600" />
                      Pending
                    </span>
                  )}
                </div>
                <div className="text-2xl font-serif font-semibold text-[#0B1320] tabular-nums">
                  {selectedRecord.commissionCurrency}{' '}
                  {selectedRecord.commissionAmount.toLocaleString()}
                </div>
                <div className="text-[11px] font-mono text-[#0B1320]/60">
                  Commission Currency: {selectedRecord.commissionCurrency}
                </div>
              </div>

              {/* Deal & Currency Breakdown */}
              <div className="space-y-2.5">
                <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#0B1320]/55 font-semibold">
                  Transaction &amp; Currency Breakdown
                </h4>
                <div className="divide-y divide-[#0B1320]/5 rounded-xl border border-[#0B1320]/10 bg-white">
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-[#0B1320]/60">Closing Date</span>
                    <span className="font-mono font-medium text-[#0B1320]">
                      {formatShortDate(selectedRecord.closedAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-[#0B1320]/60">Deal Value</span>
                    <span className="font-mono font-medium text-[#0B1320]">
                      {selectedRecord.currency} {selectedRecord.salePrice.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-[#0B1320]/60">Deal Currency</span>
                    <span className="font-mono font-semibold text-[#0B1320]">
                      {selectedRecord.currency}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
                    <span className="text-[#0B1320]/60">Agreed Commission Rate</span>
                    <span className="font-mono font-medium text-[#0B1320] text-right">
                      {selectedRecord.soldAreaSqft && selectedRecord.commissionRatePerSqft
                        ? `${selectedRecord.soldAreaSqft.toLocaleString()} sqft × ${formatCurrencyAmount(
                            selectedRecord.commissionRatePerSqft,
                            selectedRecord.commissionCurrency
                          )}/sqft`
                        : `${selectedRecord.agentCommissionPct}%`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-[#0B1320]/60">Commission Currency</span>
                    <span className="font-mono font-semibold text-[#0B1320]">
                      {selectedRecord.commissionCurrency}
                    </span>
                  </div>
                </div>
              </div>

              {/* Settlement & Payout Details */}
              <div className="space-y-2.5">
                <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#0B1320]/55 font-semibold">
                  Payout &amp; Settlement
                </h4>
                <div className="divide-y divide-[#0B1320]/5 rounded-xl border border-[#0B1320]/10 bg-white">
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-[#0B1320]/60">Payout Currency</span>
                    <span className="font-mono font-medium text-[#0B1320]">
                      {selectedRecord.payoutCurrency ||
                        `${selectedRecord.commissionCurrency} (Same as Commission)`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-[#0B1320]/60">Exchange Rate</span>
                    <span className="font-mono text-[#0B1320]/75">
                      {selectedRecord.exchangeRate !== null
                        ? selectedRecord.exchangeRate
                        : 'Not recorded'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-[#0B1320]/60">Actual Amount Remitted</span>
                    <span className="font-mono font-semibold text-[#0B1320]">
                      {selectedRecord.remittedAmount !== null
                        ? `${selectedRecord.payoutCurrency || selectedRecord.commissionCurrency} ${selectedRecord.remittedAmount.toLocaleString()}`
                        : 'Pending settlement'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-[#0B1320]/60">Settlement Date</span>
                    <span className="font-mono text-[#0B1320]">
                      {selectedRecord.settlementDate
                        ? formatShortDate(selectedRecord.settlementDate)
                        : 'Pending'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
                    <span className="text-[#0B1320]/60">Remittance Reference</span>
                    <span className="font-mono text-[#0B1320] text-right break-all">
                      {selectedRecord.settlementRef || 'Pending remittance'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[#0B1320]/10 bg-[#FAF8F5] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="px-4 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AgentLayoutShell>
  )
}
