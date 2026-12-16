'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Clock,
  Zap,
  Database,
} from 'lucide-react'
import { useAiStatus } from '@/hooks/useAiStatus'

interface AuditSummary {
  totalCalls: number
  successCount: number
  rejectedCount: number
  errorCount: number
  cacheHits: number
  avgLatencyMs: number
  totalPromptTokens: number
  totalCompletionTokens: number
}

interface TaskStat {
  task: string
  count: number
  avgLatencyMs: number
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

export default function AiUsageClient() {
  const aiStatus = useAiStatus()
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SUCCESS' | 'REJECTED' | 'ERROR'>('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<AuditSummary | null>(null)
  const [byTask, setByTask] = useState<TaskStat[]>([])
  const [logs, setLogs] = useState<AuditLogRow[]>([])

  const fetchAudit = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const qs = statusFilter !== 'ALL' ? `?status=${statusFilter}` : ''
      const res = await fetch(`/api/admin/ai-audit${qs}`, { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Failed to load AI audit logs.')
      setSummary(data.summary)
      setByTask(data.byTask || [])
      setLogs(data.recentLogs || [])
    } catch (err: any) {
      setError(err?.message || 'Unable to fetch AI audit logs.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    fetchAudit()
  }, [fetchAudit])

  const cacheRate =
    summary && summary.totalCalls > 0
      ? Math.round((summary.cacheHits / summary.totalCalls) * 100)
      : 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <h1 className="text-2xl font-display font-medium text-white flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#7DD3FC]" />
            <span>Apex AI Usage &amp; Audit Log</span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Live observability across Vision AI, Copy/SEO, CRM Drafts, Insights, and MCP Tools.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-lg bg-[#070E1C] border border-white/10 text-[11px] font-mono text-gray-300 flex items-center gap-2">
            <span>Text: {aiStatus.loading ? '...' : aiStatus.text ? 'Active' : 'Off'}</span>
            <span className="text-white/20">|</span>
            <span>Vision: {aiStatus.loading ? '...' : aiStatus.vision ? 'Active' : 'Off'}</span>
          </div>
          <button
            type="button"
            onClick={fetchAudit}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F5EFE6] hover:bg-[#EDE4D6] text-[#0B1325] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#070E1C] border border-white/10 rounded-xl p-4 space-y-1">
            <div className="text-[11px] font-mono text-gray-400 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span>TOTAL AI CALLS</span>
            </div>
            <div className="text-2xl font-display text-white">{summary.totalCalls}</div>
            <div className="text-[11px] font-mono text-gray-400">
              {summary.successCount} ok · {summary.rejectedCount} rejected · {summary.errorCount} err
            </div>
          </div>

          <div className="bg-[#070E1C] border border-white/10 rounded-xl p-4 space-y-1">
            <div className="text-[11px] font-mono text-gray-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span>AVG LATENCY</span>
            </div>
            <div className="text-2xl font-display text-white">{summary.avgLatencyMs} ms</div>
            <div className="text-[11px] font-mono text-gray-400">
              Across all recorded traces
            </div>
          </div>

          <div className="bg-[#070E1C] border border-white/10 rounded-xl p-4 space-y-1">
            <div className="text-[11px] font-mono text-gray-400 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span>CACHE HIT RATE</span>
            </div>
            <div className="text-2xl font-display text-white">{cacheRate}%</div>
            <div className="text-[11px] font-mono text-gray-400">
              {summary.cacheHits} cached responses
            </div>
          </div>

          <div className="bg-[#070E1C] border border-white/10 rounded-xl p-4 space-y-1">
            <div className="text-[11px] font-mono text-gray-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span>TOKEN USAGE</span>
            </div>
            <div className="text-2xl font-display text-white">
              {(summary.totalPromptTokens + summary.totalCompletionTokens).toLocaleString()}
            </div>
            <div className="text-[11px] font-mono text-gray-400">
              {summary.totalPromptTokens.toLocaleString()} in · {summary.totalCompletionTokens.toLocaleString()} out
            </div>
          </div>
        </div>
      )}

      {/* Breakdown by Task */}
      {byTask.length > 0 && (
        <div className="bg-[#070E1C] border border-white/10 rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
            Usage by Task / Tool
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {byTask.map((t) => (
              <div
                key={t.task}
                className="flex items-center justify-between rounded-lg bg-[#040810] border border-white/10 px-3 py-2 text-xs"
              >
                <span className="font-mono text-gray-200 truncate">{t.task}</span>
                <span className="font-mono text-[11px] text-[#7DD3FC] shrink-0 ml-2">
                  {t.count}× · {t.avgLatencyMs}ms
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Traces Table */}
      <div className="bg-[#070E1C] border border-white/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-[#7DD3FC]">
            Recent Audit Traces (Latest 50)
          </h2>
          <div className="flex items-center gap-1.5">
            {(['ALL', 'SUCCESS', 'REJECTED', 'ERROR'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono cursor-pointer transition ${
                  statusFilter === st
                    ? 'bg-[#F5EFE6] text-[#0B1325] font-semibold'
                    : 'bg-[#040810] text-gray-400 border border-white/10 hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-mono text-gray-400">
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Task</th>
                <th className="py-2 pr-3">Provider / Model</th>
                <th className="py-2 pr-3">Latency</th>
                <th className="py-2 pr-3">Tokens</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-500">
                    {loading ? 'Loading audit traces...' : 'No AI audit logs recorded yet.'}
                  </td>
                </tr>
              ) : (
                logs.map((row) => (
                  <tr key={row.id} className="hover:bg-white/[0.02]">
                    <td className="py-2 pr-3 font-mono text-[11px] text-gray-400 whitespace-nowrap">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-gray-300">
                      {row.userRole}
                    </td>
                    <td className="py-2 pr-3 font-mono text-white">{row.task}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-gray-400">
                      {row.provider} / {row.model}
                      {row.cacheHit && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#F5EFE6] text-[#0B1325] text-[10px] font-semibold">
                          CACHE
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-gray-300">
                      {row.latencyMs}ms
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-gray-400">
                      {row.promptTokens != null || row.completionTokens != null
                        ? `${row.promptTokens ?? 0} / ${row.completionTokens ?? 0}`
                        : '—'}
                    </td>
                    <td className="py-2">
                      {row.status === 'SUCCESS' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" /> SUCCESS
                        </span>
                      ) : row.status === 'REJECTED' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-400">
                          <ShieldAlert className="w-3 h-3" /> {row.errorCode || 'REJECTED'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-rose-400">
                          <AlertTriangle className="w-3 h-3" /> {row.errorCode || 'ERROR'}
                        </span>
                      )}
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
