'use client'

import React, { useState, useMemo } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  Target,
  Search,
  Mail,
  Phone,
  MapPin,
  Building2,
  Clock,
  MessageSquare,
  ArrowRight,
} from 'lucide-react'
import { LEAD_STATUS_META, LEAD_IN_PROGRESS_STATUSES } from '@/lib/leads'
import { LeadStatus } from '@prisma/client'

interface AssignedLeadItem {
  id: string
  leadRef: string
  name: string
  email: string | null
  phone: string | null
  country: string | null
  preferredCountry: string | null
  preferredCategory: string | null
  budgetMin: number | null
  budgetMax: number | null
  budgetCurrency: string | null
  status: string
  source: string
  assignedAgentAt: string | null
  createdAt: string
  isDeleted?: boolean
  deletedReason?: string | null
  propertyInterests: Array<{
    id: string
    property: {
      id: string
      name: string
      slug: string
      cityName: string | null
      price: string | null
      askingCurrency: string | null
      country: { name: string } | null
    }
  }>
  lastCommunication: {
    id: string
    channel: string
    summary: string
    createdAt: string
  } | null
  nextFollowUp: {
    id: string
    title: string
    channel: string
    dueAt: string
  } | null
  enquiries: Array<{
    id: string
    enquiryRef: string
    subject: string | null
    message: string | null
    submittedAt: string
  }>
}

