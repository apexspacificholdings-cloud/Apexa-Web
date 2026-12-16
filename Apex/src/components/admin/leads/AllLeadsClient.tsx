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
  Trash2,
  Sparkles,
} from 'lucide-react'
import { useAdminToast } from '../AdminToast'
import { ApexAiLogoIcon, APEX_AI_BUTTON_CLASS, APEX_AI_BUTTON_STYLE } from '@/components/ai/ApexAiButton'
import { LEAD_STATUS_META, LEAD_STATUS_ORDER } from '@/lib/leads'
import { computePerSqftCommission, parseAreaSqft } from '@/lib/agent/financialCalculator'
import { SUPPORTED_CURRENCY_REGISTRY, formatCurrencyAmount } from '@/config/currencies'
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
  assignedSqft?: number | null
  commissionRatePerSqft?: number | null
  estimatedCommission?: number | null
  commissionStatus?: string | null
  convertedAt: string | null
  createdAt: string
  wasPreviouslyDeleted?: boolean
  reEnquiredAfterDeleteAt?: string | null
  propertyInterests: Array<{
    id: string
    source?: string | null
    pipelineStatus?: string | null
    property: {
      id: string
      name: string
      slug: string
      cityName: string | null
      area?: string | null
      areaSqft?: number | null
      commissionRatePerSqft?: number | null
    }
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
  assignedSqft?: number | null
  commissionRatePerSqft?: number | null
  estimatedCommission?: number | null
  commissionCurrency?: string | null
  commissionStatus?: string | null
  convertedAt: string | null
  createdAt: string
  wasPreviouslyDeleted?: boolean
  reEnquiredAfterDeleteAt?: string | null
  propertyInterests: Array<{
    id: string
    source: string | null
    pipelineStatus?: string | null
    recommendedByAgent?: { name: string; agentCode: string } | null
    property: {
      id: string
      name: string
      slug: string
      cityName: string | null
      price: string | null
      area?: string | null
      areaSqft?: number | null
      commissionRatePerSqft?: number | null
    }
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
    notes?: string | null
    closingDocs?: Array<{ name: string; url: string }> | null
    submittedByAgent?: { id: string; name: string; agentCode: string } | null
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
  const [aiMatching, setAiMatching] = useState(false)
  const [aiMatches, setAiMatches] = useState<
    Array<{
      id: string
      name: string
      cityName: string | null
      countryName: string
      type: string | null
      price: string | null
      fitReason: string
    }>
  >([])

  // Quick Follow-up inside drawer
  const [fuTitle, setFuTitle] = useState('')
  const [fuChannel, setFuChannel] = useState('CALL')
  const [fuDueAt, setFuDueAt] = useState('')
  const [schedulingFu, setSchedulingFu] = useState(false)
  const [closingDealId, setClosingDealId] = useState<string | null>(null)
  const [keepPublicVisible, setKeepPublicVisible] = useState(true)

  // Assign Agent & Set Per-Sqft Commission modal
  const [assignModal, setAssignModal] = useState<{
    leadId: string
    leadName: string
    leadRef: string
    agentId: string
    agentName: string
    propertyName: string
  } | null>(null)
  const [assignSqft, setAssignSqft] = useState('')
  const [assignRatePerSqft, setAssignRatePerSqft] = useState('10')
  const [assignCurrency, setAssignCurrency] = useState('INR')
  const [assigningSave, setAssigningSave] = useState(false)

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
    const paramLeadId = searchParams.get('leadId')
    if (paramLeadId) {
      setSelectedLeadId(paramLeadId)
    }
  }, [searchParams])

  useEffect(() => {
    if (selectedLeadId) {
      setAiMatches([])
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

  const handlePropertyStatusChange = async (
    leadId: string,
    interestId: string,
    propertyName: string,
    interestStatus: string
  ) => {
    try {
      const res = await fetch(`/api/admin/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interestId, interestStatus }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update property status.')
      toast('success', `"${propertyName}" stage updated to ${interestStatus}.`)
      fetchLeads()
      if (selectedLeadId === leadId) fetchProfile(leadId)
    } catch (err: any) {
      toast('error', err?.message || 'Failed to update property status.')
    }
  }

  const openCommissionModalForLead = (
    leadId: string,
    agentId: string,
    sourceLead?: {
      name: string
      leadRef: string
      assignedSqft?: number | null
      commissionRatePerSqft?: number | null
      commissionCurrency?: string | null
      propertyInterests?: Array<{
        source?: string | null
        property: {
          name: string
          area?: string | null
          areaSqft?: number | null
          commissionRatePerSqft?: number | null
        }
      }>
    } | null
  ) => {
    const agentObj = agents.find((a) => a.id === agentId)
    const interests = sourceLead?.propertyInterests || []
    const activeProp =
      interests.find((pi) => pi.source === 'EXPLICIT_INTEREST')?.property ||
      interests.find((pi) => pi.source !== 'NOT_INTERESTED')?.property ||
      interests[0]?.property

    const initialSqft =
      sourceLead?.assignedSqft ??
      (activeProp?.areaSqft !== null && activeProp?.areaSqft !== undefined
        ? Number(activeProp.areaSqft)
        : null) ??
      parseAreaSqft(activeProp?.area)

    const initialRate =
      sourceLead?.commissionRatePerSqft ??
      (activeProp?.commissionRatePerSqft !== null && activeProp?.commissionRatePerSqft !== undefined
        ? Number(activeProp.commissionRatePerSqft)
        : 10)

    const initialCurrency = (sourceLead?.commissionCurrency || 'INR').toUpperCase()

    setAssignSqft(initialSqft ? String(initialSqft) : '')
    setAssignRatePerSqft(initialRate !== null && initialRate !== undefined ? String(initialRate) : '10')
    setAssignCurrency(initialCurrency)
    setAssignModal({
      leadId,
      leadName: sourceLead?.name || 'Lead',
      leadRef: sourceLead?.leadRef || '',
      agentId,
      agentName: agentObj ? `${agentObj.name} (${agentObj.agentCode})` : 'Agent',
      propertyName: activeProp?.name || 'General Portfolio',
    })
  }

  const handleAssignAgent = async (leadId: string, agentId: string) => {
    if (!agentId) {
      try {
        const res = await fetch(`/api/admin/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ assignedAgentId: null }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Failed to unassign lead.')
        toast('success', 'Lead unassigned from agent.')
        fetchLeads()
        if (selectedLeadId === leadId) fetchProfile(leadId)
      } catch (err: any) {
        toast('error', err?.message || 'Failed to unassign lead.')
      }
      return
    }

    const row =
      profile?.id === leadId
        ? profile
        : leads.find((l) => l.id === leadId) || null
    openCommissionModalForLead(leadId, agentId, row)
  }

  const handleConfirmAssignWithCommission = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!assignModal) return
    setAssigningSave(true)
    try {
      const sqftVal = assignSqft.trim() ? Number(assignSqft) : null
      const rateVal = assignRatePerSqft.trim() ? Number(assignRatePerSqft) : null
      const res = await fetch(`/api/admin/leads/${assignModal.leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignedAgentId: assignModal.agentId,
          assignedSqft: sqftVal,
          commissionRatePerSqft: rateVal,
          commissionCurrency: assignCurrency,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to assign lead & commission.')
      toast(
        'success',
        `Assigned to ${assignModal.agentName}${
          sqftVal && rateVal ? ` · ${formatCurrencyAmount(computePerSqftCommission(sqftVal, rateVal), assignCurrency)} commission set` : ''
        }.`
      )
      const targetId = assignModal.leadId
      setAssignModal(null)
      fetchLeads()
      if (selectedLeadId === targetId) fetchProfile(targetId)
    } catch (err: any) {
      toast('error', err?.message || 'Failed to assign lead & commission.')
    } finally {
      setAssigningSave(false)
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

  const handleDeleteLead = async (leadId: string, leadName: string) => {
    if (!window.confirm(`Remove "${leadName}" from All Leads and move to Deleted Leads?`)) return
    const reason = window.prompt('Optional removal reason (shown to assigned agent if any):') || undefined
    try {
      const res = await fetch(`/api/admin/leads/${leadId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reason ? { reason } : {}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to remove lead.')
      toast('success', `"${leadName}" moved to Deleted Leads.`)
      if (selectedLeadId === leadId) setSelectedLeadId(null)
      fetchLeads()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to remove lead.')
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
    <div className="p-4 md:p-6 w-full max-w-[1600px] mx-auto space-y-5">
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

      {/* Leads Table / Mobile Cards */}
      <div className="rounded-2xl bg-white border border-black/10 overflow-hidden text-[#0B1320] shadow-sm">
        {/* Mobile Card List (No horizontal scroll) */}
        <div className="block md:hidden divide-y divide-black/10">
          {loading && leads.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Loading leads...
            </div>
          ) : leads.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No leads match your current filters.
            </div>
          ) : (
            leads.map((lead) => {
              const activeInterests = lead.propertyInterests
                .filter((pi) => pi.source !== 'NOT_INTERESTED')
                .sort((a, b) =>
                  a.source === 'EXPLICIT_INTEREST' ? -1 : b.source === 'EXPLICIT_INTEREST' ? 1 : 0
                )
              const displayList = activeInterests.length > 0 ? activeInterests : lead.propertyInterests

              return (
                <div key={lead.id} className="p-4 space-y-3">
                  {/* Top: Name, Ref & Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#0B1320] break-words">
                        {lead.name}
                      </div>
                      <div className="text-[11px] font-mono text-[#0E2A47] mt-0.5">
                        {lead.leadRef} · {lead.source.replace(/_/g, ' ')}
                      </div>
                      {lead.wasPreviouslyDeleted && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-semibold">
                          Prev. Deleted · Re-enquired
                        </span>
                      )}
                    </div>
                    <select
                      aria-label={`Status for ${lead.name}`}
                      value={lead.status}
                      onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                      className={`px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold cursor-pointer shrink-0 ${
                        STATUS_BADGE[lead.status] || 'bg-slate-100 border-slate-200 text-[#0B1320]'
                      }`}
                    >
                      {LEAD_STATUSES.map((s) => (
                        <option key={s} value={s} className="bg-white text-[#0B1320]">
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Contact & Location */}
                  <div className="rounded-xl bg-slate-50 border border-black/5 p-2.5 space-y-1 text-xs">
                    {lead.email && (
                      <div className="text-slate-700 flex items-center gap-1.5 break-all">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{lead.email}</span>
                      </div>
                    )}
                    {lead.phone && (
                      <div className="text-slate-700 flex items-center gap-1.5 font-mono text-[11px]">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{lead.phone}</span>
                      </div>
                    )}
                    {lead.country && (
                      <div className="text-slate-600 flex items-center gap-1.5 text-[11px]">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{lead.country}</span>
                      </div>
                    )}
                  </div>

                  {/* Interested Properties */}
                  {displayList.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {displayList.slice(0, 3).map((pi) => {
                        const isExplicit = pi.source === 'EXPLICIT_INTEREST'
                        return (
                          <span
                            key={pi.id}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] ${
                              isExplicit
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                                : 'bg-slate-100 border-black/10 text-[#0B1320]'
                            }`}
                          >
                            <Building2 className="w-3 h-3 text-[#0E2A47] shrink-0" />
                            <span>{pi.property.name}</span>
                          </span>
                        )
                      })}
                      {displayList.length > 3 && (
                        <span className="text-[10px] text-slate-500 self-center">
                          +{displayList.length - 3} more
                        </span>
                      )}
                    </div>
                  )}

                  {/* Agent Assign + Activity + View Button */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <select
                      aria-label={`Assign agent for ${lead.name}`}
                      value={lead.assignedAgentId || ''}
                      onChange={(e) => handleAssignAgent(lead.id, e.target.value)}
                      className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-black/15 bg-slate-50 text-[11px] text-[#0B1320]"
                    >
                      <option value="">Unassigned</option>
                      {agents.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.name} ({ag.agentCode})
                        </option>
                      ))}
                    </select>
                    <span className="text-[10px] font-mono text-slate-500">
                      {lead._count.enquiries}m · {lead._count.followUps}t
                      {lead._count.deals > 0 ? ` · ${lead._count.deals} deal` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedLeadId(lead.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#0B1320] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      View Profile
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Desktop & Tablet Table */}
        <div className="hidden md:block overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="border-b border-black/10 text-[10px] uppercase font-mono text-slate-500 bg-slate-50">
                <th className="py-2.5 px-2.5">Lead</th>
                <th className="py-2.5 px-2.5">Contact & Location</th>
                <th className="py-2.5 px-2.5">Interested Properties</th>
                <th className="py-2.5 px-2.5">Source</th>
                <th className="py-2.5 px-2.5">Status</th>
                <th className="py-2.5 px-2.5">Assign to Agent</th>
                <th className="py-2.5 px-2.5">Activity</th>
                <th className="py-2.5 px-2.5 text-right">Actions</th>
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
                    <td className="py-2.5 px-2.5">
                      <div className="font-semibold text-[#0B1320] truncate max-w-[115px]">{lead.name}</div>
                      <div className="text-[10px] font-mono text-[#0E2A47]">{lead.leadRef}</div>
                      {lead.wasPreviouslyDeleted && (
                        <span
                          title={
                            lead.reEnquiredAfterDeleteAt
                              ? `Previously deleted; re-enquired on ${new Date(lead.reEnquiredAfterDeleteAt).toLocaleDateString()}`
                              : 'This lead was previously deleted and re-enquired'
                          }
                          className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-semibold leading-tight"
                        >
                          Prev. Deleted · Re-enquired
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 space-y-0.5 max-w-[175px]">
                      {lead.email && (
                        <div className="text-slate-700 flex items-center gap-1 min-w-0">
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{lead.email}</span>
                        </div>
                      )}
                      {lead.phone && (
                        <div className="text-slate-600 flex items-center gap-1 font-mono text-[10px]">
                          <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{lead.phone}</span>
                        </div>
                      )}
                      {lead.country && (
                        <div className="text-slate-500 flex items-center gap-1 text-[10px]">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{lead.country}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5">
                      {(() => {
                        const activeInterests = lead.propertyInterests
                          .filter((pi) => pi.source !== 'NOT_INTERESTED')
                          .sort((a, b) =>
                            a.source === 'EXPLICIT_INTEREST' ? -1 : b.source === 'EXPLICIT_INTEREST' ? 1 : 0
                          )
                        const displayList = activeInterests.length > 0 ? activeInterests : lead.propertyInterests
                        if (displayList.length === 0) {
                          return <span className="text-slate-400">—</span>
                        }
                        return (
                          <div className="flex flex-wrap gap-1 max-w-[170px]">
                            {displayList.slice(0, 2).map((pi) => {
                              const isExplicit = pi.source === 'EXPLICIT_INTEREST'
                              return (
                                <span
                                  key={pi.id}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] ${
                                    isExplicit
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                                      : 'bg-slate-100 border-black/10 text-[#0B1320]'
                                  }`}
                                >
                                  <Building2 className="w-3 h-3 text-[#0E2A47] shrink-0" />
                                  <span className="truncate max-w-[130px]">
                                    {pi.property.name}
                                    {pi.pipelineStatus && pi.pipelineStatus !== 'NEW'
                                      ? ` · ${pi.pipelineStatus.replace(/_/g, ' ')}`
                                      : isExplicit
                                      ? ' (Explicit Interest)'
                                      : ''}
                                  </span>
                                </span>
                              )
                            })}
                            {displayList.length > 2 && (
                              <span className="text-[10px] text-slate-500">
                                +{displayList.length - 2} more
                              </span>
                            )}
                          </div>
                        )
                      })()}
                    </td>
                    <td className="py-2.5 px-2.5 font-mono text-[10px] text-slate-600 max-w-[90px]">
                      {lead.source.replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 px-2.5">
                      <select
                        value={lead.status}
                        onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                        className={`px-2 py-1 rounded-full border text-[10px] font-mono font-semibold cursor-pointer focus:outline-none max-w-[125px] ${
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
                    <td className="py-2.5 px-2.5">
                      <select
                        value={lead.assignedAgentId || ''}
                        onChange={(e) => handleAssignAgent(lead.id, e.target.value)}
                        className="px-2 py-1 rounded-lg border border-black/15 bg-slate-50 text-[10px] text-[#0B1320] cursor-pointer focus:outline-none focus:border-[#0E2A47] max-w-[140px]"
                      >
                        <option value="">Unassigned</option>
                        {agents.map((ag) => (
                          <option key={ag.id} value={ag.id}>
                            {ag.name} ({ag.agentCode})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-2.5 text-[10px] text-slate-500 font-mono whitespace-nowrap">
                      <div>{lead._count.enquiries}m · {lead._count.followUps}t</div>
                      {lead._count.deals > 0 && (
                        <div className="text-emerald-700 font-semibold">{lead._count.deals} deal</div>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setSelectedLeadId(lead.id)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B1320] text-[11px] font-medium transition cursor-pointer"
                        >
                          View Profile
                        </button>
                        <button
                          onClick={() => handleDeleteLead(lead.id, lead.name)}
                          title="Remove lead (move to Deleted Leads)"
                          className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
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
          <div className="bg-white border border-black/15 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] p-6 text-[#0B1320] space-y-6 shadow-2xl">
            <div className="flex items-start justify-between pb-4 border-b border-black/10">
              <div>
                <div className="text-[11px] font-mono text-[#0E2A47] font-semibold flex items-center gap-2 flex-wrap">
                  <span>{profile?.leadRef || 'Loading...'}</span>
                  {profile?.wasPreviouslyDeleted && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-sans font-semibold">
                      Previously Deleted — Re-enquired
                      {profile.reEnquiredAfterDeleteAt
                        ? ` (${new Date(profile.reEnquiredAfterDeleteAt).toLocaleDateString()})`
                        : ''}
                    </span>
                  )}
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

                  {profile.assignedAgentId && (
                    <div
                      className={`rounded-xl border p-3.5 space-y-2 ${
                        profile.commissionStatus === 'PENDING_RATE_REVIEW'
                          ? 'bg-amber-50 border-amber-400 text-amber-950 shadow-xs'
                          : 'bg-white border-black/10 text-[#0B1320]'
                      }`}
                    >
                      {profile.commissionStatus === 'PENDING_RATE_REVIEW' ? (
                        (() => {
                          const explicitPi = profile.propertyInterests.find(
                            (pi) => pi.source === 'EXPLICIT_INTEREST'
                          )
                          const notIntPi = profile.propertyInterests.find(
                            (pi) => pi.source === 'NOT_INTERESTED'
                          )
                          const targetProp = explicitPi?.property || profile.propertyInterests[0]?.property
                          return (
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold text-amber-950 uppercase tracking-wide">
                                  Property Interest Changed by Agent — Rate Review Required
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openCommissionModalForLead(profile.id, profile.assignedAgentId!, profile)
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-amber-200 hover:bg-amber-300 border border-amber-500 text-amber-950 text-[11px] font-bold cursor-pointer"
                                >
                                  Set New ₹/sqft Commission
                                </button>
                              </div>
                              <p className="text-[11px] text-amber-900 leading-relaxed">
                                {notIntPi ? (
                                  <>
                                    Original property <strong>{notIntPi.property.name}</strong> was marked Not Interested.{' '}
                                  </>
                                ) : null}
                                Lead now has <strong>Explicit Interest</strong> in{' '}
                                <strong>{targetProp?.name || 'Recommended Property'}</strong>
                                {profile.assignedSqft
                                  ? ` (${Number(profile.assignedSqft).toLocaleString()} sqft)`
                                  : ''}
                                . Please set the updated ₹/sqft commission rate for{' '}
                                <strong>{profile.assignedAgent?.name}</strong>.
                              </p>
                            </div>
                          )
                        })()
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[11px] font-mono">
                            {profile.commissionRatePerSqft && profile.assignedSqft ? (
                              <span>
                                Agent Commission:{' '}
                                <strong>{Number(profile.assignedSqft).toLocaleString()} sqft</strong> ×{' '}
                                <strong>
                                  {formatCurrencyAmount(
                                    Number(profile.commissionRatePerSqft),
                                    profile.commissionCurrency || 'INR'
                                  )}
                                  /sqft
                                </strong>{' '}
                                ={' '}
                                <strong className="text-emerald-700">
                                  {formatCurrencyAmount(
                                    Number(profile.estimatedCommission || 0),
                                    profile.commissionCurrency || 'INR'
                                  )}
                                </strong>
                              </span>
                            ) : (
                              <span className="text-slate-500">Agent per-sqft commission not set yet.</span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              openCommissionModalForLead(profile.id, profile.assignedAgentId!, profile)
                            }
                            className="px-2.5 py-1 rounded bg-sky-100 hover:bg-sky-200 border border-sky-400 text-[#0B1320] text-[11px] font-semibold cursor-pointer"
                          >
                            {profile.commissionRatePerSqft
                              ? `Edit ${profile.commissionCurrency || 'INR'} Rate`
                              : 'Set Commission Rate'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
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
                      {profile.deals.map((d) => {
                        const docs = Array.isArray(d.closingDocs) ? d.closingDocs : []
                        return (
                          <div
                            key={d.id}
                            className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="font-semibold text-[#0B1320]">{d.property.name}</div>
                                <div className="text-[11px] font-mono text-slate-600">
                                  {d.dealRef} · {d.status}
                                  {d.submittedByAgent
                                    ? ` · Submitted by ${d.submittedByAgent.name} (${d.submittedByAgent.agentCode})`
                                    : ''}
                                </div>
                              </div>
                              {d.actualSalePrice !== null && (
                                <div className="text-right font-mono font-bold text-emerald-700">
                                  {d.saleCurrency} {Number(d.actualSalePrice).toLocaleString()}
                                </div>
                              )}
                            </div>

                            {docs.length > 0 && (
                              <div className="bg-white rounded-lg border border-emerald-200 p-2.5 space-y-1">
                                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                                  Uploaded Closing Documents ({docs.length})
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {docs.map((doc, idx) => (
                                    <a
                                      key={`${doc.url}-${idx}`}
                                      href={doc.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-50 hover:bg-sky-100 border border-sky-300 text-[#0E2A47] text-[11px] font-semibold"
                                    >
                                      <span>{doc.name || `Document ${idx + 1}`} ↗</span>
                                    </a>
                                  ))}
                                </div>
                              </div>
                            )}

                            {d.status !== 'COMPLETED' && d.status !== 'LOST' && (
                              <div className="bg-white rounded-lg border border-amber-300 p-3 space-y-2">
                                <div className="text-[11px] font-semibold text-[#0B1320]">
                                  Final Admin Verification &amp; Deal Closure
                                </div>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <select
                                    value={keepPublicVisible ? 'OPTION_A' : 'OPTION_B'}
                                    onChange={(e) => setKeepPublicVisible(e.target.value === 'OPTION_A')}
                                    className="bg-slate-50 border border-black/15 rounded-lg px-2.5 py-1.5 text-[11px] text-[#0B1320]"
                                  >
                                    <option value="OPTION_A">Option A: Keep in Public Showcase (More Units Available)</option>
                                    <option value="OPTION_B">Option B: Remove from Public Showcase (Fully Sold)</option>
                                  </select>
                                  <button
                                    type="button"
                                    disabled={closingDealId === d.id}
                                    onClick={async () => {
                                      setClosingDealId(d.id)
                                      try {
                                        const res = await fetch(`/api/admin/properties/${d.property.id}/close-deal`, {
                                          method: 'POST',
                                          headers: { 'Content-Type': 'application/json' },
                                          body: JSON.stringify({
                                            actualSalePrice: Number(d.actualSalePrice || 0),
                                            currency: d.saleCurrency || 'USD',
                                            keepPubliclyVisible: keepPublicVisible,
                                            buyerName: profile.name,
                                            buyerContact: profile.email || profile.phone || undefined,
                                            leadId: profile.id,
                                            notes: d.notes || `Verified & closed from Lead Profile (${d.dealRef})`,
                                          }),
                                        })
                                        const data = await res.json()
                                        if (!res.ok) throw new Error(data.error || 'Failed to close deal.')
                                        toast('success', 'Deal verified & closed! Confirmation emails sent to buyer and agent.')
                                        fetchProfile(profile.id)
                                        fetchLeads()
                                      } catch (err: any) {
                                        toast('error', err?.message || 'Failed to close deal.')
                                      } finally {
                                        setClosingDealId(null)
                                      }
                                    }}
                                    className="px-3.5 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 border border-emerald-500 text-emerald-950 font-semibold text-xs cursor-pointer"
                                  >
                                    {closingDealId === d.id ? 'Verifying & Closing...' : 'Verify & Close Deal'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Interested Properties */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#0E2A47]" />
                      <span>Interested Properties ({profile.propertyInterests.length})</span>
                    </h3>
                    <button
                      type="button"
                      disabled={aiMatching}
                      onClick={async () => {
                        setAiMatching(true)
                        try {
                          const res = await fetch('/api/ai/match-properties', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            credentials: 'include',
                            body: JSON.stringify({ leadId: profile.id }),
                          })
                          const data = await res.json().catch(() => null)
                          if (!res.ok) throw new Error(data?.error || 'Failed to match properties.')
                          const list = Array.isArray(data?.matches) ? data.matches : []
                          setAiMatches(list)
                          if (list.length === 0) toast('error', 'No additional published properties matched.')
                        } catch (err: any) {
                          toast('error', err?.message || 'Unable to match properties.')
                        } finally {
                          setAiMatching(false)
                        }
                      }}
                      className={APEX_AI_BUTTON_CLASS}
                      style={APEX_AI_BUTTON_STYLE}
                    >
                      <ApexAiLogoIcon size={14} />
                      <span>{aiMatching ? 'Matching...' : 'Apex AI — Match Properties'}</span>
                    </button>
                  </div>
                  {aiMatches.length > 0 && (
                    <div className="rounded-xl border border-[#D8D0C5] bg-[#FAF8F5] p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                          AI Portfolio Matches ({aiMatches.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => setAiMatches([])}
                          className="text-[11px] text-slate-500 hover:text-[#0B1320] cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {aiMatches.map((m) => (
                          <div key={m.id} className="rounded-lg border border-[#E7E1D8] bg-white p-2.5">
                            <div className="font-semibold text-[#0B1320] truncate">{m.name}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {[m.cityName, m.countryName].filter(Boolean).join(', ')} · {m.price || 'POA'}
                            </div>
                            <p className="text-[11px] text-[#334155] mt-1">{m.fitReason}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {profile.propertyInterests.length === 0 ? (
                    <p className="text-slate-500">No specific properties linked yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {profile.propertyInterests.map((pi) => (
                        <div
                          key={pi.id}
                          className="rounded-xl bg-slate-50 border border-black/10 p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-[#0B1320] truncate">{pi.property.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {pi.property.cityName || '—'} · {pi.source || 'INTEREST'}
                            </div>
                          </div>
                          <select
                            aria-label={`Status for ${pi.property.name}`}
                            value={pi.pipelineStatus || 'NEW'}
                            onChange={(e) =>
                              handlePropertyStatusChange(
                                profile.id,
                                pi.id,
                                pi.property.name,
                                e.target.value
                              )
                            }
                            className={`px-2 py-1 rounded-lg border text-[10px] font-mono font-semibold cursor-pointer shrink-0 ${
                              STATUS_BADGE[pi.pipelineStatus || 'NEW'] ||
                              'bg-white border-black/15 text-[#0B1320]'
                            }`}
                          >
                            {LEAD_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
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
                        {fu.outcome && (
                          <div className="text-[11px] text-emerald-800 mt-0.5">
                            <span className="font-semibold">Call Note:</span> {fu.outcome}
                          </div>
                        )}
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

      {/* Assign Agent & Set Per-Sqft Commission Modal */}
      {assignModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-black/15 rounded-2xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl text-[#0B1320]">
            <div className="flex items-start justify-between pb-3 border-b border-black/10">
              <div>
                <div className="text-[11px] font-mono text-[#0E2A47] font-semibold">
                  {assignModal.leadRef} · {assignModal.leadName}
                </div>
                <h3 className="text-base font-bold mt-0.5">Assign Agent &amp; Set Commission</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Assigning to <span className="font-semibold text-[#0B1320]">{assignModal.agentName}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModal(null)}
                className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmAssignWithCommission} className="space-y-3">
              <div className="rounded-xl bg-slate-50 border border-black/10 p-3">
                <span className="text-[10px] font-mono uppercase text-slate-400 block">
                  Interested Property
                </span>
                <span className="font-semibold text-sm text-[#0B1320]">
                  {assignModal.propertyName}
                </span>
              </div>

              <div>
                <label className="text-slate-700 font-medium block mb-1">
                  Commission Currency *
                </label>
                <select
                  value={assignCurrency}
                  onChange={(e) => setAssignCurrency(e.target.value)}
                  className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2 font-mono text-[#0B1320]"
                >
                  {Object.values(SUPPORTED_CURRENCY_REGISTRY).map((cur) => (
                    <option key={cur.code} value={cur.code}>
                      {cur.code} ({cur.symbol}) — {cur.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 font-medium block mb-1">
                    Property Area (Sqft) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={assignSqft}
                    onChange={(e) => setAssignSqft(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2 font-mono text-[#0B1320]"
                  />
                </div>
                <div>
                  <label className="text-slate-700 font-medium block mb-1">
                    Commission per Sqft ({SUPPORTED_CURRENCY_REGISTRY[assignCurrency]?.symbol || assignCurrency}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    required
                    value={assignRatePerSqft}
                    onChange={(e) => setAssignRatePerSqft(e.target.value)}
                    placeholder="e.g. 10"
                    className="w-full bg-slate-50 border border-black/15 rounded-lg px-3 py-2 font-mono text-[#0B1320]"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between">
                <span className="text-emerald-900 font-medium">
                  Calculated Total Commission ({assignCurrency}):
                </span>
                <span className="text-base font-mono font-bold text-emerald-800">
                  {formatCurrencyAmount(
                    computePerSqftCommission(Number(assignSqft), Number(assignRatePerSqft)),
                    assignCurrency
                  )}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignModal(null)}
                  className="px-4 py-2 rounded-lg border border-black/15 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigningSave}
                  className="px-4 py-2 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-500 text-[#0B1320] font-semibold cursor-pointer"
                >
                  {assigningSave ? 'Saving...' : 'Assign Lead & Save Commission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
