'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  Search,
  Plus,
  X,
  Building2,
  Mail,
  Phone,
  MapPin,
  Clock,
  Award,
  MessageSquare,
  CalendarPlus,
  RefreshCw,
} from 'lucide-react'
import { useAdminToast } from '../AdminToast'
import { LEAD_STATUS_META, LEAD_STATUS_ORDER } from '@/lib/leads'
import { LeadStatus } from '@prisma/client'

interface PropertyOption {
  id: string
  name: string
  cityName: string | null
}

interface AgentOption {
  id: string
  agentCode: string
  name: string
  verificationStatus: string
}

interface LeadRow {
  id: string
  leadRef: string
  name: string
  email: string | null
  phone: string | null
  country: string | null
  status: string
  source: string
  notes: string | null
  assignedAgentId: string | null
  assignedAgent: { id: string; agentCode: string; name: string } | null
  convertedAt: string | null
  createdAt: string
  propertyInterests: Array<{
    id: string
    property: { id: string; name: string; slug: string; cityName: string | null }
  }>
  _count: {
    enquiries: number
    followUps: number
    deals: number
    propertyInterests: number
  }
}

interface LeadProfile {
  id: string
  leadRef: string
  name: string
  email: string | null
  phone: string | null
  country: string | null
  status: string
  source: string
  notes: string | null
  assignedAgentId: string | null
  assignedAgent: { id: string; agentCode: string; name: string } | null
  firstContactedAt?: string | null
  outcomeReason?: string | null
  outcomeNotes?: string | null
  preferredCountry?: string | null
  budgetMin?: number | null
  budgetMax?: number | null
  budgetCurrency?: string | null
  convertedAt: string | null
  createdAt: string
  propertyInterests: Array<{
    id: string
    source: string | null
    recommendedByAgent?: { name: string; agentCode: string } | null
    property: { id: string; name: string; slug: string; cityName: string | null; price: string | null }
  }>
  communications?: Array<{
    id: string
    channel: string
    direction: string
    summary: string
    outcome: string | null
    isInternalNote: boolean
    createdAt: string
    agent: { name: string; agentCode: string } | null
  }>
  enquiries: Array<{
    id: string
    enquiryRef: string
    subject: string | null
    message: string | null
    messageStatus: string
    submittedAt: string
    property: { id: string; name: string } | null
    replies: Array<{ id: string; channel: string; direction: string; body: string; sentAt: string }>
    notes: Array<{ id: string; note: string; createdAt: string }>
  }>
  followUps: Array<{
    id: string
    title: string
    channel: string
    status: string
    dueAt: string
    outcome: string | null
  }>
  deals: Array<{
    id: string
    dealRef: string
    status: string
    actualSalePrice: string | number | null
    saleCurrency: string | null
    closedAt: string | null
    property: { id: string; name: string; cityName: string | null }
  }>
}

const LEAD_STATUSES = LEAD_STATUS_ORDER
const LEAD_SOURCES = [
  'PROPERTY_INTEREST',
  'WEBSITE_CONTACT',
  'PHONE_INQUIRY',
  'DIRECT_EMAIL',
  'REFERRAL',
  'MANUAL',
] as const

const STATUS_BADGE: Record<string, string> = Object.fromEntries(
  Object.entries(LEAD_STATUS_META).map(([k, v]) => [k, v.badgeClass])
)

