'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Award,
  Calendar,
  Building,
  CheckCircle2,
  Clock,
  ArrowRight,
  TrendingUp,
  Download,
  Info,
  ExternalLink,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'
import { formatCurrencyAmount, formatMultiCurrencyTotals } from '@/lib/currency'

export interface CommissionRecord {
  id: string
  dealRef: string
  propertyId: string
  propertyName: string
  propertySlug: string
  propertyCity: string
  mandateType: string
  salePrice: number
  currency: string
  agentCommissionPct: number
  soldAreaSqft?: number | null
  commissionRatePerSqft?: number | null
  commissionCurrency?: string | null
  commissionAmount: number
  dealStatus: string
  settlementStatus: string
  settlementMethod: string
  settlementRef: string
  closedAt: string
}

export interface CommissionsSummary {
  totalCommissionEarned: number
  totalSettledOffline: number
  totalPendingAudit: number
  totalPipelineEst: number
  currency: string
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
  initialRecords: CommissionRecord[]
  initialPeriodCounts: {
    '1m': number
    '3m': number
    '6m': number
    '1y': number
    all: number
  }
}

export default function AgentCommissionsClient({
  agent,
  initialSummary,
  initialRecords,
  initialPeriodCounts,
}: AgentCommissionsClientProps) {
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all')
  const [records, setRecords] = useState<CommissionRecord[]>(initialRecords)
  const [summary, setSummary] = useState<CommissionsSummary>(initialSummary)
  const [periodCounts, setPeriodCounts] = useState(initialPeriodCounts)
  const [loading, setLoading] = useState(false)

  async function handlePeriodChange(p: string) {
    setSelectedPeriod(p)
    setLoading(true)
    try {
      const res = await fetch(`/api/agent/commissions?period=${p}`)
      if (res.ok) {
        const data = await res.json()
        setSummary(data.summary)
        setRecords(data.records)
        setPeriodCounts(data.periodCounts)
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
          <div>
            <div className="flex items-center gap-2">
              <Award className="w-6 h-6 text-[#0B1320]/80" />
              <h1 className="text-2xl sm:text-3xl font-serif text-[#0B1320]">
                My Commission Ledger
              </h1>
            </div>
            <p className="text-xs text-[#0B1320]/60 mt-1">
              Performance remuneration, offline banking settlements, and deal commission breakdown.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/agent/properties?status=APPROVED"
              className="px-3.5 py-2 rounded-lg border border-[#0B1320]/15 text-[#0B1320] text-xs font-medium hover:bg-[#0B1320]/5 transition"
            >
              View Active Portfolio
            </Link>
          </div>
        </div>

        {/* Offline Remittance Governance Notice */}
        <div className="p-4 bg-sky-50 border border-sky-200 rounded-xl flex items-start gap-3 shadow-sm">
          <Info className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
          <div className="text-xs text-sky-950 leading-relaxed">
            <span className="font-semibold text-sky-900 block mb-0.5">
              Corporate Settlement Protocol
            </span>
            All broker commissions are recorded in the transacted property&apos;s local currency (e.g., AED, AUD, GEL, USD). Upon conveyance clearance, Corporate Treasury contacts you directly to execute offline wire settlement in your local payout currency (e.g., INR). Remittance reference IDs are reflected in your ledger below.
          </div>
        </div>

        {/* Period Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-white border border-[#0B1320]/10 rounded-xl shadow-sm overflow-x-auto w-full sm:w-max">
          {[
            { id: '1m', label: '1 Month' },
            { id: '3m', label: '3 Months' },
            { id: '6m', label: '6 Months' },
            { id: '1y', label: '1 Year' },
            { id: 'all', label: 'All Time' },
          ].map((tab) => {
            const count = periodCounts[tab.id as keyof typeof periodCounts] || 0
            const active = selectedPeriod === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => handlePeriodChange(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap ${
                  active
                    ? 'bg-[#0B1320] text-white shadow-sm'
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

        {/* Remuneration Metric Cards */}
        {(() => {
          const sumByCur = (filterFn?: (r: CommissionRecord) => boolean) => {
            const map: Record<string, number> = {}
            for (const r of records) {
              if (filterFn && !filterFn(r)) continue
              const cur = (r.commissionCurrency || r.currency || summary.currency || 'INR').toUpperCase()
              map[cur] = (map[cur] || 0) + Number(r.commissionAmount || 0)
            }
            return map
          }
          const earnedText = records.length > 0
            ? formatMultiCurrencyTotals(sumByCur(), '—')
            : (summary.totalCommissionEarned > 0 ? formatCurrencyAmount(summary.totalCommissionEarned, summary.currency) : '—')
          const settledText = records.length > 0
            ? formatMultiCurrencyTotals(sumByCur((r) => r.settlementStatus === 'SETTLED_OFFLINE'), '—')
            : (summary.totalSettledOffline > 0 ? formatCurrencyAmount(summary.totalSettledOffline, summary.currency) : '—')
          const pendingText = records.length > 0
            ? formatMultiCurrencyTotals(sumByCur((r) => r.settlementStatus !== 'SETTLED_OFFLINE'), '—')
            : (summary.totalPendingAudit > 0 ? formatCurrencyAmount(summary.totalPendingAudit, summary.currency) : '—')
          const pipelineText = summary.totalPipelineEst > 0
            ? formatCurrencyAmount(summary.totalPipelineEst, records[0]?.currency || summary.currency)
            : '—'

          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 bg-white rounded-xl border border-[#0B1320]/10 shadow-sm space-y-1">
                <div className="flex items-center justify-between text-xs text-[#0B1320]/60">
                  <span>Total Earned</span>
                  <Award className="w-4 h-4 text-[#0B1320]/50" />
                </div>
                <div className="text-xl sm:text-2xl font-serif font-bold text-[#0B1320] truncate" title={earnedText}>
                  {earnedText}
                </div>
                <p className="text-[11px] text-[#0B1320]/50">Transacted mandate closures</p>
              </div>

              <div className="p-5 bg-white rounded-xl border border-emerald-200/80 bg-emerald-50/20 shadow-sm space-y-1">
                <div className="flex items-center justify-between text-xs text-emerald-800">
                  <span className="font-medium">Settled Offline</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-xl sm:text-2xl font-serif font-bold text-emerald-950 truncate" title={settledText}>
                  {settledText}
                </div>
                <p className="text-[11px] text-emerald-700/70">Wire remittance completed</p>
              </div>

              <div className="p-5 bg-white rounded-xl border border-amber-200/80 bg-amber-50/20 shadow-sm space-y-1">
                <div className="flex items-center justify-between text-xs text-amber-800">
                  <span className="font-medium">Pending Escrow</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-xl sm:text-2xl font-serif font-bold text-amber-950 truncate" title={pendingText}>
                  {pendingText}
                </div>
                <p className="text-[11px] text-amber-700/70">Awaiting conveyance clearance</p>
              </div>

              <div className="p-5 bg-white rounded-xl border border-sky-200/80 bg-sky-50/20 shadow-sm space-y-1">
                <div className="flex items-center justify-between text-xs text-sky-800">
                  <span className="font-medium">Pipeline Opportunity</span>
                  <TrendingUp className="w-4 h-4 text-sky-600" />
                </div>
                <div className="text-xl sm:text-2xl font-serif font-bold text-sky-950 truncate" title={pipelineText}>
                  {pipelineText}
                </div>
                <p className="text-[11px] text-sky-700/70">Approved live mandates</p>
              </div>
            </div>
          )
        })()}

        {/* Ledger Table */}
        <div className="bg-white rounded-xl border border-[#0B1320]/10 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#0B1320]/10 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-serif font-semibold text-[#0B1320]">
                Commission Remittance Ledger
              </h2>
              <p className="text-xs text-[#0B1320]/50 mt-0.5">
                Itemized transaction vouchers for closed properties and offline bank disbursements.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-xs text-[#0B1320]/50">
              Loading remittance ledger...
            </div>
          ) : records.length === 0 ? (
            <div className="py-16 text-center space-y-3 px-4">
              <Building className="w-8 h-8 text-[#0B1320]/20 mx-auto" />
              <p className="text-xs text-[#0B1320]/60 max-w-sm mx-auto">
                No closed deal disbursements logged for this period. As deals close and conveyances complete, your offline wire settlements will automatically appear here.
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
              {/* MOBILE LEDGER CARD LIST (No horizontal scrolling on phones) */}
              <div className="block sm:hidden divide-y divide-[#0B1320]/10">
                {records.map((r) => (
                  <div key={r.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-semibold text-[#0B1320] text-sm">{r.propertyName}</h4>
                        <div className="font-mono text-[10px] text-[#0B1320]/50 mt-0.5">
                          Ref: {r.dealRef} · {r.propertyCity}
                        </div>
                      </div>
                      <div>
                        {r.settlementStatus === 'SETTLED_OFFLINE' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800 border border-emerald-300">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Settled
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800 border border-amber-300">
                            <Clock className="w-3 h-3 text-amber-600" />
                            Escrow
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs p-2.5 rounded-lg bg-slate-50 border border-[#0B1320]/5">
                      <div>
                        <span className="text-[10px] font-mono text-[#0B1320]/50 uppercase block">Sale Price</span>
                        <span className="font-mono font-medium">{r.currency} {r.salePrice.toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-mono text-[#0B1320]/50 uppercase block">
                          {r.soldAreaSqft && r.commissionRatePerSqft
                            ? `${r.soldAreaSqft.toLocaleString()} sqft × ${formatCurrencyAmount(
                                r.commissionRatePerSqft,
                                r.commissionCurrency || r.currency
                              )}/sqft`
                            : `Broker Cut (${r.agentCommissionPct}%)`}
                        </span>
                        <span className="font-mono font-bold text-emerald-800">
                          {formatCurrencyAmount(r.commissionAmount, r.commissionCurrency || r.currency)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#0B1320]/60 font-mono">
                      <span>Closed: {new Date(r.closedAt).toLocaleDateString()}</span>
                      <span className="truncate max-w-[150px]">{r.settlementRef}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* DESKTOP SPREADSHEET TABLE */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-xs text-[#0B1320]">
                  <thead className="bg-[#0B1320]/[0.02] border-b border-[#0B1320]/10 text-[11px] uppercase tracking-wider text-[#0B1320]/60 font-semibold">
                    <tr>
                      <th className="py-3 px-4">Deal Ref & Property</th>
                      <th className="py-3 px-4">Closing Date</th>
                      <th className="py-3 px-4">Transacted Price</th>
                      <th className="py-3 px-4">Agent Cut</th>
                      <th className="py-3 px-4">Commission</th>
                      <th className="py-3 px-4">Settlement Channel</th>
                      <th className="py-3 px-4">Remittance Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0B1320]/5">
                    {records.map((r) => (
                      <tr key={r.id} className="hover:bg-[#0B1320]/[0.01] transition">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#0B1320] flex items-center gap-1.5">
                            {r.propertyName}
                          </div>
                          <div className="font-mono text-[10px] text-[#0B1320]/50 mt-0.5">
                            Ref: {r.dealRef} · {r.propertyCity}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[#0B1320]/70 font-mono text-[11px]">
                          {new Date(r.closedAt).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-medium">
                          {r.currency} {r.salePrice.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[#0B1320] font-semibold">
                          {r.soldAreaSqft && r.commissionRatePerSqft
                            ? `${r.soldAreaSqft.toLocaleString()} sqft × ${formatCurrencyAmount(
                                r.commissionRatePerSqft,
                                r.commissionCurrency || r.currency
                              )}`
                            : `${r.agentCommissionPct}%`}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-emerald-800">
                          {formatCurrencyAmount(r.commissionAmount, r.commissionCurrency || r.currency)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="text-[11px] text-[#0B1320]/80">
                            {r.settlementMethod}
                          </div>
                          <div className="font-mono text-[10px] text-[#0B1320]/50">
                            {r.settlementRef}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          {r.settlementStatus === 'SETTLED_OFFLINE' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-300">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Settled & Remitted
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
                              <Clock className="w-3 h-3 text-amber-600" />
                              Awaiting Conveyance
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </AgentLayoutShell>
  )
}
