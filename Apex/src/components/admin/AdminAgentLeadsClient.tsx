'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  Users,
  RefreshCw,
  Search,
  MessageSquare,
  Clock,
  Award,
  Building2,
  Eye,
  X,
  AlertTriangle,
} from 'lucide-react'
import { LEAD_STATUS_META } from '@/lib/leads'
import { LeadStatus } from '@prisma/client'

interface AgentPerf {
  agentId: string
  agentCode: string
  name: string
  email: string
  verificationStatus: string
  totalLeads: number
  newLeads: number
  inProgressLeads: number
  qualifiedLeads: number
  dealSubmittedLeads: number
  convertedLeads: number
  lostOrUnreachableLeads: number
  pendingFollowUps: number
  overdueFollowUps: number
  totalCommunications: number
}

interface AgentLeadRow {
  id: string
  leadRef: string
  name: string
  email: string | null
  phone: string | null
  country: string | null
  status: LeadStatus
  firstContactedAt: string | null
  assignedAgentAt: string | null
  assignedAgent: {
    id: string
    agentCode: string
    name: string
    email: string
  } | null
  communications: Array<{
    id: string
    channel: string
    direction: string
    summary: string
    isInternalNote: boolean
    createdAt: string
  }>
  followUps: Array<{
    id: string
    title: string
    channel: string
    dueAt: string
    status: string
  }>
  propertyInterests: Array<{
    id: string
    source: string | null
    property: { id: string; name: string; askingCurrency: string | null }
  }>
  deals: Array<{
    id: string
    dealRef: string
    status: string
    actualSalePrice: number | null
    saleCurrency: string | null
  }>
  _count: {
    communications: number
    followUps: number
    propertyInterests: number
  }
}

interface LeadFullHistory {
  id: string
  leadRef: string
  name: string
  email: string | null
  phone: string | null
  country: string | null
  status: LeadStatus
  outcomeReason: string | null
  outcomeNotes: string | null
  requirementsSummary: string | null
  budgetMin: number | null
  budgetMax: number | null
  budgetCurrency: string | null
  assignedAgent: { id: string; agentCode: string; name: string } | null
  communications: Array<{
    id: string
    channel: string
    direction: string
    summary: string
    outcome: string | null
    isInternalNote: boolean
    createdAt: string
    agent: { name: string; agentCode: string } | null
  }>
  followUps: Array<{
    id: string
    title: string
    channel: string
    dueAt: string
    status: string
    notes: string | null
  }>
  propertyInterests: Array<{
    id: string
    source: string | null
    property: { id: string; name: string; cityName: string | null; askingCurrency: string | null; askingPriceNumeric: number | null }
  }>
  deals: Array<{
    id: string
    dealRef: string
    status: string
    actualSalePrice: number | null
    saleCurrency: string | null
    property: { name: string }
  }>
}