export default function AgentAssignedLeadsClient({
  initialLeads,
}: {
  initialLeads: AssignedLeadItem[]
}) {
  const searchParams = useSearchParams()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>(
    searchParams.get('status') || 'ALL'
  )
  const [countryFilter, setCountryFilter] = useState<string>('ALL')
  const [onlyPendingFollowUps, setOnlyPendingFollowUps] = useState<boolean>(
    searchParams.get('followUps') === 'pending'
  )

  const countries = useMemo(() => {
    const set = new Set<string>()
    for (const l of initialLeads) {
      if (l.preferredCountry) set.add(l.preferredCountry)
      if (l.country) set.add(l.country)
    }
    return Array.from(set).sort()
  }, [initialLeads])

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase()
    const inProgressSet = new Set<string>(LEAD_IN_PROGRESS_STATUSES)

    return initialLeads.filter((lead) => {
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'IN_PROGRESS_BUCKET') {
          if (!inProgressSet.has(lead.status)) return false
        } else if (lead.status !== statusFilter) {
          return false
        }
      }

      if (onlyPendingFollowUps && !lead.nextFollowUp) return false

      if (countryFilter !== 'ALL') {
        const cMatch =
          lead.preferredCountry?.toLowerCase() === countryFilter.toLowerCase() ||
          lead.country?.toLowerCase() === countryFilter.toLowerCase()
        if (!cMatch) return false
      }

      if (!q) return true
      const propMatch = lead.propertyInterests.some((pi) =>
        pi.property.name.toLowerCase().includes(q)
      )
      return (
        lead.name.toLowerCase().includes(q) ||
        (lead.email || '').toLowerCase().includes(q) ||
        (lead.phone || '').toLowerCase().includes(q) ||
        lead.leadRef.toLowerCase().includes(q) ||
        (lead.country || '').toLowerCase().includes(q) ||
        (lead.preferredCountry || '').toLowerCase().includes(q) ||
        propMatch
      )
    })
  }, [initialLeads, search, statusFilter, countryFilter, onlyPendingFollowUps])

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320] flex items-center gap-2.5">
            <Target className="w-6 h-6 text-[#0E2A47]" />
            <span>Assigned Leads</span>
          </h1>
          <p className="text-xs text-[#0B1320]/65 mt-1">
            Buyer & investor leads assigned to you ({filteredLeads.length} of {initialLeads.length}).
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl bg-white border border-[#0B1320]/10 p-4 flex flex-col lg:flex-row gap-3 shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by buyer name, email, phone, Lead ID, country, or property..."
            className="w-full bg-slate-50 border border-[#0B1320]/10 rounded-lg pl-9 pr-3 py-2 text-xs text-[#0B1320] focus:outline-none focus:border-[#0E2A47]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-50 border border-[#0B1320]/10 rounded-lg px-3 py-2 text-xs text-[#0B1320]"
        >
          <option value="ALL">All Statuses</option>
          <option value="IN_PROGRESS_BUCKET">All In-Progress Stages</option>
          {Object.entries(LEAD_STATUS_META).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>

        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="bg-slate-50 border border-[#0B1320]/10 rounded-lg px-3 py-2 text-xs text-[#0B1320]"
        >
          <option value="ALL">All Countries</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-[#0B1320]/10 text-xs text-[#0B1320] cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={onlyPendingFollowUps}
            onChange={(e) => setOnlyPendingFollowUps(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Pending Follow-ups</span>
        </label>
      </div>

      {/* Table / Mobile Cards */}
      <div className="rounded-2xl bg-white border border-[#0B1320]/10 overflow-hidden shadow-xs">
        {/* Mobile Card List (No horizontal scroll) */}
        <div className="block md:hidden divide-y divide-[#0B1320]/10">
          {filteredLeads.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No assigned leads match your filters.
            </div>
          ) : (
            filteredLeads.map((lead) => {
              const meta = LEAD_STATUS_META[lead.status as LeadStatus] || {
                label: lead.status,
                badgeClass: 'bg-slate-100 border-slate-200 text-slate-700',
              }
              const isOverdue =
                lead.nextFollowUp && new Date(lead.nextFollowUp.dueAt) < new Date()

              return (
                <div key={lead.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/agent/leads/${lead.id}`}
                        className="font-semibold text-sm text-[#0B1320] hover:underline break-words"
                      >
                        {lead.name}
                      </Link>
                      <div className="text-[11px] font-mono text-[#0E2A47] mt-0.5">
                        {lead.leadRef} · Assigned{' '}
                        {lead.assignedAgentAt
                          ? new Date(lead.assignedAgentAt).toLocaleDateString()
                          : new Date(lead.createdAt).toLocaleDateString()}
                      </div>
                      {lead.isDeleted && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-semibold">
                          Removed by Apex Administrator
                        </span>
                      )}
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-[10px] font-mono font-semibold whitespace-nowrap shrink-0 ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  {/* Contact & Requirements */}
                  <div className="rounded-xl bg-slate-50 border border-[#0B1320]/5 p-2.5 space-y-1.5 text-xs">
                    {lead.email && (
                      <div className="text-slate-700 flex items-center gap-1.5 break-all">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{lead.email}</span>
                      </div>
                    )}
                    {lead.phone && (
                      <div className="text-slate-600 flex items-center gap-1.5 font-mono text-[11px]">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{lead.phone}</span>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/5 text-[11px]">
                      <span className="text-slate-700 font-medium">
                        {lead.preferredCountry || lead.country || 'Any Country'}
                        {lead.preferredCategory ? ` · ${lead.preferredCategory}` : ''}
                      </span>
                      {(lead.budgetMin !== null || lead.budgetMax !== null) && (
                        <span className="font-mono text-emerald-700 font-semibold">
                          {lead.budgetCurrency || 'USD'}{' '}
                          {lead.budgetMin !== null ? lead.budgetMin.toLocaleString() : '0'}
                          {lead.budgetMax !== null ? ` – ${lead.budgetMax.toLocaleString()}` : '+'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Interested Properties */}
                  {lead.propertyInterests.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {lead.propertyInterests.slice(0, 3).map((pi) => (
                        <span
                          key={pi.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-black/10 text-[10px]"
                        >
                          <Building2 className="w-3 h-3 text-[#0E2A47] shrink-0" />
                          <span>{pi.property.name}</span>
                        </span>
                      ))}
                      {lead.propertyInterests.length > 3 && (
                        <span className="text-[10px] text-slate-500 self-center">
                          +{lead.propertyInterests.length - 3} more
                        </span>
                      )}
                    </div>
                  )}

                  {/* Footer: Last Comm / Follow-up + Open Lead */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="text-[11px] text-slate-500 min-w-0 truncate">
                      {lead.nextFollowUp ? (
                        <span className={isOverdue ? 'text-rose-600 font-semibold' : ''}>
                          Next: {new Date(lead.nextFollowUp.dueAt).toLocaleDateString()}
                        </span>
                      ) : lead.lastCommunication ? (
                        <span>Last: {lead.lastCommunication.summary}</span>
                      ) : (
                        <span>No recent activity</span>
                      )}
                    </div>
                    <Link
                      href={`/agent/leads/${lead.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1320] text-white text-[11px] font-semibold shrink-0"
                    >
                      <span>Open Lead →</span>
                    </Link>
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#0B1320]/10 text-[11px] uppercase font-mono text-slate-500 bg-slate-50">
                <th className="py-3 px-4">Lead & Assigned</th>
                <th className="py-3 px-4">Buyer Contact</th>
                <th className="py-3 px-4">Requirements & Budget</th>
                <th className="py-3 px-4">Interested Properties</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Last Comm / Next Follow-up</th>
                <th className="py-3 px-4 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0B1320]/5">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No assigned leads match your filters.
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
                  const meta = LEAD_STATUS_META[lead.status as LeadStatus] || {
                    label: lead.status,
                    badgeClass: 'bg-slate-100 border-slate-200 text-slate-700',
                  }
                  const isOverdue =
                    lead.nextFollowUp && new Date(lead.nextFollowUp.dueAt) < new Date()

                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/agent/leads/${lead.id}`}
                          className="font-semibold text-[#0B1320] hover:text-[#0E2A47] hover:underline"
                        >
                          {lead.name}
                        </Link>
                        <div className="text-[11px] font-mono text-[#0E2A47]">{lead.leadRef}</div>
                        {lead.isDeleted && (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-semibold">
                            Removed by Apex Administrator
                          </span>
                        )}
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          Assigned{' '}
                          {lead.assignedAgentAt
                            ? new Date(lead.assignedAgentAt).toLocaleDateString()
                            : new Date(lead.createdAt).toLocaleDateString()}
                        </div>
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

                      <td className="py-3.5 px-4 space-y-0.5">
                        <div className="text-slate-700 font-medium">
                          {lead.preferredCountry || 'Any Country'}
                          {lead.preferredCategory ? ` · ${lead.preferredCategory}` : ''}
                        </div>
                        {(lead.budgetMin !== null || lead.budgetMax !== null) && (
                          <div className="text-[11px] font-mono text-emerald-700 font-semibold">
                            {lead.budgetCurrency || 'USD'}{' '}
                            {lead.budgetMin !== null ? lead.budgetMin.toLocaleString() : '0'}
                            {lead.budgetMax !== null
                              ? ` – ${lead.budgetMax.toLocaleString()}`
                              : '+'}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {lead.propertyInterests.length === 0 ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-[200px]">
                            {lead.propertyInterests.slice(0, 2).map((pi) => (
                              <span
                                key={pi.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-black/10 text-[11px]"
                              >
                                <Building2 className="w-3 h-3 text-[#0E2A47]" />
                                <span className="truncate max-w-[140px]">{pi.property.name}</span>
                              </span>
                            ))}
                            {lead.propertyInterests.length > 2 && (
                              <span className="text-[10px] text-slate-500">
                                +{lead.propertyInterests.length - 2} more
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold whitespace-nowrap ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 space-y-1 max-w-[220px]">
                        {lead.lastCommunication ? (
                          <div className="text-[11px] text-slate-600 flex items-start gap-1">
                            <MessageSquare className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                            <span className="truncate">{lead.lastCommunication.summary}</span>
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400">No interactions logged</div>
                        )}
                        {lead.nextFollowUp && (
                          <div
                            className={`text-[10px] font-mono flex items-center gap-1 ${
                              isOverdue ? 'text-rose-700 font-semibold' : 'text-amber-700'
                            }`}
                          >
                            <Clock className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              {new Date(lead.nextFollowUp.dueAt).toLocaleDateString()} ·{' '}
                              {lead.nextFollowUp.title}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <Link
                          href={`/agent/leads/${lead.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0E2A47] font-semibold transition"
                        >
                          <span>Open Lead</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
