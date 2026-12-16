'use client'

import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { copyTextToClipboard } from '@/lib/clipboard'
import {
  Users,
  UserPlus,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Copy,
  Check,
  Building,
  Mail,
  Phone,
  MapPin,
  Percent,
  X,
  ExternalLink,
  Eye,
  Shield,
  FileText,
  FileCheck,
  Download,
  RefreshCw,
  Image as ImageIcon,
  Key,
  Lock,
  LogIn,
  Pencil,
} from 'lucide-react'

export interface AgentListItem {
  id: string
  agentCode: string
  name: string
  email: string
  phone: string
  verificationStatus: 'UNVERIFIED' | 'PENDING_REVIEW' | 'VERIFIED' | 'SUSPENDED'
  locationCity: string | null
  agencyName: string | null
  defaultCommissionPct: number
  propertiesCount: number
  inquiryRef: string | null
  createdAt: string
}

interface AgentsManagementClientProps {
  initialAgents: AgentListItem[]
}

export default function AgentsManagementClient({
  initialAgents,
}: AgentsManagementClientProps) {
  const [agents, setAgents] = useState<AgentListItem[]>(initialAgents)
  const searchParams = useSearchParams()

  useEffect(() => {
    setAgents(initialAgents)
  }, [initialAgents])

  useEffect(() => {
    const targetId = searchParams?.get('id')
    if (targetId) {
      handleOpenDossier(targetId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Form states
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [agencyName, setAgencyName] = useState('')
  const [locationCity, setLocationCity] = useState('')
  const [defaultCommissionPct, setDefaultCommissionPct] = useState('2.00')

  // Credentials success dialog state
  const [createdCredentials, setCreatedCredentials] = useState<{
    agentCode: string
    name: string
    email: string
    temporaryPassword: string
  } | null>(null)
  const [copied, setCopied] = useState(false)

  // Dossier modal & inspect state
  const [selectedAgentDossier, setSelectedAgentDossier] = useState<any | null>(null)
  const [isDossierOpen, setIsDossierOpen] = useState(false)
  const [loadingDossier, setLoadingDossier] = useState(false)
  const [dossierError, setDossierError] = useState<string | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [activeDossierTab, setActiveDossierTab] = useState<'documents' | 'properties'>('documents')

  async function handleOpenDossier(agentId: string) {
    setIsDossierOpen(true)
    setLoadingDossier(true)
    setDossierError(null)
    setActiveDossierTab('documents')

    try {
      const res = await fetch(`/api/admin/agents/${agentId}`)
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load agent dossier.')
      }
      setSelectedAgentDossier(data.agent)
    } catch (err: any) {
      setDossierError(err.message || 'Error fetching agent dossier.')
    } finally {
      setLoadingDossier(false)
    }
  }

  const [impersonatingId, setImpersonatingId] = useState<string | null>(null)

  // Edit Agent Profile & Password Modal State
  const [editingAgent, setEditingAgent] = useState<AgentListItem | null>(null)
  const [editName, setEditName] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editAgency, setEditAgency] = useState('')
  const [editCity, setEditCity] = useState('')
  const [editCommission, setEditCommission] = useState('2')
  const [editNewPassword, setEditNewPassword] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  async function handleLoginAsAgent(agent: AgentListItem) {
    if (agent.verificationStatus === 'SUSPENDED') {
      alert('Cannot log in as a suspended agent.')
      return
    }
    setImpersonatingId(agent.id)
    const win = window.open('about:blank', '_blank')
    try {
      const res = await fetch(`/api/admin/agents/${agent.id}/impersonate`, {
        method: 'POST',
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to log in as agent.')
      }
      if (win) {
        win.location.href = data.redirectUrl || '/agent/dashboard'
      } else {
        window.open(data.redirectUrl || '/agent/dashboard', '_blank')
      }
    } catch (err: any) {
      if (win) win.close()
      alert(err?.message || 'Failed to log in as agent.')
    } finally {
      setImpersonatingId(null)
    }
  }

  function openEditModal(agent: AgentListItem) {
    setEditingAgent(agent)
    setEditName(agent.name || '')
    setEditEmail(agent.email || '')
    setEditPhone(agent.phone || '')
    setEditAgency(agent.agencyName || '')
    setEditCity(agent.locationCity || '')
    setEditCommission(String(agent.defaultCommissionPct ?? 2))
    setEditNewPassword('')
    setEditError(null)
  }

  async function handleSaveAgentEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingAgent) return
    setSavingEdit(true)
    setEditError(null)
    try {
      const payload: Record<string, any> = {
        name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim(),
        agencyName: editAgency.trim() || null,
        locationCity: editCity.trim() || null,
        defaultCommissionPct: Number(editCommission),
      }
      if (editNewPassword.trim()) {
        payload.newPassword = editNewPassword.trim()
      }

      const res = await fetch(`/api/admin/agents/${editingAgent.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update agent.')
      }

      setAgents((prev) =>
        prev.map((a) =>
          a.id === editingAgent.id
            ? {
                ...a,
                name: data.agent.name,
                email: data.agent.email,
                phone: data.agent.phone || '',
                agencyName: data.agent.agencyName,
                locationCity: data.agent.locationCity,
                defaultCommissionPct: data.agent.defaultCommissionPct,
              }
            : a
        )
      )
      setEditingAgent(null)
    } catch (err: any) {
      setEditError(err?.message || 'Failed to update agent.')
    } finally {
      setSavingEdit(false)
    }
  }

  async function handleUpdateAgentStatus(newStatus: 'VERIFIED' | 'SUSPENDED' | 'PENDING_REVIEW' | 'UNVERIFIED') {
    if (!selectedAgentDossier) return
    setUpdatingStatus(true)

    try {
      const res = await fetch(`/api/admin/agents/${selectedAgentDossier.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationStatus: newStatus }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update agent verification status.')
      }

      setSelectedAgentDossier((prev: any) => ({
        ...prev,
        verificationStatus: newStatus,
      }))

      setAgents((prev) =>
        prev.map((a) =>
          a.id === selectedAgentDossier.id
            ? { ...a, verificationStatus: newStatus }
            : a
        )
      )
    } catch (err: any) {
      alert(err.message || 'Failed to update verification status.')
    } finally {
      setUpdatingStatus(false)
    }
  }

  const filteredAgents = agents.filter((agent) => {
    const matchesStatus =
      statusFilter === 'ALL' || agent.verificationStatus === statusFilter

    const q = search.toLowerCase()
    const matchesSearch =
      !q ||
      agent.name.toLowerCase().includes(q) ||
      agent.email.toLowerCase().includes(q) ||
      agent.agentCode.toLowerCase().includes(q) ||
      (agent.agencyName && agent.agencyName.toLowerCase().includes(q)) ||
      (agent.locationCity && agent.locationCity.toLowerCase().includes(q))

    return matchesStatus && matchesSearch
  })

  async function handleCreateAgent(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErrorMessage(null)

    try {
      const res = await fetch('/api/admin/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          agencyName: agencyName.trim() || undefined,
          locationCity: locationCity.trim() || undefined,
          defaultCommissionPct: parseFloat(defaultCommissionPct) || 2.00,
        }),
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to create agent.')
      }

      // Add to local list
      const newAgentItem: AgentListItem = {
        ...data.agent,
        propertiesCount: 0,
        inquiryRef: null,
      }
      setAgents([newAgentItem, ...agents])

      // Open credentials summary
      setCreatedCredentials({
        agentCode: data.agent.agentCode,
        name: data.agent.name,
        email: data.agent.email,
        temporaryPassword: data.temporaryPassword,
      })

      // Reset form
      setName('')
      setEmail('')
      setPhone('')
      setAgencyName('')
      setLocationCity('')
      setDefaultCommissionPct('2.00')
      setIsCreateModalOpen(false)
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  async function copyCredentialsToClipboard() {
    if (!createdCredentials) return
    const text = `Apex Pacific Holdings - Agent Onboarding Credentials\n\nAgent Code: ${createdCredentials.agentCode}\nName: ${createdCredentials.name}\nEmail: ${createdCredentials.email}\nTemporary Password: ${createdCredentials.temporaryPassword}\nLogin URL: http://191.96.25.68:3005/agent/login`
    await copyTextToClipboard(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const [copiedDossierCreds, setCopiedDossierCreds] = useState(false)

  async function copyDossierCredentials() {
    if (!selectedAgentDossier) return
    const text = `Apex Pacific Holdings - Agent Portal Credentials\n\nAgent Code: ${selectedAgentDossier.agentCode}\nName: ${selectedAgentDossier.name}\nEmail: ${selectedAgentDossier.email}\nPassword: ${selectedAgentDossier.tempPassword || 'Managed by Agent'}\nPortal URL: ${typeof window !== 'undefined' ? window.location.origin : ''}/agent/login`
    await copyTextToClipboard(text)
    setCopiedDossierCreds(true)
    setTimeout(() => setCopiedDossierCreds(false), 2500)
  }

  function getStatusBadge(status: string) {
    switch (status) {
      case 'VERIFIED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Verified
          </span>
        )
      case 'PENDING_REVIEW':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Pending Review
          </span>
        )
      case 'SUSPENDED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-100 text-rose-800 border border-rose-300">
            <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
            Suspended
          </span>
        )
      case 'UNVERIFIED':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-300">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            Unverified
          </span>
        )
    }
  }

  return (
    <div className="p-4 sm:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#0B1320]/10 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-[#0B1320]/70" />
            <h1 className="text-2xl sm:text-3xl font-serif tracking-tight text-[#0B1320]">
              Agent Network Directory
            </h1>
          </div>
          <p className="text-sm text-[#0B1320]/60 mt-1">
            Manage authenticated real estate brokers, unique Agent IDs, and commission profiles.
          </p>
        </div>

        <button
          onClick={() => {
            setErrorMessage(null)
            setIsCreateModalOpen(true)
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1320] text-white text-sm font-medium hover:bg-[#0B1320]/90 transition shadow-sm"
        >
          <UserPlus className="w-4 h-4" />
          Create New Agent
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-[#0B1320]/40" />
          <input
            type="text"
            placeholder="Search by Agent ID, name, email, phone, or agency..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#0B1320]/15 bg-white text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0B1320]/20"
          />
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter agents by verification status"
            className="w-full px-3 py-2.5 rounded-lg border border-[#0B1320]/15 bg-white text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0B1320]/20"
          >
            <option value="ALL">All Verification Statuses</option>
            <option value="UNVERIFIED">Unverified (Action Needed)</option>
            <option value="PENDING_REVIEW">Pending Review</option>
            <option value="VERIFIED">Verified & Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>
      </div>

      {/* Agents Table / Mobile Cards */}
      <div className="bg-white rounded-xl border border-[#0B1320]/15 overflow-hidden shadow-sm">
        {/* Mobile Card List (No horizontal scroll) */}
        <div className="block md:hidden divide-y divide-[#0B1320]/10">
          {filteredAgents.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#0B1320]/50">
              No agents found matching your query.
            </div>
          ) : (
            filteredAgents.map((agent) => (
              <div
                key={agent.id}
                onClick={() => handleOpenDossier(agent.id)}
                className="p-4 space-y-3 hover:bg-[#0B1320]/[0.02] transition cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#0B1320] break-words">
                      {agent.name}
                    </div>
                    <div className="text-[11px] font-mono text-[#0B1320]/65 mt-0.5">
                      {agent.agentCode}
                      {agent.agencyName ? ` · ${agent.agencyName}` : ''}
                    </div>
                  </div>
                  <div className="shrink-0">{getStatusBadge(agent.verificationStatus)}</div>
                </div>

                <div className="rounded-lg bg-slate-50 border border-[#0B1320]/5 p-2.5 space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 text-[#0B1320] break-all">
                    <Mail className="w-3.5 h-3.5 text-[#0B1320]/40 shrink-0" />
                    <span>{agent.email}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[#0B1320]/75 font-mono text-[11px]">
                    <Phone className="w-3.5 h-3.5 text-[#0B1320]/40 shrink-0" />
                    <span>{agent.phone}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#0B1320]/65">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#0B1320]/40" />
                      {agent.locationCity || '—'}
                    </span>
                    <span className="font-mono">
                      {agent.propertiesCount} listings · {new Date(agent.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center gap-2 pt-0.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    disabled={impersonatingId === agent.id || agent.verificationStatus === 'SUSPENDED'}
                    onClick={() => handleLoginAsAgent(agent)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-950 text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>{impersonatingId === agent.id ? 'Opening...' : 'Login as Agent'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(agent)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-300 bg-sky-50 text-[#0B1320] text-[11px] font-semibold cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDossier(agent.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#0B1320]/15 bg-white text-[#0B1320] text-[11px] font-medium cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Dossier</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm text-[#0B1320]">
            <thead className="bg-[#0B1320]/[0.03] border-b border-[#0B1320]/10 text-xs uppercase tracking-wider text-[#0B1320]/70 font-semibold">
              <tr>
                <th className="py-3.5 px-4">Agent ID</th>
                <th className="py-3.5 px-4">Agent Name & Agency</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Commission</th>
                <th className="py-3.5 px-4">Listings</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Joined</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0B1320]/10">
              {filteredAgents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#0B1320]/50">
                    No agents found matching your query.
                  </td>
                </tr>
              ) : (
                filteredAgents.map((agent) => (
                  <tr
                    key={agent.id}
                    className="hover:bg-[#0B1320]/[0.02] transition cursor-pointer"
                    onClick={() => handleOpenDossier(agent.id)}
                  >
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#0B1320]">
                      {agent.agentCode}
                      {agent.inquiryRef && (
                        <div className="text-[10px] font-sans text-[#0B1320]/40">
                          Ref: {agent.inquiryRef}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#0B1320]">{agent.name}</div>
                      {agent.agencyName && (
                        <div className="text-xs text-[#0B1320]/60 flex items-center gap-1 mt-0.5">
                          <Building className="w-3 h-3 text-[#0B1320]/40" />
                          {agent.agencyName}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-xs flex items-center gap-1.5 text-[#0B1320]">
                        <Mail className="w-3.5 h-3.5 text-[#0B1320]/40" />
                        {agent.email}
                      </div>
                      <div className="text-xs flex items-center gap-1.5 text-[#0B1320]/70 mt-1">
                        <Phone className="w-3.5 h-3.5 text-[#0B1320]/40" />
                        {agent.phone}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#0B1320]/80">
                      {agent.locationCity ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#0B1320]/40" />
                          {agent.locationCity}
                        </span>
                      ) : (
                        <span className="text-[#0B1320]/40">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-[#0B1320]/70">
                      Per-Sqft (Admin-Set)
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium">
                      <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-800 border border-slate-200">
                        {agent.propertiesCount}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">{getStatusBadge(agent.verificationStatus)}</td>
                    <td className="py-3.5 px-4 text-xs text-[#0B1320]/60">
                      {new Date(agent.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={impersonatingId === agent.id || agent.verificationStatus === 'SUSPENDED'}
                          onClick={() => handleLoginAsAgent(agent)}
                          title="Open Agent Portal as this agent in a new tab"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 transition text-xs font-semibold shadow-xs disabled:opacity-40 cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>{impersonatingId === agent.id ? 'Opening...' : 'Login as Agent'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(agent)}
                          title="Edit agent profile & password"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-[#0B1320] transition text-xs font-semibold shadow-xs cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDossier(agent.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#0B1320]/15 bg-white hover:bg-slate-100 transition text-xs font-medium text-[#0B1320] shadow-xs cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect Dossier</span>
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

      {/* AGENT DOSSIER & PORTFOLIO DRAWER / MODAL */}
      {isDossierOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-[#0B1320]/15 overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 border-b border-[#0B1320]/10 flex items-start justify-between bg-slate-50/50">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#0B1320] text-white flex items-center justify-center font-serif text-lg font-bold shrink-0">
                  {selectedAgentDossier?.name ? selectedAgentDossier.name.charAt(0).toUpperCase() : 'A'}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-serif text-[#0B1320]">
                      {selectedAgentDossier?.name || 'Agent Dossier'}
                    </h2>
                    {selectedAgentDossier?.agentCode && (
                      <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-800 font-semibold">
                        {selectedAgentDossier.agentCode}
                      </span>
                    )}
                    {selectedAgentDossier && getStatusBadge(selectedAgentDossier.verificationStatus)}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#0B1320]/60 mt-1">
                    {selectedAgentDossier?.agencyName && (
                      <span className="flex items-center gap-1">
                        <Building className="w-3.5 h-3.5" />
                        {selectedAgentDossier.agencyName}
                      </span>
                    )}
                    {selectedAgentDossier?.locationCity && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {selectedAgentDossier.locationCity}
                      </span>
                    )}
                    {selectedAgentDossier?.email && (
                      <span className="flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5" />
                        {selectedAgentDossier.email}
                      </span>
                    )}
                    {selectedAgentDossier?.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5" />
                        {selectedAgentDossier.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  setIsDossierOpen(false)
                  setSelectedAgentDossier(null)
                }}
                className="text-[#0B1320]/40 hover:text-[#0B1320] transition p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Status Action Bar */}
            {selectedAgentDossier && (
              <div className="px-6 py-3 bg-amber-50/60 border-b border-amber-200/50 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-[#0B1320]/80">
                  <Shield className="w-4 h-4 text-[#0B1320]/60" />
                  <span className="font-semibold">Compliance Review & Verification Gate:</span>
                  <span>Currently {selectedAgentDossier.verificationStatus}</span>
                </div>
                <div className="flex items-center gap-2">
                  {selectedAgentDossier.verificationStatus !== 'VERIFIED' && (
                    <button
                      onClick={() => handleUpdateAgentStatus('VERIFIED')}
                      disabled={updatingStatus}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium transition flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve & Verify
                    </button>
                  )}
                  {selectedAgentDossier.verificationStatus !== 'SUSPENDED' && (
                    <button
                      onClick={() => handleUpdateAgentStatus('SUSPENDED')}
                      disabled={updatingStatus}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-medium transition flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      Suspend Agent
                    </button>
                  )}
                  {selectedAgentDossier.verificationStatus !== 'PENDING_REVIEW' && (
                    <button
                      onClick={() => handleUpdateAgentStatus('PENDING_REVIEW')}
                      disabled={updatingStatus}
                      className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-medium transition flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Mark Pending Review
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Navigation Tabs */}
            <div className="px-6 pt-4 border-b border-[#0B1320]/10 flex items-center gap-6">
              <button
                onClick={() => setActiveDossierTab('documents')}
                className={`pb-3 text-xs font-semibold uppercase tracking-wider transition border-b-2 ${
                  activeDossierTab === 'documents'
                    ? 'border-[#0B1320] text-[#0B1320]'
                    : 'border-transparent text-[#0B1320]/40 hover:text-[#0B1320]'
                }`}
              >
                Verification Credentials & KYC Documents
              </button>
              <button
                onClick={() => setActiveDossierTab('properties')}
                className={`pb-3 text-xs font-semibold uppercase tracking-wider transition border-b-2 flex items-center gap-1.5 ${
                  activeDossierTab === 'properties'
                    ? 'border-[#0B1320] text-[#0B1320]'
                    : 'border-transparent text-[#0B1320]/40 hover:text-[#0B1320]'
                }`}
              >
                <span>Listed Properties Portfolio</span>
                <span className="px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 text-[10px]">
                  {selectedAgentDossier?.propertiesCount || 0}
                </span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1">
              {loadingDossier ? (
                <div className="py-20 text-center space-y-3">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#0B1320]/40 mx-auto" />
                  <p className="text-xs text-[#0B1320]/60">Loading agent dossier and portfolio records...</p>
                </div>
              ) : dossierError ? (
                <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {dossierError}
                </div>
              ) : !selectedAgentDossier ? null : activeDossierTab === 'documents' ? (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Document 1: Government ID */}
                    <div className="border border-[#0B1320]/15 rounded-xl p-4 bg-white space-y-3 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-semibold text-[#0B1320]/70 uppercase">
                          1. Government ID / Passport
                        </span>
                        {selectedAgentDossier.govtIdUrl ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Uploaded
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Not Uploaded</span>
                        )}
                      </div>

                      {selectedAgentDossier.govtIdUrl ? (
                        <div className="space-y-3">
                          <div className="relative aspect-[4/3] rounded-lg overflow-hidden border border-[#0B1320]/10 bg-slate-50 flex items-center justify-center">
                            {selectedAgentDossier.govtIdUrl.match(/\.(jpeg|jpg|gif|png|webp)($|\?)/i) ? (
                              <Image
                                src={selectedAgentDossier.govtIdUrl}
                                alt="Government ID"
                                fill
                                className="object-cover"
                              />
                            ) : (
                              <div className="text-center p-4">
                                <FileText className="w-8 h-8 text-[#0B1320]/40 mx-auto mb-2" />
                                <span className="text-xs font-mono text-[#0B1320]/70 block truncate max-w-[200px]">
                                  Document Attached
                                </span>
                              </div>
                            )}
                          </div>
                          <a
                            href={selectedAgentDossier.govtIdUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-slate-100 hover:bg-[#0B1320] hover:text-white transition text-xs font-medium text-[#0B1320]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Inspect Full Document
                          </a>
                        </div>
                      ) : (
                        <div className="py-12 text-center text-xs text-[#0B1320]/40 border-2 border-dashed border-[#0B1320]/10 rounded-lg">
                          No ID uploaded yet
                        </div>
                      )}
                    </div>

                    {/* Document 2: Broker License */}
                    <div className="border border-[#0B1320]/15 rounded-xl p-4 bg-white space-y-3 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-semibold text-[#0B1320]/70 uppercase">
                          2. Regulatory License / RERA
                        </span>
                        {selectedAgentDossier.licenseUrl ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Uploaded
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Not Uploaded</span>
                        )}
                      </div>

                      {selectedAgentDossier.licenseUrl ? (
                        <div className="space-y-3">
                          <div className="relative aspect-[4/3] rounded-lg overflow-hidden border border-[#0B1320]/10 bg-slate-50 flex items-center justify-center">
                            {selectedAgentDossier.licenseUrl.match(/\.(jpeg|jpg|gif|png|webp)($|\?)/i) ? (
                              <Image
                                src={selectedAgentDossier.licenseUrl}
                                alt="Broker License"
                                fill
                                className="object-cover"
                              />
                            ) : (
                              <div className="text-center p-4">
                                <FileCheck className="w-8 h-8 text-[#0B1320]/40 mx-auto mb-2" />
                                <span className="text-xs font-mono text-[#0B1320]/70 block truncate max-w-[200px]">
                                  License Attached
                                </span>
                              </div>
                            )}
                          </div>
                          <a
                            href={selectedAgentDossier.licenseUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-slate-100 hover:bg-[#0B1320] hover:text-white transition text-xs font-medium text-[#0B1320]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Inspect Full Document
                          </a>
                        </div>
                      ) : (
                        <div className="py-12 text-center text-xs text-[#0B1320]/40 border-2 border-dashed border-[#0B1320]/10 rounded-lg">
                          No license uploaded yet
                        </div>
                      )}
                    </div>

                    {/* Document 3: Professional Headshot */}
                    <div className="border border-[#0B1320]/15 rounded-xl p-4 bg-white space-y-3 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-semibold text-[#0B1320]/70 uppercase">
                          3. Official Headshot
                        </span>
                        {selectedAgentDossier.photoUrl ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Uploaded
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Optional</span>
                        )}
                      </div>

                      {selectedAgentDossier.photoUrl ? (
                        <div className="space-y-3">
                          <div className="relative aspect-[4/3] rounded-lg overflow-hidden border border-[#0B1320]/10 bg-slate-50 flex items-center justify-center">
                            <Image
                              src={selectedAgentDossier.photoUrl}
                              alt="Agent Headshot"
                              fill
                              className="object-cover"
                            />
                          </div>
                          <a
                            href={selectedAgentDossier.photoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-slate-100 hover:bg-[#0B1320] hover:text-white transition text-xs font-medium text-[#0B1320]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Inspect Full Photo
                          </a>
                        </div>
                      ) : (
                        <div className="py-12 text-center text-xs text-[#0B1320]/40 border-2 border-dashed border-[#0B1320]/10 rounded-lg">
                          No photo uploaded
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Inquiry Reference Block */}
                  {selectedAgentDossier.inquiry && (
                    <div className="border border-[#0B1320]/15 rounded-xl p-4 bg-slate-50/50 space-y-2">
                      <span className="text-xs font-mono font-semibold text-[#0B1320]/70 uppercase block">
                        Linked Client / Broker Inquiry
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div>
                          <span className="text-[#0B1320]/50 block">Enquiry Reference:</span>
                          <span className="font-mono font-semibold text-[#0B1320]">
                            {selectedAgentDossier.inquiry.enquiryRef}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#0B1320]/50 block">Lead Source:</span>
                          <span className="text-[#0B1320]">{selectedAgentDossier.inquiry.source || 'Website'}</span>
                        </div>
                        <div>
                          <span className="text-[#0B1320]/50 block">Inquiry Date:</span>
                          <span className="text-[#0B1320]">
                            {new Date(selectedAgentDossier.inquiry.submittedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Portal Authentication & Security Credentials */}
                  <div className="border border-[#0B1320]/15 rounded-xl p-5 bg-white space-y-4 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Key className="w-4 h-4 text-sky-700" />
                        <span className="text-xs font-mono font-semibold text-[#0B1320] uppercase">
                          Portal Access & Authentication Credentials
                        </span>
                      </div>
                      <button
                        onClick={copyDossierCredentials}
                        className="px-3 py-1.5 rounded-lg border border-[#0B1320]/15 text-[#0B1320] text-xs font-medium hover:bg-[#0B1320]/5 transition flex items-center gap-1.5 shadow-sm"
                      >
                        {copiedDossierCreds ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700">Credentials Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Credentials</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                      <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                        <span className="text-[#0B1320]/50 block">Portal Login Email:</span>
                        <span className="font-semibold text-[#0B1320] block truncate">
                          {selectedAgentDossier.email}
                        </span>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                        <span className="text-[#0B1320]/50 block">Active Password / Hash:</span>
                        <span className="font-mono font-bold text-[#0B1320] block truncate">
                          {selectedAgentDossier.tempPassword || 'Custom Broker Password'}
                        </span>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                        <span className="text-[#0B1320]/50 block">Password Status:</span>
                        <span className="text-[#0B1320] block truncate">
                          {selectedAgentDossier.passwordUpdatedAt
                            ? `Updated: ${new Date(selectedAgentDossier.passwordUpdatedAt).toLocaleDateString()}`
                            : 'Initial system credentials'}
                        </span>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                        <span className="text-[#0B1320]/50 block">Registration Date:</span>
                        <span className="text-[#0B1320] block truncate">
                          {new Date(selectedAgentDossier.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Supplementary Uploaded Compliance Documents */}
                  {selectedAgentDossier.additionalDocs && selectedAgentDossier.additionalDocs.length > 0 && (
                    <div className="border border-[#0B1320]/15 rounded-xl p-5 bg-white space-y-3 shadow-sm">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#0B1320]/70" />
                        <span className="text-xs font-mono font-semibold text-[#0B1320] uppercase">
                          Supplementary Legal & Compliance Papers ({selectedAgentDossier.additionalDocs.length})
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selectedAgentDossier.additionalDocs.map((doc: any) => (
                          <div
                            key={doc.id || doc.title}
                            className="p-3.5 bg-slate-50 rounded-lg border border-[#0B1320]/10 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-0.5">
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                                {doc.category || 'General'}
                              </span>
                              <h5 className="font-semibold text-[#0B1320] truncate max-w-[220px]">
                                {doc.title}
                              </h5>
                              {doc.uploadedAt && (
                                <span className="text-[10px] text-[#0B1320]/40 font-mono block">
                                  {new Date(doc.uploadedAt).toLocaleDateString()}
                                </span>
                              )}
                            </div>

                            <a
                              href={doc.documentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-[#0B1320]/15 text-[#0B1320] text-xs font-medium hover:bg-[#0B1320] hover:text-white transition flex items-center gap-1 shrink-0"
                            >
                              <span>View</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Tab 2: Properties Portfolio */
                <div className="space-y-4">
                  {selectedAgentDossier.properties.length === 0 ? (
                    <div className="py-16 text-center border-2 border-dashed border-[#0B1320]/10 rounded-xl space-y-2">
                      <Building className="w-8 h-8 text-[#0B1320]/30 mx-auto" />
                      <p className="text-sm font-medium text-[#0B1320]/70">No property submissions recorded yet.</p>
                      <p className="text-xs text-[#0B1320]/40">
                        Once this agent submits properties through their portal, they will appear here with full commission breakdowns.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#0B1320]/10 border border-[#0B1320]/15 rounded-xl overflow-hidden bg-white">
                      {selectedAgentDossier.properties.map((prop: any) => (
                        <div key={prop.id} className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-50/80 transition">
                          <div className="flex items-center gap-3">
                            <div className="w-14 h-14 rounded-lg bg-slate-100 border border-[#0B1320]/10 overflow-hidden relative shrink-0">
                              {prop.coverImageUrl ? (
                                <Image
                                  src={prop.coverImageUrl}
                                  alt={prop.title}
                                  fill
                                  className="object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[#0B1320]/30">
                                  <ImageIcon className="w-5 h-5" />
                                </div>
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="font-serif font-medium text-sm text-[#0B1320]">{prop.title}</h4>
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                  {prop.mandateType}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-xs text-[#0B1320]/60 mt-1">
                                <span>{prop.cityName || 'Prime Location'}</span>
                                {prop.bedroomsCount && <span>{prop.bedroomsCount} Beds</span>}
                                {prop.askingPriceNumeric && (
                                  <span className="font-mono font-medium text-[#0B1320]">
                                    Asking: {prop.askingCurrency} {Number(prop.askingPriceNumeric).toLocaleString()}
                                  </span>
                                )}
                                {prop.agentCommissionPct && (
                                  <span className="text-emerald-700 font-medium">
                                    Agent Cut: {prop.agentCommissionPct}%
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 self-end sm:self-center">
                            <span className="text-xs px-2.5 py-1 rounded-full font-medium border bg-slate-50 text-slate-700">
                              {prop.submissionStatus}
                            </span>
                            <Link
                              href="/admin/submissions"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#0B1320]/15 text-xs text-[#0B1320] hover:bg-[#0B1320] hover:text-white transition font-medium"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Audit in Due Diligence
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CREATE AGENT MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-[#0B1320]/15 space-y-6">
            <div className="flex items-center justify-between border-b border-[#0B1320]/10 pb-4">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#0B1320]" />
                <h3 className="text-lg font-serif font-medium text-[#0B1320]">
                  Create New Agent
                </h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-[#0B1320]/40 hover:text-[#0B1320] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleCreateAgent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                  Full Legal Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. David Vance"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="agent@brokerage.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                    Phone / WhatsApp *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="+971 50 123 4567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                    Agency / Firm Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Knight Luxury Real Estate"
                    value={agencyName}
                    onChange={(e) => setAgencyName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                    Operating City / Country
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Dubai, London, Tbilisi"
                    value={locationCity}
                    onChange={(e) => setLocationCity(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1">
                  Agreed Commission Percentage (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={defaultCommissionPct}
                    onChange={(e) => setDefaultCommissionPct(e.target.value)}
                    className="w-full pl-3.5 pr-8 py-2 rounded-lg border border-[#0B1320]/20 text-sm focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                  />
                  <Percent className="w-4 h-4 absolute right-3 top-2.5 text-[#0B1320]/40" />
                </div>
                <p className="text-[11px] text-[#0B1320]/50 mt-1">
                  Default broker commission rate. Can be customized per individual property submission.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#0B1320]/10">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-sm text-[#0B1320]/70 hover:text-[#0B1320] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-lg bg-[#0B1320] text-white text-sm font-medium hover:bg-[#0B1320]/90 transition disabled:opacity-50"
                >
                  {loading ? 'Creating...' : 'Create Agent & Generate ID'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREDENTIALS SUCCESS POPUP */}
      {createdCredentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#0B1320]/15 space-y-6">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <Check className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-serif text-[#0B1320]">
                Agent Account Successfully Created
              </h3>
              <p className="text-xs text-[#0B1320]/60">
                Please copy and share these credentials securely with the agent.
              </p>
            </div>

            <div className="bg-[#0B1320]/[0.03] border border-[#0B1320]/10 rounded-xl p-4 space-y-2.5 font-mono text-xs text-[#0B1320]">
              <div className="flex justify-between py-1 border-b border-[#0B1320]/10">
                <span className="text-[#0B1320]/60 font-sans">Unique Agent ID:</span>
                <span className="font-bold text-[#0B1320]">{createdCredentials.agentCode}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#0B1320]/10">
                <span className="text-[#0B1320]/60 font-sans">Agent Name:</span>
                <span className="font-sans font-medium">{createdCredentials.name}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#0B1320]/10">
                <span className="text-[#0B1320]/60 font-sans">Login Email:</span>
                <span>{createdCredentials.email}</span>
              </div>
              <div className="flex justify-between py-1 bg-amber-50 px-2 rounded border border-amber-200">
                <span className="text-amber-900 font-sans font-medium">Temporary Password:</span>
                <span className="font-bold text-amber-950">{createdCredentials.temporaryPassword}</span>
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={copyCredentialsToClipboard}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0B1320] text-white text-sm font-medium hover:bg-[#0B1320]/90 transition"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Credentials Copied to Clipboard!' : 'Copy Credentials & Login URL'}
              </button>

              <button
                onClick={() => setCreatedCredentials(null)}
                className="w-full py-2 text-xs text-[#0B1320]/60 hover:text-[#0B1320] transition text-center"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT AGENT PROFILE & PASSWORD MODAL */}
      {editingAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-[#0B1320]/15 space-y-4">
            <div className="flex items-start justify-between border-b border-black/10 pb-3">
              <div>
                <span className="text-[11px] font-mono text-[#0E2A47] font-semibold">
                  {editingAgent.agentCode}
                </span>
                <h2 className="text-lg font-serif font-bold text-[#0B1320]">
                  Edit Agent Profile &amp; Credentials
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update agent details or assign this Agent ID to a new representative with a fresh password.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAgent(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4 text-[#0B1320]" />
              </button>
            </div>

            {editError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveAgentEdit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-600 font-medium block mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-black/15 text-[#0B1320]"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-black/15 text-[#0B1320]"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-black/15 text-[#0B1320]"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">Commission (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={editCommission}
                    onChange={(e) => setEditCommission(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-black/15 text-[#0B1320]"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">Agency Name</label>
                  <input
                    type="text"
                    value={editAgency}
                    onChange={(e) => setEditAgency(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-black/15 text-[#0B1320]"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">City / Location</label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-black/15 text-[#0B1320]"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-black/10">
                <label className="text-slate-700 font-semibold block mb-1">
                  Set New Password (Optional — leave blank to keep current password)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={editNewPassword}
                  onChange={(e) => setEditNewPassword(e.target.value)}
                  placeholder="Enter new password (min 6 characters)..."
                  className="w-full px-3 py-2 rounded-lg border border-black/15 text-[#0B1320]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-black/10">
                <button
                  type="button"
                  onClick={() => setEditingAgent(null)}
                  className="px-4 py-2 rounded-lg border border-black/15 text-[#0B1320] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-500 text-[#0B1320] font-semibold cursor-pointer"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
