'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  Activity,
  RefreshCw,
  Zap,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Layers,
} from 'lucide-react'
import { useAdminToast } from './AdminToast'

type RangeKey = '1d' | '7d' | '30d' | 'all'
type ScopeFilter = 'ALL' | 'AGENT' | 'ADMIN' | 'CLIENT' | 'KB'

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: '1d', label: '1 Day' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: 'all', label: 'All Time' },
]

const SCOPE_OPTIONS: Array<{ key: ScopeFilter; label: string }> = [
  { key: 'ALL', label: 'All Activity' },
  { key: 'AGENT', label: 'Agent Bot' },
  { key: 'ADMIN', label: 'Admin Bot' },
  { key: 'CLIENT', label: 'Client Bot' },
  { key: 'KB', label: 'KB & Crawler' },
]

interface UsageSummary {
  totalCalls: number
  successCount: number
  rejectedCount: number
  errorCount: number
  cacheHits: number
  avgLatencyMs: number
  totalPromptTokens: number
  totalCompletionTokens: number
  totalTokens: number
}

interface TaskStat {
  task: string
  count: number
  avgLatencyMs: number
  promptTokens: number
  completionTokens: number
  totalTokens: number
}

interface AuditLogRow {
  id: string
  createdAt: string
  userId: string | null
  userRole: string
  task: string
  provider: string
  model: string
  cacheHit: boolean
  latencyMs: number
  promptTokens: number | null
  completionTokens: number | null
  status: string
  errorCode: string | null
}

export default function ApexAiUsageClient() {
  const { toast } = useAdminToast()
  const [range, setRange] = useState<RangeKey>('7d')
  const [scope, setScope] = useState<ScopeFilter>('ALL')
  const [loading, setLoading] = useState(true)
  const [summary, setSummary] = useState<UsageSummary | null>(null)
  const [byTask, setByTask] = useState<TaskStat[]>([])
  const [logs, setLogs] = useState<AuditLogRow[]>([])

  const fetchUsage = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/apex-ai/usage?range=${range}&scope=${scope}`, {
        cache: 'no-store',
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Failed to load token usage.')
      setSummary(data.summary || null)
      setByTask(data.byTask || [])
      setLogs(data.recentLogs || [])
    } catch (err: any) {
      toast('error', err?.message || 'Unable to load token usage.')
    } finally {
      setLoading(false)
    }
  }, [range, scope, toast])

  useEffect(() => {
    fetchUsage()
  }, [fetchUsage])

  const maxTaskTokens = Math.max(1, ...byTask.map((t) => t.totalTokens))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-black/15">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320] flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-sky-700" />
            <span>Apex AI — Token Usage &amp; Analytics</span>
          </h1>
          <p className="text-xs text-[#0B1320]/70 mt-1">
            Track prompt/completion token consumption, call volume, latency, and errors by time window and bot scope.
          </p>
        </div>

        <button
          onClick={fetchUsage}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium text-[#0B1320] hover:bg-slate-50 shadow-sm cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-white border border-slate-200 shadow-sm">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              onClick={() => setRange(opt.key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                range === opt.key
                  ? 'bg-[#0B1320] text-white'
                  : 'text-slate-600 hover:text-[#0B1320] hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-white border border-slate-200 shadow-sm">
          {SCOPE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              onClick={() => setScope(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                scope === opt.key
                  ? 'bg-sky-700 text-white'
                  : 'text-slate-600 hover:text-[#0B1320] hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div className="text-[11px] font-medium text-slate-600 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-600" /> Total Tokens
          </div>
          <div className="text-2xl font-mono font-bold text-[#0B1320] mt-1">
            {(summary?.totalTokens ?? 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
            In: {(summary?.totalPromptTokens ?? 0).toLocaleString()} · Out:{' '}
            {(summary?.totalCompletionTokens ?? 0).toLocaleString()}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div className="text-[11px] font-medium text-slate-600 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-sky-700" /> Total Calls
          </div>
          <div className="text-2xl font-mono font-bold text-[#0B1320] mt-1">
            {(summary?.totalCalls ?? 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
            Cache hits: {summary?.cacheHits ?? 0}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div className="text-[11px] font-medium text-slate-600 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-indigo-700" /> Avg Latency
          </div>
          <div className="text-2xl font-mono font-bold text-[#0B1320] mt-1">
            {summary?.avgLatencyMs ?? 0} ms
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div className="text-[11px] font-medium text-slate-600 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> Health
          </div>
          <div className="text-sm font-mono font-bold text-emerald-700 mt-2">
            {summary?.successCount ?? 0} OK
          </div>
          <div className="text-[10px] text-slate-600 font-mono">
            <span className="text-amber-700">{summary?.rejectedCount ?? 0} rejected</span> ·{' '}
            <span className="text-rose-700">{summary?.errorCount ?? 0} errors</span>
          </div>
        </div>
      </div>

      {/* Token Breakdown by Task */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0B1320]">Token Breakdown by Task</h2>
          <span className="text-[11px] font-mono text-slate-500">{byTask.length} tasks</span>
        </div>

        {byTask.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-600">
            No AI calls recorded for this filter yet.
          </div>
        ) : (
          <div className="p-5 space-y-3">
            {byTask.map((t) => {
              const pct = Math.max(2, Math.round((t.totalTokens / maxTaskTokens) * 100))
              return (
                <div key={t.task} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#0B1320]">{t.task}</span>
                    <div className="flex items-center gap-3 font-mono text-[11px] text-slate-600">
                      <span>{t.count} calls</span>
                      <span>{t.avgLatencyMs} ms</span>
                      <span className="font-bold text-[#0B1320]">
                        {t.totalTokens.toLocaleString()} tokens
                      </span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-700 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Recent Logs Table */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0B1320]">Recent Calls Log</h2>
          <span className="text-[11px] font-mono text-slate-500">Latest {logs.length}</span>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-600">No log entries found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Task</th>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3">Tokens (In / Out)</th>
                  <th className="px-4 py-3">Latency</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-[11px] text-slate-600 whitespace-nowrap">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#0B1320]">
                      {row.userRole}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#0B1320]">
                      {row.task}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                      {row.provider}/{row.model}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#0B1320]">
                      {(row.promptTokens ?? 0).toLocaleString()} /{' '}
                      {(row.completionTokens ?? 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                      {row.latencyMs} ms
                    </td>
                    <td className="px-4 py-3">
                      {row.status === 'SUCCESS' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> OK
                        </span>
                      )}
                      {row.status === 'REJECTED' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                          <ShieldAlert className="w-3 h-3" /> REJECTED
                        </span>
                      )}
                      {row.status === 'ERROR' && (
                        <span
                          title={row.errorCode || ''}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold"
                        >
                          <AlertTriangle className="w-3 h-3" /> ERROR
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
