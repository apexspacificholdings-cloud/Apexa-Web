'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Building,
  PlusCircle,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  MessageSquare,
  FileText,
  X,
} from 'lucide-react'
import AgentNavbar from './AgentNavbar'

export interface AgentPropertyRow {
  id: string
  name: string
  slug: string
  cardLabel: string | null
  tagline: string | null
  cityName: string | null
  locationLine: string | null
  bedroomsCount: number | null
  bathroomsCount: number | null
  areaNumeric: number | null
  areaUnit: string
  askingCurrency: string
  askingPriceNumeric: number | null
  ownerExpectedPrice: number | null
  agentCommissionPct: number | null
  apexCommissionPct: number | null
  submissionStatus: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED'
  mandateType: string | null
  adminFeedbackNotes: string | null
  isPublished: boolean
  coverImageUrl: string | null
  imagesCount: number
  enquiriesCount: number
  updatedAt: string
  createdAt: string
}

interface AgentPropertiesClientProps {
  agent: {
    id: string
    agentCode: string
    name: string
    verificationStatus: string
  }
  initialProperties: AgentPropertyRow[]
}

export default function AgentPropertiesClient({
  agent,
  initialProperties,
}: AgentPropertiesClientProps) {
  const [properties] = useState<AgentPropertyRow[]>(initialProperties)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [activeFeedbackModal, setActiveFeedbackModal] = useState<AgentPropertyRow | null>(null)

  const isVerified = agent.verificationStatus === 'VERIFIED'

  const filtered = properties.filter((p) => {
    const matchesStatus =
      statusFilter === 'ALL' || p.submissionStatus === statusFilter

    const q = search.toLowerCase()
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.cityName && p.cityName.toLowerCase().includes(q)) ||
      (p.locationLine && p.locationLine.toLowerCase().includes(q))

    return matchesStatus && matchesSearch
  })

  function getStatusBadge(status: string) {
    switch (status) {
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Published Live
          </span>
        )
      case 'PENDING_REVIEW':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
            <Clock className="w-3 h-3 text-amber-600" />
            Under Review
          </span>
        )
      case 'CHANGES_REQUESTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800 border border-rose-300">
            <AlertCircle className="w-3 h-3 text-rose-600" />
            Action Required
          </span>
        )
      case 'DRAFT':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-300">
            Draft
          </span>
        )
    }
  }

  return (
    <div className="min-h-screen bg-[#FBF9F6] text-[#0B1320] flex flex-col font-sans">
      <AgentNavbar
        agentCode={agent.agentCode}
        name={agent.name}
        verificationStatus={agent.verificationStatus}
      />

      <main className="max-w-7xl w-full mx-auto p-4 sm:p-8 space-y-6 flex-1">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#0B1320]/10">
          <div>
            <div className="flex items-center gap-2">
              <Building className="w-6 h-6 text-[#0B1320]/70" />
              <h1 className="text-2xl sm:text-3xl font-serif text-[#0B1320]">
                My Property Listings
              </h1>
            </div>
            <p className="text-xs text-[#0B1320]/60 mt-1">
              Track the status of your mandate submissions, compliance reviews, and published live listings.
            </p>
          </div>

          <div>
            {isVerified ? (
              <Link
                href="/agent/properties/new"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition shadow-sm"
              >
                <PlusCircle className="w-4 h-4" />
                Submit New Property
              </Link>
            ) : (
              <Link
                href="/agent/verify-profile"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-800 text-white text-xs font-medium hover:bg-amber-900 transition shadow-sm"
              >
                Complete Verification to Submit
              </Link>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-[#0B1320]/40" />
            <input
              type="text"
              placeholder="Search by property name, city, or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#0B1320]/15 bg-white text-xs text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0B1320]/20"
            />
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-[#0B1320]/15 bg-white text-xs text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0B1320]/20"
            >
              <option value="ALL">All Submission Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PENDING_REVIEW">Under Review</option>
              <option value="CHANGES_REQUESTED">Action Required (Needs Revision)</option>
              <option value="APPROVED">Published Live</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>

        {/* Listings Table */}
        <div className="bg-white rounded-xl border border-[#0B1320]/10 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#0B1320]">
              <thead className="bg-[#0B1320]/[0.02] border-b border-[#0B1320]/10 text-[11px] uppercase tracking-wider text-[#0B1320]/60 font-semibold">
                <tr>
                  <th className="py-3 px-4">Property Name</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Specs</th>
                  <th className="py-3 px-4">Owner Value</th>
                  <th className="py-3 px-4">Your Cut</th>
                  <th className="py-3 px-4">Public Price</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0B1320]/5">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[#0B1320]/40">
                      No property listings match your query.
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-[#0B1320]/[0.01] transition">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#0B1320]">{p.name}</div>
                        <div className="text-[10px] text-[#0B1320]/40 font-mono mt-0.5">
                          {p.mandateType || 'EXCLUSIVE'} · {p.imagesCount} photos
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#0B1320]/70">
                        {p.cityName || p.locationLine || '-'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-[#0B1320]/70">
                        {p.bedroomsCount ? `${p.bedroomsCount} Beds` : '-'}
                        {p.areaNumeric ? ` · ${p.areaNumeric.toLocaleString()} ${p.areaUnit}` : ''}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-medium">
                        {p.ownerExpectedPrice
                          ? `${p.askingCurrency} ${p.ownerExpectedPrice.toLocaleString()}`
                          : '-'}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#0B1320]">
                        {p.agentCommissionPct ? `${p.agentCommissionPct}%` : '-'}
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        {p.askingPriceNumeric
                          ? `${p.askingCurrency} ${p.askingPriceNumeric.toLocaleString()}`
                          : '-'}
                      </td>
                      <td className="py-3.5 px-4">{getStatusBadge(p.submissionStatus)}</td>
                      <td className="py-3.5 px-4">
                        {p.adminFeedbackNotes ? (
                          <button
                            onClick={() => setActiveFeedbackModal(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-medium hover:bg-rose-100 transition"
                          >
                            <MessageSquare className="w-3 h-3" />
                            View Note
                          </button>
                        ) : p.isPublished ? (
                          <Link
                            href={`/collection/${p.slug}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 text-[11px] text-[#0B1320]/70 hover:text-[#0B1320] underline"
                          >
                            Live Page
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        ) : (
                          <span className="text-[11px] text-[#0B1320]/40">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* FEEDBACK NOTES MODAL */}
        {activeFeedbackModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#0B1320]/15 space-y-4">
              <div className="flex items-center justify-between border-b border-[#0B1320]/10 pb-3">
                <div className="flex items-center gap-2 text-rose-700">
                  <AlertCircle className="w-5 h-5" />
                  <h3 className="text-sm font-semibold text-[#0B1320]">
                    Apex Administration Feedback
                  </h3>
                </div>
                <button
                  onClick={() => setActiveFeedbackModal(null)}
                  className="text-[#0B1320]/40 hover:text-[#0B1320]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs space-y-1">
                <span className="text-[#0B1320]/50 font-mono">Property:</span>
                <p className="font-semibold text-[#0B1320]">{activeFeedbackModal.name}</p>
              </div>

              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 leading-relaxed">
                {activeFeedbackModal.adminFeedbackNotes}
              </div>

              <div className="pt-2 text-right">
                <button
                  onClick={() => setActiveFeedbackModal(null)}
                  className="px-4 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition"
                >
                  Acknowledge & Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