export default function AllLeadsClient({
  properties,
  agents,
}: {
  properties: PropertyOption[]
  agents: AgentOption[]
}) {
  const searchParams = useSearchParams()
  const { toast } = useAdminToast()

  const [leads, setLeads] = useState<LeadRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'ALL')
  const [sourceFilter, setSourceFilter] = useState<string>('ALL')
  const [total, setTotal] = useState(0)

  // Add Lead Modal
  const [showAddModal, setShowAddModal] = useState(false)
  const [newLeadName, setNewLeadName] = useState('')
  const [newLeadEmail, setNewLeadEmail] = useState('')
  const [newLeadPhone, setNewLeadPhone] = useState('')
  const [newLeadCountry, setNewLeadCountry] = useState('')
  const [newLeadSource, setNewLeadSource] = useState<string>('MANUAL')
  const [newLeadPropertyId, setNewLeadPropertyId] = useState('')
  const [newLeadNotes, setNewLeadNotes] = useState('')
  const [creating, setCreating] = useState(false)

  // Profile Drawer
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(searchParams.get('leadId'))
  const [profile, setProfile] = useState<LeadProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileNotes, setProfileNotes] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)

  // Quick Follow-up inside drawer
  const [fuTitle, setFuTitle] = useState('')
  const [fuChannel, setFuChannel] = useState('CALL')
  const [fuDueAt, setFuDueAt] = useState('')
  const [schedulingFu, setSchedulingFu] = useState(false)

  const fetchLeads = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams()
      if (search.trim()) qs.set('search', search.trim())
      if (statusFilter !== 'ALL') qs.set('status', statusFilter)
      if (sourceFilter !== 'ALL') qs.set('source', sourceFilter)
      qs.set('limit', '50')

      const res = await fetch(`/api/admin/leads?${qs.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load leads.')
      setLeads(data.leads || [])
      setTotal(data.pagination?.total || 0)
    } catch (err: any) {
      toast('error', err?.message || 'Failed to load leads.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, sourceFilter, toast])

  useEffect(() => {
    const timer = setTimeout(fetchLeads, 200)
    return () => clearTimeout(timer)
  }, [fetchLeads])

  const fetchProfile = useCallback(
    async (id: string) => {
      setProfileLoading(true)
      try {
        const res = await fetch(`/api/admin/leads/${id}`, { cache: 'no-store' })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Failed to load lead profile.')
        setProfile(data.lead)
        setProfileNotes(data.lead?.notes || '')
      } catch (err: any) {
        toast('error', err?.message || 'Failed to load lead profile.')
      } finally {
        setProfileLoading(false)
      }
    },
    [toast]
  )

  useEffect(() => {
    if (selectedLeadId) {
      fetchProfile(selectedLeadId)
    } else {
      setProfile(null)
    }
  }, [selectedLeadId, fetchProfile])

  const handleStatusChange = async (leadId: string, nextStatus: string) => {
    try {
      const res = await fetch(`/api/admin/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update status.')
      toast('success', `Lead status updated to ${nextStatus}.`)
      fetchLeads()
      if (selectedLeadId === leadId) {
        fetchProfile(leadId)
      }
    } catch (err: any) {
      toast('error', err?.message || 'Failed to update status.')
    }
  }

  const handleAssignAgent = async (leadId: string, agentId: string) => {
    try {
      const res = await fetch(`/api/admin/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedAgentId: agentId || null }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to assign lead.')
      const assignedName = data.lead?.assignedAgent?.name
      toast(
        'success',
        assignedName
          ? `Lead assigned to ${assignedName} (notification sent).`
          : 'Lead unassigned from agent.'
      )
      fetchLeads()
      if (selectedLeadId === leadId) {
        fetchProfile(leadId)
      }
    } catch (err: any) {
      toast('error', err?.message || 'Failed to assign lead.')
    }
  }

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    try {
      const res = await fetch('/api/admin/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newLeadName.trim(),
          email: newLeadEmail.trim() || null,
          phone: newLeadPhone.trim() || null,
          country: newLeadCountry.trim() || null,
          source: newLeadSource,
          notes: newLeadNotes.trim() || null,
          propertyIds: newLeadPropertyId ? [newLeadPropertyId] : [],
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create lead.')
      toast('success', `Lead ${data.lead.leadRef} created.`)
      setShowAddModal(false)
      setNewLeadName('')
      setNewLeadEmail('')
      setNewLeadPhone('')
      setNewLeadCountry('')
      setNewLeadPropertyId('')
      setNewLeadNotes('')
      fetchLeads()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to create lead.')
    } finally {
      setCreating(false)
    }
  }

  const handleSaveNotes = async () => {
    if (!profile) return
    setSavingNotes(true)
    try {
      const res = await fetch(`/api/admin/leads/${profile.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: profileNotes }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save notes.')
      toast('success', 'Lead notes saved.')
      fetchProfile(profile.id)
    } catch (err: any) {
      toast('error', err?.message || 'Failed to save notes.')
    } finally {
      setSavingNotes(false)
    }
  }

  const handleScheduleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !fuTitle.trim() || !fuDueAt) return
    setSchedulingFu(true)
    try {
      const res = await fetch('/api/admin/leads/follow-ups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: profile.id,
          title: fuTitle.trim(),
          channel: fuChannel,
          dueAt: new Date(fuDueAt).toISOString(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to schedule follow-up.')
      toast('success', 'Follow-up scheduled.')
      setFuTitle('')
      setFuDueAt('')
      fetchProfile(profile.id)
      fetchLeads()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to schedule follow-up.')
    } finally {
      setSchedulingFu(false)
    }
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320]">All Leads</h1>
          <p className="text-xs text-[#0B1320]/70 mt-1">
            Centralized customer directory, conversion stage tracking, and purchase history ({total} total).
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchLeads}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-black/15 text-[#0B1320] text-xs font-medium hover:bg-slate-50 transition cursor-pointer shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-100 text-[#0B1320] border border-sky-500 text-xs font-semibold hover:bg-sky-200 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Lead</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-black/10 p-4 flex flex-col md:flex-row gap-3 shadow-sm">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, phone, Lead Ref, or country..."
            className="w-full bg-slate-50 border border-black/10 rounded-lg pl-9 pr-3 py-2 text-xs text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:border-[#0E2A47]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-50 border border-black/10 rounded-lg px-3 py-2 text-xs text-[#0B1320] focus:outline-none focus:border-[#0E2A47]"
        >
          <option value="ALL">All Statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="bg-slate-50 border border-black/10 rounded-lg px-3 py-2 text-xs text-[#0B1320] focus:outline-none focus:border-[#0E2A47]"
        >
          <option value="ALL">All Sources</option>
          {LEAD_SOURCES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>

      {/* Leads Table */}
      <div className="rounded-2xl bg-white border border-black/10 overflow-hidden text-[#0B1320] shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-black/10 text-[11px] uppercase font-mono text-slate-500 bg-slate-50">
                <th className="py-3 px-4">Lead</th>
                <th className="py-3 px-4">Contact & Location</th>
                <th className="py-3 px-4">Interested Properties</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Assign to Agent</th>
                <th className="py-3 px-4">Activity</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {loading && leads.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Loading leads...
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No leads match your current filters.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0B1320]">{lead.name}</div>
                      <div className="text-[11px] font-mono text-[#0E2A47]">{lead.leadRef}</div>
                    </td>
                    <td className="py-3.5 px-4 space-y-0.5">
                      {lead.email && (
                        <div className="text-slate-700 flex items-center gap-1.5">
                          <Mail className="w-3 h-3 text-slate-400" />
                          <span>{lead.email}</span>
                        </div>
                      )}
                      {lead.phone && (
                        <div className="text-slate-600 flex items-center gap-1.5 font-mono">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{lead.phone}</span>
                        </div>
                      )}
                      {lead.country && (
                        <div className="text-slate-500 flex items-center gap-1.5 text-[11px]">
                          <MapPin className="w-3 h-3" />
                          <span>{lead.country}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {lead.propertyInterests.length === 0 ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {lead.propertyInterests.slice(0, 2).map((pi) => (
                            <span
                              key={pi.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-black/10 text-[11px] text-[#0B1320]"
                            >
                              <Building2 className="w-3 h-3 text-[#0E2A47]" />
                              <span className="truncate max-w-[140px]">{pi.property.name}</span>
                            </span>
                          ))}
                          {lead.propertyInterests.length > 2 && (
                            <span className="text-[11px] text-slate-500">
                              +{lead.propertyInterests.length - 2} more
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600">
                      {lead.source.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={lead.status}
                        onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                        className={`px-2.5 py-1 rounded-full border text-[11px] font-mono font-semibold cursor-pointer focus:outline-none ${
                          STATUS_BADGE[lead.status] || 'bg-slate-100 border-slate-200 text-[#0B1320]'
                        }`}
                      >
                        {LEAD_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-white text-[#0B1320]">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={lead.assignedAgentId || ''}
                        onChange={(e) => handleAssignAgent(lead.id, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-black/15 bg-slate-50 text-[11px] text-[#0B1320] cursor-pointer focus:outline-none focus:border-[#0E2A47] max-w-[180px]"
                      >
                        <option value="">Unassigned</option>
                        {agents.map((ag) => (
                          <option key={ag.id} value={ag.id}>
                            {ag.name} ({ag.agentCode})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-slate-500 font-mono">
                      <div>{lead._count.enquiries} msgs · {lead._count.followUps} tasks</div>
                      {lead._count.deals > 0 && (
                        <div className="text-emerald-700 font-semibold">{lead._count.deals} deal(s)</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setSelectedLeadId(lead.id)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B1320] text-xs font-medium transition cursor-pointer"
                      >
                        View Profile
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Lead Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-black/15 rounded-2xl max-w-lg w-full p-6 text-[#0B1320] space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-black/10">
              <h3 className="text-sm font-semibold">Add New Lead</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-500 hover:text-black cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateLead} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-700 font-medium block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={newLeadName}
                  onChange={(e) => setNewLeadName(e.target.value)}
                  placeholder="e.g. Tariq Al Mansoor"
                  className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2 text-[#0B1320]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 font-medium block mb-1">Email</label>
                  <input
                    type="email"
                    value={newLeadEmail}
                    onChange={(e) => setNewLeadEmail(e.target.value)}
                    placeholder="buyer@example.com"
                    className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2 text-[#0B1320]"
                  />
                </div>
                <div>
                  <label className="text-slate-700 font-medium block mb-1">Phone</label>
                  <input
                    type="text"
                    value={newLeadPhone}
                    onChange={(e) => setNewLeadPhone(e.target.value)}
                    placeholder="+971501234567"
                    className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2 text-[#0B1320]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 font-medium block mb-1">Country / Location</label>
                  <input
                    type="text"
                    value={newLeadCountry}
                    onChange={(e) => setNewLeadCountry(e.target.value)}
                    placeholder="UAE"
                    className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2 text-[#0B1320]"
                  />
                </div>
                <div>
                  <label className="text-slate-700 font-medium block mb-1">Source</label>
                  <select
                    value={newLeadSource}
                    onChange={(e) => setNewLeadSource(e.target.value)}
                    className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2 text-[#0B1320]"
                  >
                    {LEAD_SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-slate-700 font-medium block mb-1">Interested Property (Optional)</label>
                <select
                  value={newLeadPropertyId}
                  onChange={(e) => setNewLeadPropertyId(e.target.value)}
                  className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2 text-[#0B1320]"
                >
                  <option value="">None selected</option>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.cityName ? `(${p.cityName})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-700 font-medium block mb-1">Notes</label>
                <textarea
                  rows={3}
                  value={newLeadNotes}
                  onChange={(e) => setNewLeadNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2 text-[#0B1320]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-black/15 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-500 text-[#0B1320] font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {creating ? 'Creating...' : 'Create Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Centered Lead Profile Modal */}
      {selectedLeadId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-black/15 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 text-[#0B1320] space-y-6 shadow-2xl">
            <div className="flex items-start justify-between pb-4 border-b border-black/10">
              <div>
                <div className="text-[11px] font-mono text-[#0E2A47] font-semibold">
                  {profile?.leadRef || 'Loading...'}
                </div>
                <h2 className="text-xl font-bold mt-0.5">{profile?.name || 'Lead Profile'}</h2>
                <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-3">
                  {profile?.email && <span>{profile.email}</span>}
                  {profile?.phone && <span className="font-mono">{profile.phone}</span>}
                  {profile?.country && <span>{profile.country}</span>}
                  {profile?.firstContactedAt && (
                    <span className="font-mono text-emerald-700">
                      First Contacted: {new Date(profile.firstContactedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
                {profile?.outcomeReason && (
                  <div className="mt-2 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900">
                    Outcome Reason: <span className="font-semibold">{profile.outcomeReason}</span>
                    {profile.outcomeNotes ? ` — ${profile.outcomeNotes}` : ''}
                  </div>
                )}
              </div>
              <button
                onClick={() => setSelectedLeadId(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {profileLoading || !profile ? (
              <div className="py-12 text-center text-slate-500 text-xs">Loading customer profile...</div>
            ) : (
              <div className="space-y-6 text-xs">
                {/* Status, Agent Assignment & Notes */}
                <div className="rounded-xl bg-slate-50 border border-black/10 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-700">Pipeline Status</span>
                      <select
                        value={profile.status}
                        onChange={(e) => handleStatusChange(profile.id, e.target.value)}
                        className="bg-white border border-black/15 rounded-lg px-3 py-1.5 text-xs font-mono text-[#0B1320]"
                      >
                        {LEAD_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-700">Assigned Agent</span>
                      <select
                        value={profile.assignedAgentId || ''}
                        onChange={(e) => handleAssignAgent(profile.id, e.target.value)}
                        className="bg-white border border-black/15 rounded-lg px-3 py-1.5 text-xs text-[#0B1320]"
                      >
                        <option value="">Unassigned</option>
                        {agents.map((ag) => (
                          <option key={ag.id} value={ag.id}>
                            {ag.name} ({ag.agentCode})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-slate-600 block mb-1">Internal Notes</label>
                    <textarea
                      rows={3}
                      value={profileNotes}
                      onChange={(e) => setProfileNotes(e.target.value)}
                      className="w-full bg-white border border-black/15 rounded-lg px-3 py-2 text-[#0B1320]"
                    />
                    <div className="flex justify-end mt-2">
                      <button
                        onClick={handleSaveNotes}
                        disabled={savingNotes}
                        className="px-3 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-500 text-[#0B1320] font-semibold cursor-pointer"
                      >
                        {savingNotes ? 'Saving...' : 'Save Notes'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Purchased / Active Deals */}
                <div className="space-y-2">
                  <h3 className="font-semibold text-sm flex items-center gap-2">
                    <Award className="w-4 h-4 text-emerald-600" />
                    <span>Deals & Transactions ({profile.deals.length})</span>
                  </h3>
                  {profile.deals.length === 0 ? (
                    <p className="text-slate-500">No property deals linked yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {profile.deals.map((d) => (
                        <div
                          key={d.id}
                          className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 flex items-center justify-between"
                        >
                          <div>
                            <div className="font-semibold text-[#0B1320]">{d.property.name}</div>
                            <div className="text-[11px] font-mono text-slate-600">
                              {d.dealRef} · {d.status}
                            </div>
                          </div>
                          {d.actualSalePrice !== null && (
                            <div className="text-right font-mono font-bold text-emerald-700">
                              {d.saleCurrency} {Number(d.actualSalePrice).toLocaleString()}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Interested Properties */}
                <div className="space-y-2">
                  <h3 className="font-semibold text-sm flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#0E2A47]" />
                    <span>Interested Properties ({profile.propertyInterests.length})</span>
                  </h3>
                  {profile.propertyInterests.length === 0 ? (
                    <p className="text-slate-500">No specific properties linked yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {profile.propertyInterests.map((pi) => (
                        <div
                          key={pi.id}
                          className="rounded-xl bg-slate-50 border border-black/10 p-3"
                        >
                          <div className="font-medium text-[#0B1320]">{pi.property.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {pi.property.cityName || '—'} · {pi.source || 'INTEREST'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Follow-ups */}
                <div className="space-y-2">
                  <h3 className="font-semibold text-sm flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>Follow-ups ({profile.followUps.length})</span>
                  </h3>
                  <form
                    onSubmit={handleScheduleFollowUp}
                    className="rounded-xl bg-slate-50 border border-black/10 p-3 grid grid-cols-1 sm:grid-cols-4 gap-2"
                  >
                    <input
                      type="text"
                      required
                      value={fuTitle}
                      onChange={(e) => setFuTitle(e.target.value)}
                      placeholder="Follow-up title..."
                      className="sm:col-span-2 bg-white border border-black/15 rounded-lg px-2.5 py-1.5 text-[#0B1320]"
                    />
                    <select
                      value={fuChannel}
                      onChange={(e) => setFuChannel(e.target.value)}
                      className="bg-white border border-black/15 rounded-lg px-2 py-1.5 text-[#0B1320]"
                    >
                      <option value="CALL">CALL</option>
                      <option value="EMAIL">EMAIL</option>
                      <option value="WHATSAPP">WHATSAPP</option>
                      <option value="MEETING">MEETING</option>
                      <option value="SITE_VISIT">SITE VISIT</option>
                    </select>
                    <input
                      type="datetime-local"
                      required
                      value={fuDueAt}
                      onChange={(e) => setFuDueAt(e.target.value)}
                      className="bg-white border border-black/15 rounded-lg px-2 py-1.5 text-[#0B1320]"
                    />
                    <button
                      type="submit"
                      disabled={schedulingFu}
                      className="sm:col-span-4 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-sky-100 text-[#0B1320] border border-sky-500 font-semibold hover:bg-sky-200 cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      <span>{schedulingFu ? 'Scheduling...' : 'Schedule Follow-up'}</span>
                    </button>
                  </form>
                  {profile.followUps.map((fu) => (
                    <div
                      key={fu.id}
                      className="rounded-xl bg-slate-50 border border-black/10 p-3 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-medium text-[#0B1320]">{fu.title}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {fu.channel} · Due {new Date(fu.dueAt).toLocaleString()}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-black/10">
                        {fu.status}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Agent & Admin Communication Timeline */}
                {profile.communications && profile.communications.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#0E2A47]" />
                      <span>Agent & Advisory Interactions ({profile.communications.length})</span>
                    </h3>
                    <div className="space-y-2">
                      {profile.communications.map((c) => (
                        <div
                          key={c.id}
                          className={`rounded-xl p-3 border space-y-1 ${
                            c.isInternalNote
                              ? 'bg-amber-50 border-amber-200'
                              : 'bg-slate-50 border-black/10'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                            <span>
                              {c.isInternalNote ? 'PRIVATE NOTE' : `${c.direction} · ${c.channel}`}
                              {c.agent ? ` · ${c.agent.name} (${c.agent.agentCode})` : ''}
                            </span>
                            <span>{new Date(c.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-slate-800">{c.summary}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Linked Messages */}
                <div className="space-y-2">
                  <h3 className="font-semibold text-sm flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-sky-600" />
                    <span>Message Timeline ({profile.enquiries.length})</span>
                  </h3>
                  {profile.enquiries.length === 0 ? (
                    <p className="text-slate-500">No messages linked yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {profile.enquiries.map((enq) => (
                        <div
                          key={enq.id}
                          className="rounded-xl bg-slate-50 border border-black/10 p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[#0E2A47] font-semibold">{enq.enquiryRef}</span>
                            <span className="text-[10px] font-mono text-slate-500">
                              {enq.messageStatus.replace(/_/g, ' ')} ·{' '}
                              {new Date(enq.submittedAt).toLocaleDateString()}
                            </span>
                          </div>
                          {enq.message && <p className="text-slate-700">{enq.message}</p>}
                          <div className="text-[11px] text-slate-500 font-mono">
                            {enq.replies.length} replies · {enq.notes.length} notes
                          </div>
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
