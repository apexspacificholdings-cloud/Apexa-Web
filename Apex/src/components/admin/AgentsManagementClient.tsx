'use client'

import React, { useState } from 'react'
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

  function copyCredentialsToClipboard() {
    if (!createdCredentials) return
    const text = `Apex Pacific Holdings - Agent Onboarding Credentials\n\nAgent Code: ${createdCredentials.agentCode}\nName: ${createdCredentials.name}\nEmail: ${createdCredentials.email}\nTemporary Password: ${createdCredentials.temporaryPassword}\nLogin URL: http://191.96.25.68:3005/agent/login`
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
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

      {/* Agents Table */}
      <div className="bg-white rounded-xl border border-[#0B1320]/15 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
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
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0B1320]/10">
              {filteredAgents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#0B1320]/50">
                    No agents found matching your query.
                  </td>
                </tr>
              ) : (
                filteredAgents.map((agent) => (
                  <tr key={agent.id} className="hover:bg-[#0B1320]/[0.02] transition">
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
                    <td className="py-3.5 px-4 text-xs font-semibold text-[#0B1320]">
                      {agent.defaultCommissionPct.toFixed(2)}%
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
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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
    </div>
  )
}
