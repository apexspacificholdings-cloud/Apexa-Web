'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { Trash2, RotateCcw, Search, RefreshCw, UserCheck } from 'lucide-react'
import { useAdminToast } from '../AdminToast'

interface DeletedLeadRow {
  id: string
  leadRef: string
  name: string
  email: string | null
  phone: string | null
  country: string | null
  status: string
  deletedAt: string | null
  deletedReason: string | null
  assignedAgent: { id: string; agentCode: string; name: string } | null
  propertyInterests: Array<{
    id: string
    property: { id: string; name: string }
  }>
}

export default function DeletedLeadsClient() {
  const { toast } = useAdminToast()
  const [leads, setLeads] = useState<DeletedLeadRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [revokingId, setRevokingId] = useState<string | null>(null)

  const fetchDeleted = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({ deleted: 'true', limit: '100' })
      if (search.trim()) qs.set('search', search.trim())
      const res = await fetch(`/api/admin/leads?${qs.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load deleted leads.')
      setLeads(data.leads || [])
    } catch (err: any) {
      toast('error', err?.message || 'Failed to load deleted leads.')
    } finally {
      setLoading(false)
    }
  }, [search, toast])

  useEffect(() => {
    const t = setTimeout(fetchDeleted, 180)
    return () => clearTimeout(t)
  }, [fetchDeleted])

  const handleRevokeLead = async (lead: DeletedLeadRow) => {
    setRevokingId(lead.id)
    try {
      const res = await fetch(`/api/admin/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revoke: true }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to revoke lead.')
      toast('success', `Revoked ${lead.name} (${lead.leadRef}) back to All Leads.`)
      fetchDeleted()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to revoke lead.')
    } finally {
      setRevokingId(null)
    }
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320] flex items-center gap-2">
            <Trash2 className="w-6 h-6 text-rose-700" />
            <span>Deleted Leads</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Removed leads are archived here. Click Revoke Lead to restore any lead back into All Leads.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchDeleted}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-black/15 text-xs font-semibold text-[#0B1320] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/admin/leads/all"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-400 text-xs font-semibold text-[#0B1320]"
          >
            <span>Back to All Leads</span>
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-black/10 p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search deleted leads by name, ref, email, or phone..."
            className="w-full bg-slate-50 border border-black/10 rounded-lg pl-9 pr-3 py-2 text-xs text-[#0B1320]"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-black/10 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-black/10 text-[10px] font-mono uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Lead</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Previous Agent</th>
                <th className="py-3 px-4">Removed At</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {loading && leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Loading deleted leads...
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No deleted leads.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0B1320]">{lead.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{lead.leadRef}</div>
                    </td>
                    <td className="py-3 px-4">
                      {lead.email && <div className="text-slate-700">{lead.email}</div>}
                      {lead.phone && <div className="text-[11px] font-mono text-slate-500">{lead.phone}</div>}
                    </td>
                    <td className="py-3 px-4">
                      {lead.assignedAgent ? (
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                          {lead.assignedAgent.name} ({lead.assignedAgent.agentCode})
                        </span>
                      ) : (
                        <span className="text-slate-400">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      {lead.deletedAt ? new Date(lead.deletedAt).toLocaleString() : '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {lead.deletedReason || 'Removed by Admin'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={revokingId === lead.id}
                        onClick={() => handleRevokeLead(lead)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-400 text-emerald-950 font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{revokingId === lead.id ? 'Revoking...' : 'Revoke Lead'}</span>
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
