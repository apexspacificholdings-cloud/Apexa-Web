'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { Award, Search, RefreshCw, Building2, CheckCircle2, X } from 'lucide-react'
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
  notes?: string | null
  closingDocs?: Array<{ name: string; url: string }> | null
  submittedByAgent?: { id: string; name: string; agentCode: string } | null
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
  const [verifyDeal, setVerifyDeal] = useState<DealRow | null>(null)
  const [keepPublicVisible, setKeepPublicVisible] = useState(true)
  const [closingSaving, setClosingSaving] = useState(false)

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
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {deals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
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
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {d.status !== 'COMPLETED' && d.status !== 'LOST' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setKeepPublicVisible(true)
                            setVerifyDeal(d)
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer shadow-2xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verify &amp; Close</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {verifyDeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-black/15 rounded-2xl max-w-lg w-full p-6 text-[#0B1320] space-y-4 shadow-2xl text-xs">
            <div className="flex items-start justify-between pb-3 border-b border-black/10">
              <div>
                <div className="text-[11px] font-mono text-emerald-700 font-semibold">
                  {verifyDeal.dealRef}
                </div>
                <h3 className="text-lg font-serif font-bold mt-0.5">
                  Verify &amp; Close Deal
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVerifyDeal(null)}
                className="text-slate-400 hover:text-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-black/10 p-3.5 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Property</span>
                <span className="font-semibold">{verifyDeal.property.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Buyer / Lead</span>
                <span className="font-semibold">
                  {verifyDeal.lead ? `${verifyDeal.lead.name} (${verifyDeal.lead.leadRef})` : verifyDeal.buyerName || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Agreed Sale Price</span>
                <span className="font-mono font-bold text-emerald-700">
                  {verifyDeal.effectiveCurrency} {verifyDeal.effectivePrice?.toLocaleString() || '—'}
                </span>
              </div>
              {verifyDeal.submittedByAgent && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Submitted By Agent</span>
                  <span className="font-mono">
                    {verifyDeal.submittedByAgent.name} ({verifyDeal.submittedByAgent.agentCode})
                  </span>
                </div>
              )}
            </div>

            {Array.isArray(verifyDeal.closingDocs) && verifyDeal.closingDocs.length > 0 && (
              <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3 space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-600 font-semibold">
                  Closing Documents ({verifyDeal.closingDocs.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {verifyDeal.closingDocs.map((doc, idx) => (
                    <a
                      key={`${doc.url}-${idx}`}
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded bg-white border border-sky-300 text-[#0E2A47] font-semibold hover:bg-sky-100"
                    >
                      {doc.name || `Document ${idx + 1}`} ↗
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-slate-700 font-medium block">Public Showcase Visibility</label>
              <select
                value={keepPublicVisible ? 'OPTION_A' : 'OPTION_B'}
                onChange={(e) => setKeepPublicVisible(e.target.value === 'OPTION_A')}
                className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2 text-xs text-[#0B1320]"
              >
                <option value="OPTION_A">Option A: Keep in Public Showcase (More Units Available)</option>
                <option value="OPTION_B">Option B: Remove from Public Showcase (Fully Sold)</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVerifyDeal(null)}
                className="px-4 py-2 rounded-lg border border-black/15 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={closingSaving}
                onClick={async () => {
                  setClosingSaving(true)
                  try {
                    const res = await fetch(`/api/admin/properties/${verifyDeal.property.id}/close-deal`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        actualSalePrice: Number(verifyDeal.effectivePrice || 0),
                        currency: verifyDeal.effectiveCurrency || 'USD',
                        keepPubliclyVisible: keepPublicVisible,
                        buyerName: verifyDeal.lead?.name || verifyDeal.buyerName || 'Buyer',
                        buyerContact: verifyDeal.lead?.email || verifyDeal.buyerContact || undefined,
                        leadId: verifyDeal.lead?.id || undefined,
                        notes: verifyDeal.notes || `Verified & closed from Deals & Revenue (${verifyDeal.dealRef})`,
                      }),
                    })
                    const data = await res.json()
                    if (!res.ok) throw new Error(data.error || 'Failed to close deal.')
                    toast('success', 'Deal verified & closed! Lead marked CONVERTED and confirmation emails sent.')
                    setVerifyDeal(null)
                    fetchDeals()
                  } catch (err: any) {
                    toast('error', err?.message || 'Failed to verify & close deal.')
                  } finally {
                    setClosingSaving(false)
                  }
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                {closingSaving ? 'Closing Deal...' : 'Confirm & Close Deal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
