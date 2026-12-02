'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { CheckCircle2, Clock, AlertTriangle, Trash2, RefreshCw, RotateCcw } from 'lucide-react'
import { useAdminToast } from '../AdminToast'

interface FollowUpRow {
  id: string
  title: string
  channel: string
  notes: string | null
  dueAt: string
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED'
  completedAt: string | null
  outcome: string | null
  isOverdue: boolean
  lead: { id: string; leadRef: string; name: string; email: string | null; phone: string | null }
  property: { id: string; name: string } | null
}

const BUCKETS = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'due_today', label: 'Due Today' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'all', label: 'All' },
] as const

export default function FollowUpsClient() {
  const { toast } = useAdminToast()
  const [followUps, setFollowUps] = useState<FollowUpRow[]>([])
  const [counts, setCounts] = useState({ overdue: 0, dueToday: 0, upcoming: 0, completed: 0 })
  const [bucket, setBucket] = useState<string>('all')
  const [channel, setChannel] = useState<string>('ALL')
  const [loading, setLoading] = useState(true)

  const fetchFollowUps = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams()
      qs.set('bucket', bucket)
      if (channel !== 'ALL') qs.set('channel', channel)
      const res = await fetch(`/api/admin/leads/follow-ups?${qs.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load follow-ups.')
      setFollowUps(data.followUps || [])
      setCounts(data.counts || { overdue: 0, dueToday: 0, upcoming: 0, completed: 0 })
    } catch (err: any) {
      toast('error', err?.message || 'Failed to load follow-ups.')
    } finally {
      setLoading(false)
    }
  }, [bucket, channel, toast])

  useEffect(() => {
    fetchFollowUps()
  }, [fetchFollowUps])

  const handleStatusToggle = async (item: FollowUpRow) => {
    const nextStatus = item.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED'
    try {
      const res = await fetch('/api/admin/leads/follow-ups', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, status: nextStatus }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update follow-up.')
      toast('success', nextStatus === 'COMPLETED' ? 'Follow-up marked completed.' : 'Follow-up reopened.')
      fetchFollowUps()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to update follow-up.')
    }
  }

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/leads/follow-ups?id=${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete follow-up.')
      toast('success', 'Follow-up removed.')
      fetchFollowUps()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to delete follow-up.')
    }
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320]">Follow-ups & Tasks</h1>
          <p className="text-xs text-[#0B1320]/70 mt-1">
            Track overdue calls, today&apos;s scheduled meetings, and upcoming customer touchpoints.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="bg-white border border-black/15 rounded-lg px-3 py-2 text-xs text-[#0B1320] shadow-xs"
          >
            <option value="ALL">All Channels</option>
            <option value="CALL">Call</option>
            <option value="EMAIL">Email</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="MEETING">Meeting</option>
            <option value="SITE_VISIT">Site Visit</option>
          </select>
          <button
            onClick={fetchFollowUps}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-black/15 text-[#0B1320] text-xs font-medium cursor-pointer hover:bg-slate-50 shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Bucket Tabs */}
      <div className="flex flex-wrap gap-2">
        {BUCKETS.map((b) => {
          const active = bucket === b.key
          const count =
            b.key === 'overdue'
              ? counts.overdue
              : b.key === 'due_today'
                ? counts.dueToday
                : b.key === 'upcoming'
                  ? counts.upcoming
                  : b.key === 'completed'
                    ? counts.completed
                    : counts.overdue + counts.dueToday + counts.upcoming + counts.completed
          return (
            <button
              key={b.key}
              onClick={() => setBucket(b.key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-2 ${
                active
                  ? 'bg-sky-100 text-[#0B1320] border border-sky-500 font-semibold shadow-sm'
                  : 'bg-white text-[#0B1320] hover:bg-slate-50 border border-black/10'
              }`}
            >
              <span>{b.label}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-black/10 overflow-hidden text-[#0B1320] shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-black/10 text-[11px] uppercase font-mono text-slate-500 bg-slate-50">
                <th className="py-3 px-4">Task</th>
                <th className="py-3 px-4">Lead</th>
                <th className="py-3 px-4">Channel</th>
                <th className="py-3 px-4">Due</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {followUps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No follow-ups in this bucket.
                  </td>
                </tr>
              ) : (
                followUps.map((fu) => (
                  <tr key={fu.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0B1320]">{fu.title}</div>
                      {fu.property && (
                        <div className="text-[11px] text-[#0E2A47]">{fu.property.name}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/admin/leads/all?leadId=${fu.lead.id}`}
                        className="font-medium text-[#0B1320] hover:text-[#0E2A47] underline-offset-2 hover:underline"
                      >
                        {fu.lead.name}
                      </Link>
                      <div className="text-[11px] font-mono text-slate-500">{fu.lead.leadRef}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-700">{fu.channel}</td>
                    <td className="py-3.5 px-4 font-mono text-[11px]">
                      <span className={fu.isOverdue ? 'text-rose-700 font-semibold' : 'text-slate-700'}>
                        {new Date(fu.dueAt).toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {fu.status === 'COMPLETED' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-mono text-[11px] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> COMPLETED
                        </span>
                      ) : fu.isOverdue ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-mono text-[11px] font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" /> OVERDUE
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-mono text-[11px] font-semibold">
                          <Clock className="w-3.5 h-3.5" /> PENDING
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        onClick={() => handleStatusToggle(fu)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[#0B1320] cursor-pointer font-medium"
                      >
                        {fu.status === 'COMPLETED' ? (
                          <>
                            <RotateCcw className="w-3 h-3" /> <span>Reopen</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-700" /> <span>Complete</span>
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => handleDelete(fu.id)}
                        className="inline-flex items-center p-1.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                        title="Delete follow-up"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
