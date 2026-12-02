'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { Download, BarChart3, RefreshCw } from 'lucide-react'
import { useAdminToast } from '../AdminToast'

interface ReportData {
  range: string
  funnel: {
    NEW: number
    IN_PROGRESS: number
    QUALIFIED: number
    CONVERTED: number
    LOST: number
    total: number
    conversionRate: number
  }
  bySource: Array<{ source: string; total: number; converted: number }>
  byCountry: Array<{ country: string; total: number; converted: number }>
  topProperties: Array<{ propertyId: string; name: string; interestedLeads: number; completedDeals: number }>
  responseMetrics: {
    totalBuyerEnquiries: number
    repliedCount: number
    avgFirstResponseHours: number | null
  }
  revenue: {
    completedDealsCount: number
    totalRevenueBase: number
    byCurrency: Array<{ currency: string; amount: number; count: number }>
  }
}

export default function LeadReportsClient() {
  const { toast } = useAdminToast()
  const [range, setRange] = useState('all')
  const [data, setData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchReport = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/leads/reports?range=${range}`, { cache: 'no-store' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to generate report.')
      setData(json)
    } catch (err: any) {
      toast('error', err?.message || 'Failed to generate report.')
    } finally {
      setLoading(false)
    }
  }, [range, toast])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320]">Lead Analytics & Reports</h1>
          <p className="text-xs text-[#0B1320]/70 mt-1">
            Conversion funnel, source & country attribution, response SLA, and exportable CSV reports.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="bg-white border border-black/15 rounded-lg px-3 py-2 text-xs text-[#0B1320] shadow-xs"
          >
            <option value="all">All Time</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="ytd">Year to Date</option>
          </select>
          <button
            onClick={fetchReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-black/15 text-[#0B1320] text-xs font-medium cursor-pointer hover:bg-slate-50 shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <a
            href={`/api/admin/leads/reports?range=${range}&format=csv`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-100 text-[#0B1320] border border-sky-500 text-xs font-semibold hover:bg-sky-200 shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      {!data ? (
        <div className="rounded-2xl bg-white border border-black/10 p-10 text-center text-xs text-slate-500 shadow-sm">
          Loading report data...
        </div>
      ) : (
        <>
          {/* Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
              <div className="text-xs text-slate-500 font-medium">Total Leads ({range.toUpperCase()})</div>
              <div className="text-3xl font-bold mt-2">{data.funnel.total}</div>
            </div>
            <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
              <div className="text-xs text-slate-500 font-medium">Conversion Rate</div>
              <div className="text-3xl font-bold mt-2 text-emerald-700">{data.funnel.conversionRate}%</div>
            </div>
            <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
              <div className="text-xs text-slate-500 font-medium">Avg First Response</div>
              <div className="text-3xl font-bold mt-2 text-[#0E2A47]">
                {data.responseMetrics.avgFirstResponseHours !== null
                  ? `${data.responseMetrics.avgFirstResponseHours}h`
                  : '—'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {data.responseMetrics.repliedCount} / {data.responseMetrics.totalBuyerEnquiries} replied
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
              <div className="text-xs text-slate-500 font-medium">Completed Sales</div>
              <div className="text-3xl font-bold mt-2 text-amber-700">
                {data.revenue.completedDealsCount}
              </div>
            </div>
          </div>

          {/* Attribution Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] space-y-3 shadow-sm">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#0E2A47]" />
                <span>By Source</span>
              </h2>
              <div className="space-y-2 text-xs">
                {data.bySource.map((row) => (
                  <div
                    key={row.source}
                    className="flex items-center justify-between rounded-xl bg-slate-50 border border-black/10 px-3 py-2"
                  >
                    <span className="font-mono text-slate-700">{row.source.replace(/_/g, ' ')}</span>
                    <span className="font-mono">
                      {row.total} <span className="text-emerald-700 font-semibold">({row.converted} conv)</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] space-y-3 shadow-sm">
              <h2 className="text-sm font-semibold">By Country</h2>
              <div className="space-y-2 text-xs">
                {data.byCountry.map((row) => (
                  <div
                    key={row.country}
                    className="flex items-center justify-between rounded-xl bg-slate-50 border border-black/10 px-3 py-2"
                  >
                    <span className="text-slate-700">{row.country}</span>
                    <span className="font-mono">
                      {row.total} <span className="text-emerald-700 font-semibold">({row.converted} conv)</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] space-y-3 shadow-sm">
              <h2 className="text-sm font-semibold">Top Properties by Interest</h2>
              <div className="space-y-2 text-xs">
                {data.topProperties.length === 0 ? (
                  <p className="text-slate-500">No property interest data yet.</p>
                ) : (
                  data.topProperties.map((row) => (
                    <div
                      key={row.propertyId}
                      className="flex items-center justify-between rounded-xl bg-slate-50 border border-black/10 px-3 py-2"
                    >
                      <span className="text-[#0B1320] truncate pr-2">{row.name}</span>
                      <span className="font-mono shrink-0">
                        {row.interestedLeads} leads ·{' '}
                        <span className="text-emerald-700 font-semibold">{row.completedDeals} sold</span>
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
