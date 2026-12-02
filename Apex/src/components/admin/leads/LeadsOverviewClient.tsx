'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import {
  Users,
  TrendingUp,
  Mail,
  Clock,
  Award,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  Building2,
} from 'lucide-react'

interface OverviewData {
  pipeline: {
    NEW: number
    IN_PROGRESS: number
    QUALIFIED: number
    CONVERTED: number
    LOST: number
    totalLeads: number
    activeLeads: number
    conversionRate: number
  }
  enquiries: {
    newInterests: number
    activeEnquiries: number
    totalBuyerEnquiries: number
  }
  followUps: {
    overdue: number
    dueToday: number
    upcoming: number
    urgent: Array<{
      id: string
      title: string
      channel: string
      dueAt: string
      lead: { id: string; leadRef: string; name: string; email: string | null; status: string }
      property: { id: string; name: string; slug: string } | null
    }>
  }
  revenue: {
    completedDealsCount: number
    totalRevenueBase: number
    byCurrency: Array<{ currency: string; amount: number; count: number }>
  }
  recentLeads: Array<{
    id: string
    leadRef: string
    name: string
    email: string | null
    phone: string | null
    country: string | null
    status: string
    source: string
    createdAt: string
    _count: { propertyInterests: number; enquiries: number; followUps: number; deals: number }
  }>
  recentMessages: Array<{
    id: string
    enquiryRef: string
    name: string
    email: string
    messageStatus: string
    isRead: boolean
    submittedAt: string
    property: { id: string; name: string } | null
    lead: { id: string; leadRef: string; name: string } | null
  }>
}

const STATUS_BADGE: Record<string, string> = {
  NEW: 'bg-sky-50 text-sky-800 border-sky-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-800 border-amber-200',
  QUALIFIED: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  CONVERTED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  LOST: 'bg-rose-50 text-rose-800 border-rose-200',
}