export default function AdminAgentLeadsClient() {
  const [agentPerf, setAgentPerf] = useState<AgentPerf[]>([])
  const [leads, setLeads] = useState<AgentLeadRow[]>([])
  const [agents, setAgents] = useState<Array<{ id: string; agentCode: string; name: string }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [selectedAgentId, setSelectedAgentId] = useState('ALL')
  const [selectedStatus, setSelectedStatus] = useState('ALL')
  const [searchTerm, setSearchTerm] = useState('')

  const [historyLeadId, setHistoryLeadId] = useState<string | null>(null)
  const [historyData, setHistoryData] = useState<LeadFullHistory | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const qs = new URLSearchParams()
      if (selectedAgentId !== 'ALL') qs.set('agentId', selectedAgentId)
      if (selectedStatus !== 'ALL') qs.set('status', selectedStatus)

      const res = await fetch(`/api/admin/agents/leads?${qs.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load agent leads activity.')
      setAgentPerf(data.agentPerformance || [])
      setLeads(data.leads || [])
      setAgents(data.agents || [])
    } catch (err: any) {
      setError(err?.message || 'Failed to load agent leads activity.')
    } finally {
      setLoading(false)
    }
  }, [selectedAgentId, selectedStatus])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const openHistory = async (leadId: string) => {
    setHistoryLeadId(leadId)
    setHistoryData(null)
    setHistoryLoading(true)
    try {
      const res = await fetch(`/api/admin/leads/${leadId}`, { cache: 'no-store' })
      const data = await res.json()
      if (res.ok && data.lead) {
        setHistoryData(data.lead)
      }
    } finally {
      setHistoryLoading(false)
    }
  }

  const filteredLeads = leads.filter((l) => {
    if (!searchTerm.trim()) return true
    const q = searchTerm.toLowerCase()
    return (
      l.name.toLowerCase().includes(q) ||
      l.leadRef.toLowerCase().includes(q) ||
      (l.email || '').toLowerCase().includes(q) ||
      (l.assignedAgent?.name || '').toLowerCase().includes(q) ||
      (l.assignedAgent?.agentCode || '').toLowerCase().includes(q)
    )
  })

  const now = Date.now()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320] flex items-center gap-2">
            <Users className="w-6 h-6 text-[#0E2A47]" />
            <span>Agent Leads &amp; Activity Monitor</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Track assigned buyer leads, follow-up adherence, advisory interactions, and deal submissions across every agent.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchData}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-black/15 text-xs font-semibold text-[#0B1320] self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Agent Performance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {agentPerf.map((ap) => {
          const isSelected = selectedAgentId === ap.agentId
          return (
            <button
              key={ap.agentId}
              type="button"
              onClick={() => setSelectedAgentId(isSelected ? 'ALL' : ap.agentId)}
              className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-sky-50 border-sky-500 shadow-sm'
                  : 'bg-white border-black/10 hover:border-[#0E2A47]/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm text-[#0B1320]">{ap.name}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {ap.agentCode} · {ap.email}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                    ap.verificationStatus === 'VERIFIED'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  {ap.verificationStatus}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-black/5 text-center">
                <div>
                  <div className="text-base font-bold text-[#0B1320]">{ap.totalLeads}</div>
                  <div className="text-[10px] text-slate-500">Assigned</div>
                </div>
                <div>
                  <div className="text-base font-bold text-sky-700">{ap.inProgressLeads}</div>
                  <div className="text-[10px] text-slate-500">Active</div>
                </div>
                <div>
                  <div className="text-base font-bold text-amber-700">{ap.dealSubmittedLeads}</div>
                  <div className="text-[10px] text-slate-500">Submitted</div>
                </div>
                <div>
                  <div className="text-base font-bold text-emerald-700">{ap.convertedLeads}</div>
                  <div className="text-[10px] text-slate-500">Closed</div>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-600 font-mono">
                <span>{ap.totalCommunications} interactions</span>
                <span className={ap.overdueFollowUps > 0 ? 'text-rose-700 font-semibold' : ''}>
                  {ap.pendingFollowUps} follow-ups
                  {ap.overdueFollowUps > 0 ? ` (${ap.overdueFollowUps} overdue)` : ''}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-black/10 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by lead name, ref, email, or agent..."
            className="w-full bg-slate-50 border border-black/10 rounded-lg pl-9 pr-3 py-2 text-xs text-[#0B1320]"
          />
        </div>

        <select
          value={selectedAgentId}
          onChange={(e) => setSelectedAgentId(e.target.value)}
          className="bg-slate-50 border border-black/10 rounded-lg px-3 py-2 text-xs text-[#0B1320]"
        >
          <option value="ALL">All Agents</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.agentCode})
            </option>
          ))}
        </select>

        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="bg-slate-50 border border-black/10 rounded-lg px-3 py-2 text-xs text-[#0B1320]"
        >
          <option value="ALL">All Statuses</option>
          {(Object.keys(LEAD_STATUS_META) as LeadStatus[]).map((st) => (
            <option key={st} value={st}>
              {LEAD_STATUS_META[st].label}
            </option>
          ))}
        </select>
      </div>

      {/* Leads Table */}
      <div className="bg-white rounded-2xl border border-black/10 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-black/10 text-[10px] font-mono uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Lead</th>
                <th className="py-3 px-4">Assigned Agent</th>
                <th className="py-3 px-4">Pipeline Status</th>
                <th className="py-3 px-4">Latest Interaction</th>
                <th className="py-3 px-4">Next Follow-Up</th>
                <th className="py-3 px-4">Activity</th>
                <th className="py-3 px-4 text-right">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Loading agent leads activity...
                  </td>
                </tr>
              ) : filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No assigned leads match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
                  const meta = LEAD_STATUS_META[lead.status] || {
                    label: lead.status,
                    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
                  }
                  const lastComm = lead.communications[0]
                  const nextFu = lead.followUps[0]
                  const isOverdue = nextFu && new Date(nextFu.dueAt).getTime() < now

                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0B1320]">{lead.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {lead.leadRef}
                          {lead.country ? ` · ${lead.country}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {lead.assignedAgent ? (
                          <div>
                            <div className="font-medium text-[#0B1320]">
                              {lead.assignedAgent.name}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500">
                              {lead.assignedAgent.agentCode}
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        {lastComm ? (
                          <div>
                            <div className="text-[10px] font-mono text-slate-500">
                              {lastComm.isInternalNote
                                ? 'NOTE'
                                : `${lastComm.direction} · ${lastComm.channel}`}{' '}
                              · {new Date(lastComm.createdAt).toLocaleDateString()}
                            </div>
                            <div className="text-slate-700 truncate">{lastComm.summary}</div>
                          </div>
                        ) : (
                          <span className="text-slate-400">No contact yet</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {nextFu ? (
                          <div className={isOverdue ? 'text-rose-700 font-semibold' : 'text-slate-700'}>
                            <div className="flex items-center gap-1">
                              {isOverdue && <AlertTriangle className="w-3 h-3" />}
                              <span>{nextFu.title}</span>
                            </div>
                            <div className="text-[10px] font-mono">
                              {new Date(nextFu.dueAt).toLocaleString()}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">None scheduled</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        <div>{lead._count.communications} msgs</div>
                        <div>
                          {lead._count.propertyInterests} props · {lead.deals.length} deals
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openHistory(lead.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-400 text-[#0B1320] font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View History</span>
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Centered Lead Full History Modal */}
      {historyLeadId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-black/15 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] p-6 text-[#0B1320] space-y-5 shadow-2xl text-xs">
            <div className="flex items-start justify-between pb-3 border-b border-black/10">
              <div>
                <div className="text-[11px] font-mono text-[#0E2A47] font-semibold">
                  {historyData?.leadRef || 'Loading...'}
                </div>
                <h2 className="text-lg font-bold mt-0.5">
                  {historyData?.name || 'Lead Activity History'}
                </h2>
                {historyData?.assignedAgent && (
                  <p className="text-slate-500 mt-0.5">
                    Assigned to {historyData.assignedAgent.name} ({historyData.assignedAgent.agentCode})
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setHistoryLeadId(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {historyLoading || !historyData ? (
              <div className="py-10 text-center text-slate-400">Loading complete history...</div>
            ) : (
              <div className="space-y-5">
                {/* Requirements */}
                {(historyData.requirementsSummary || historyData.budgetMax || historyData.budgetMin) && (
                  <div className="rounded-xl bg-slate-50 border border-black/10 p-3.5 space-y-1">
                    <div className="font-semibold text-[#0B1320]">Buyer Requirements</div>
                    <div className="text-slate-600">
                      Budget: {historyData.budgetCurrency || 'USD'}{' '}
                      {historyData.budgetMin ?? '—'} – {historyData.budgetMax ?? '—'}
                    </div>
                    {historyData.requirementsSummary && (
                      <p className="text-slate-700">{historyData.requirementsSummary}</p>
                    )}
                  </div>
                )}

                {/* Deals */}
                {historyData.deals.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-semibold flex items-center gap-1.5 text-emerald-900">
                      <Award className="w-4 h-4 text-emerald-600" />
                      <span>Submitted / Closed Deals ({historyData.deals.length})</span>
                    </h3>
                    {historyData.deals.map((d) => (
                      <div
                        key={d.id}
                        className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-semibold">{d.property.name}</span> ·{' '}
                          <span className="font-mono text-[11px]">{d.dealRef}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold">
                            {d.saleCurrency} {d.actualSalePrice?.toLocaleString() || '—'} ({d.status})
                          </span>
                          {d.status !== 'COMPLETED' && d.status !== 'LOST' && (
                            <a
                              href="/admin/leads/deals"
                              className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-semibold"
                            >
                              Verify &amp; Close
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Recommended Properties */}
                <div className="space-y-2">
                  <h3 className="font-semibold flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-[#0E2A47]" />
                    <span>Properties &amp; Recommendations ({historyData.propertyInterests.length})</span>
                  </h3>
                  {historyData.propertyInterests.length === 0 ? (
                    <p className="text-slate-400">No properties linked yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {historyData.propertyInterests.map((pi) => (
                        <div
                          key={pi.id}
                          className="rounded-lg bg-slate-50 border border-black/10 p-2.5"
                        >
                          <div className="font-semibold">{pi.property.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {pi.source || 'ENQUIRY'} · {pi.property.askingCurrency || 'USD'}{' '}
                            {pi.property.askingPriceNumeric?.toLocaleString() || 'POA'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Follow-ups */}
                <div className="space-y-2">
                  <h3 className="font-semibold flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#0E2A47]" />
                    <span>Follow-Ups ({historyData.followUps.length})</span>
                  </h3>
                  {historyData.followUps.length === 0 ? (
                    <p className="text-slate-400">No follow-ups scheduled.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {historyData.followUps.map((fu) => (
                        <div
                          key={fu.id}
                          className="rounded-lg bg-slate-50 border border-black/10 p-2.5 flex justify-between"
                        >
                          <div>
                            <div className="font-semibold">{fu.title}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {fu.channel} · {new Date(fu.dueAt).toLocaleString()}
                            </div>
                          </div>
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-black/10 self-start">
                            {fu.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Communications */}
                <div className="space-y-2">
                  <h3 className="font-semibold flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-[#0E2A47]" />
                    <span>Communication Timeline ({historyData.communications.length})</span>
                  </h3>
                  {historyData.communications.length === 0 ? (
                    <p className="text-slate-400">No communications logged yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                      {historyData.communications.map((c) => (
                        <div
                          key={c.id}
                          className={`rounded-lg border p-2.5 ${
                            c.isInternalNote
                              ? 'bg-amber-50 border-amber-200'
                              : 'bg-slate-50 border-black/10'
                          }`}
                        >
                          <div className="flex justify-between text-[10px] font-mono text-slate-500">
                            <span>
                              {c.isInternalNote ? 'PRIVATE NOTE' : `${c.direction} · ${c.channel}`}
                              {c.agent ? ` · ${c.agent.name}` : ''}
                            </span>
                            <span>{new Date(c.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-[#0B1320] mt-1 whitespace-pre-wrap">{c.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
