'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { Award, Search, RefreshCw, Building2 } from 'lucide-react'
import { useAdminToast } from '../AdminToast'

interface DealRow {
  id: string
  dealRef: string
  status: string
  buyerName: string | null
  buyerContact: string | null
  effectivePrice: number | null
  effectiveCurrency: string | null
  baseEquivalent: number | null
  closedAt: string | null
  lead: { id: string; leadRef: string; name: string; email: string | null; status: string } | null
  property: { id: string; name: string; cityName: string | null; country: { name: string } | null }
}

interface DealsSummary {
  totalDeals: number
  completedDeals: number
  activeDeals: number
  totalRevenueBase: number
  byCurrency: Array<{ currency: string; amount: number; count: number }>
}

export default function LeadDealsClient() {
  const { toast } = useAdminToast()
  const [deals, setDeals] = useState<DealRow[]>([])
  const [summary, setSummary] = useState<DealsSummary | null>(null)
  const [status, setStatus] = useState('ALL')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  const fetchDeals = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams()
      qs.set('status', status)
      if (search.trim()) qs.set('search', search.trim())
      const res = await fetch(`/api/admin/leads/deals?${qs.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load deals.')
      setDeals(data.deals || [])
      setSummary(data.summary || null)
    } catch (err: any) {
      toast('error', err?.message || 'Failed to load deals.')
    } finally {
      setLoading(false)
    }
  }, [status, search, toast])

  useEffect(() => {
    const t = setTimeout(fetchDeals, 200)
    return () => clearTimeout(t)
  }, [fetchDeals])

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320]">Deals & Revenue</h1>
          <p className="text-xs text-[#0B1320]/70 mt-1">
            Property sales linked to buyer Leads, effective sale prices, and multi-currency revenue.
          </p>
        </div>
        <button
          onClick={fetchDeals}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-black/15 text-[#0B1320] text-xs font-medium cursor-pointer self-start hover:bg-slate-50 shadow-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
            <div className="text-xs text-slate-500 font-medium">Lead-Linked Deals</div>
            <div className="text-3xl font-bold mt-2">{summary.totalDeals}</div>
          </div>
          <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
            <div className="text-xs text-slate-500 font-medium">Completed Sales</div>
            <div className="text-3xl font-bold mt-2 text-emerald-700">{summary.completedDeals}</div>
          </div>
          <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
            <div className="text-xs text-slate-500 font-medium">Active Pipeline Deals</div>
            <div className="text-3xl font-bold mt-2 text-amber-700">{summary.activeDeals}</div>
          </div>
          <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
            <div className="text-xs text-slate-500 font-medium">Currency Breakdown</div>
            <div className="mt-2 space-y-1 text-xs font-mono">
              {summary.byCurrency.length === 0 ? (
                <span className="text-slate-400">—</span>
              ) : (
                summary.byCurrency.map((c) => (
                  <div key={c.currency} className="flex justify-between">
                    <span className="text-slate-700">{c.currency}</span>
                    <span className="text-emerald-700 font-bold">{c.amount.toLocaleString()}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-black/10 p-4 flex flex-col sm:flex-row gap-3 shadow-sm">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search deal ref, buyer name, lead ref, property..."
            className="w-full bg-slate-50 border border-black/10 rounded-lg pl-9 pr-3 py-2 text-xs text-[#0B1320] placeholder:text-slate-400"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="bg-slate-50 border border-black/10 rounded-lg px-3 py-2 text-xs text-[#0B1320]"
        >
          <option value="ALL">All Statuses</option>
          <option value="COMPLETED">Completed</option>
          <option value="ACTIVE">Active</option>
          <option value="LOST">Lost</option>
        </select>
      </div>

      <div className="rounded-2xl bg-white border border-black/10 overflow-hidden text-[#0B1320] shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-black/10 text-[11px] uppercase font-mono text-slate-500 bg-slate-50">
                <th className="py-3 px-4">Deal Ref</th>
                <th className="py-3 px-4">Property</th>
                <th className="py-3 px-4">Lead / Buyer</th>
                <th className="py-3 px-4">Sale Price</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Closed Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {deals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No lead-linked deals found.
                  </td>
                </tr>
              ) : (
                deals.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono text-[#0E2A47] font-semibold">{d.dealRef}</td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#0B1320] flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-[#0E2A47]" />
                        <span>{d.property.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {d.property.cityName || d.property.country?.name || '—'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {d.lead ? (
                        <Link
                          href={`/admin/leads/all?leadId=${d.lead.id}`}
                          className="font-medium text-[#0B1320] hover:text-[#0E2A47] hover:underline"
                        >
                          {d.lead.name} ({d.lead.leadRef})
                        </Link>
                      ) : (
                        <span>{d.buyerName || '—'}</span>
                      )}
                      {d.buyerContact && (
                        <div className="text-[11px] text-slate-500 font-mono">{d.buyerContact}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-emerald-700">
                      {d.effectivePrice !== null
                        ? `${d.effectiveCurrency} ${d.effectivePrice.toLocaleString()}`
                        : '—'}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-black/10 text-[#0B1320]">
                        <Award className="w-3 h-3 text-amber-600" />
                        {d.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                      {d.closedAt ? new Date(d.closedAt).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