export default function LeadsOverviewClient() {
  const [data, setData] = useState<OverviewData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchOverview = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/leads/overview', { cache: 'no-store' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to load overview.')
      setData(json)
    } catch (err: any) {
      setError(err?.message || 'Failed to load overview.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchOverview()
  }, [fetchOverview])

  if (loading && !data) {
    return (
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <div className="rounded-2xl bg-white border border-black/10 p-10 text-center text-slate-500 text-sm shadow-sm">
          Loading Lead Management overview...
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <div className="rounded-2xl bg-white border border-rose-200 p-8 text-center space-y-3 shadow-sm">
          <p className="text-rose-700 text-sm">{error || 'Unable to load overview.'}</p>
          <button
            onClick={fetchOverview}
            className="px-4 py-2 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-500 text-[#0B1320] text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  const pipelineStages = [
    { key: 'NEW', label: 'New', count: data.pipeline.NEW, color: 'text-sky-700' },
    { key: 'IN_PROGRESS', label: 'In Progress', count: data.pipeline.IN_PROGRESS, color: 'text-amber-700' },
    { key: 'QUALIFIED', label: 'Qualified', count: data.pipeline.QUALIFIED, color: 'text-indigo-700' },
    { key: 'CONVERTED', label: 'Converted', count: data.pipeline.CONVERTED, color: 'text-emerald-700' },
    { key: 'LOST', label: 'Lost', count: data.pipeline.LOST, color: 'text-rose-700' },
  ]

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320]">Lead Management Overview</h1>
          <p className="text-xs text-[#0B1320]/70 mt-1">
            Centralized buyer & investor pipeline, enquiry status, urgent follow-ups, and closed deal revenue.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-black/15 text-[#0B1320] text-xs font-medium hover:bg-slate-50 transition cursor-pointer disabled:opacity-50 shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/admin/leads/all"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-100 text-[#0B1320] border border-sky-500 text-xs font-semibold hover:bg-sky-200 transition shadow-xs"
          >
            <span>Manage All Leads</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total Leads</span>
            <Users className="w-4 h-4 text-[#0E2A47]" />
          </div>
          <div className="text-3xl font-bold mt-2">{data.pipeline.totalLeads}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {data.pipeline.activeLeads} active in pipeline
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>New & Active Enquiries</span>
            <Mail className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-3xl font-bold mt-2">{data.enquiries.newInterests}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {data.enquiries.activeEnquiries} open buyer conversations
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Follow-ups Requiring Action</span>
            <Clock className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-3xl font-bold mt-2">
            {data.followUps.overdue + data.followUps.dueToday}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {data.followUps.overdue} overdue · {data.followUps.dueToday} due today
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Conversion & Closed Deals</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-bold mt-2">{data.pipeline.conversionRate}%</div>
          <div className="text-[11px] text-emerald-700 font-medium mt-1">
            {data.revenue.completedDealsCount} converted sales
          </div>
        </div>
      </div>

      {/* Pipeline Breakdown + Revenue Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Lead Pipeline Stages</h2>
            <Link href="/admin/leads/all" className="text-xs text-[#0E2A47] font-medium hover:underline">
              View All Leads →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {pipelineStages.map((stage) => (
              <Link
                key={stage.key}
                href={`/admin/leads/all?status=${stage.key}`}
                className="rounded-xl bg-slate-50 border border-black/10 hover:border-[#0E2A47]/40 p-3.5 transition block"
              >
                <div className="text-[11px] text-slate-600 font-medium">{stage.label}</div>
                <div className={`text-2xl font-bold mt-1 ${stage.color}`}>{stage.count}</div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-600" />
              <span>Revenue Snapshot</span>
            </h2>
            <Link href="/admin/leads/deals" className="text-xs text-[#0E2A47] font-medium hover:underline">
              Deals →
            </Link>
          </div>
          {data.revenue.byCurrency.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              No completed lead-linked property sales recorded yet.
            </p>
          ) : (
            <div className="space-y-2">
              {data.revenue.byCurrency.map((item) => (
                <div
                  key={item.currency}
                  className="flex items-center justify-between rounded-xl bg-slate-50 border border-black/10 px-3.5 py-2.5 text-xs"
                >
                  <span className="font-mono font-semibold text-slate-700">
                    {item.currency} ({item.count} {item.count === 1 ? 'deal' : 'deals'})
                  </span>
                  <span className="font-bold text-emerald-700">
                    {item.amount.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="pt-1">
            <Link
              href="/admin/leads/reports"
              className="text-[11px] text-slate-600 hover:text-[#0B1320] inline-flex items-center gap-1"
            >
              <span>Open detailed attribution & CSV reports</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* Urgent Follow-ups + Recent Enquiries + Recent Leads */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Urgent Follow-ups */}
        <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Urgent Follow-ups</span>
            </h2>
            <Link href="/admin/leads/follow-ups" className="text-xs text-[#0E2A47] font-medium hover:underline">
              All Tasks →
            </Link>
          </div>
          {data.followUps.urgent.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>No overdue or due-today follow-ups.</span>
            </div>
          ) : (
            <div className="space-y-2">
              {data.followUps.urgent.map((fu) => (
                <div
                  key={fu.id}
                  className="rounded-xl bg-slate-50 border border-black/10 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0B1320] truncate">{fu.title}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                      {fu.channel}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {fu.lead.name} ({fu.lead.leadRef})
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    Due: {new Date(fu.dueAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Lead Messages */}
        <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent Buyer Enquiries</h2>
            <Link href="/admin/leads/messages" className="text-xs text-[#0E2A47] font-medium hover:underline">
              Inbox →
            </Link>
          </div>
          {data.recentMessages.length === 0 ? (
            <p className="text-xs text-slate-500 py-6">No buyer enquiries captured yet.</p>
          ) : (
            <div className="space-y-2">
              {data.recentMessages.map((msg) => (
                <Link
                  key={msg.id}
                  href={`/admin/leads/messages?id=${msg.id}`}
                  className="block rounded-xl bg-slate-50 border border-black/10 hover:border-[#0E2A47]/40 p-3 text-xs space-y-1 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0B1320] truncate">
                      {!msg.isRead && (
                        <span className="inline-block w-2 h-2 rounded-full bg-sky-600 mr-1.5" />
                      )}
                      {msg.name}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {msg.messageStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                  {msg.property && (
                    <div className="text-[11px] text-[#0E2A47] flex items-center gap-1 truncate">
                      <Building2 className="w-3 h-3 shrink-0" />
                      <span>{msg.property.name}</span>
                    </div>
                  )}
                  <div className="text-[10px] text-slate-500 font-mono">
                    {new Date(msg.submittedAt).toLocaleString()}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Leads */}
        <div className="rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Newest Leads</h2>
            <Link href="/admin/leads/all" className="text-xs text-[#0E2A47] font-medium hover:underline">
              All Leads →
            </Link>
          </div>
          {data.recentLeads.length === 0 ? (
            <p className="text-xs text-slate-500 py-6">No leads registered yet.</p>
          ) : (
            <div className="space-y-2">
              {data.recentLeads.map((lead) => (
                <Link
                  key={lead.id}
                  href={`/admin/leads/all?leadId=${lead.id}`}
                  className="block rounded-xl bg-slate-50 border border-black/10 hover:border-[#0E2A47]/40 p-3 text-xs space-y-1 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0B1320] truncate">{lead.name}</span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                        STATUS_BADGE[lead.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {lead.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    {lead.email || lead.phone || lead.leadRef}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
