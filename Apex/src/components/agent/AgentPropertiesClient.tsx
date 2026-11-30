'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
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
  Edit3,
  Send,
  RefreshCw,
  Award,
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
  submissionStatus: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'EDIT_REQUESTED' | 'APPROVED' | 'REJECTED'
  mandateType: string | null
  adminFeedbackNotes: string | null
  agentEditNotes?: string | null
  hasCompletedDeal?: boolean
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
  const searchParams = useSearchParams()
  const initialStatusParam = searchParams.get('status')

  const [properties, setProperties] = useState<AgentPropertyRow[]>(initialProperties)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusParam || 'ALL')
  const [activeFeedbackModal, setActiveFeedbackModal] = useState<AgentPropertyRow | null>(null)

  // Edit Request State
  const [requestEditModal, setRequestEditModal] = useState<AgentPropertyRow | null>(null)
  const [requestEditNotes, setRequestEditNotes] = useState('')
  const [requestEditSubmitting, setRequestEditSubmitting] = useState(false)
  const [requestEditError, setRequestEditError] = useState<string | null>(null)
  const [requestEditSuccess, setRequestEditSuccess] = useState<string | null>(null)

  useEffect(() => {
    if (initialStatusParam) {
      setStatusFilter(initialStatusParam)
    }
  }, [initialStatusParam])

  const isVerified = agent.verificationStatus === 'VERIFIED'

  async function handleSendEditRequest(e: React.FormEvent) {
    e.preventDefault()
    if (!requestEditModal) return
    if (!requestEditNotes.trim()) {
      setRequestEditError('Please state the revisions you wish to request.')
      return
    }

    setRequestEditSubmitting(true)
    setRequestEditError(null)

    try {
      const res = await fetch(`/api/agent/properties/${requestEditModal.id}/request-edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: requestEditNotes.trim() }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit edit request.')
      }

      setRequestEditSuccess('Your edit request has been sent to Apex Administration.')
      setProperties((prev) =>
        prev.map((item) =>
          item.id === requestEditModal.id
            ? {
                ...item,
                submissionStatus: 'EDIT_REQUESTED',
                agentEditNotes: requestEditNotes.trim(),
              }
            : item
        )
      )

      setTimeout(() => {
        setRequestEditModal(null)
        setRequestEditNotes('')
        setRequestEditSuccess(null)
      }, 1500)
    } catch (err: any) {
      setRequestEditError(err.message || 'An error occurred while submitting your edit request.')
    } finally {
      setRequestEditSubmitting(false)
    }
  }

  const filtered = properties.filter((p) => {
    let matchesStatus = true
    if (statusFilter === 'SOLD') {
      matchesStatus = !!p.hasCompletedDeal
    } else if (statusFilter !== 'ALL') {
      matchesStatus = p.submissionStatus === statusFilter
    }

    const q = search.toLowerCase()
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.cityName && p.cityName.toLowerCase().includes(q)) ||
      (p.locationLine && p.locationLine.toLowerCase().includes(q))

    return matchesStatus && matchesSearch
  })

  function getStatusBadge(p: AgentPropertyRow) {
    if (p.hasCompletedDeal) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-900 border border-emerald-300">
          <Award className="w-3 h-3 text-emerald-700" />
          Sold / Deal Closed
        </span>
      )
    }

    switch (p.submissionStatus) {
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Published Live
          </span>
        )
      case 'EDIT_REQUESTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-900 border border-amber-300">
            <Clock className="w-3 h-3 text-amber-700" />
            Edit Requested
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
              <option value="PENDING_REVIEW">Under Review</option>
              <option value="CHANGES_REQUESTED">Action Required (Needs Revision)</option>
              <option value="EDIT_REQUESTED">Edit Requested by You</option>
              <option value="APPROVED">Published Live</option>
              <option value="SOLD">Sold / Closed Deals</option>
              <option value="DRAFT">Draft</option>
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
                      <td className="py-3.5 px-4">{getStatusBadge(p)}</td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          {p.adminFeedbackNotes && (
                            <button
                              onClick={() => setActiveFeedbackModal(p)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-medium hover:bg-rose-100 transition"
                            >
                              <MessageSquare className="w-3 h-3" />
                              View Note
                            </button>
                          )}

                          {!p.hasCompletedDeal && (
                            <button
                              onClick={() => {
                                setRequestEditModal(p)
                                setRequestEditNotes(p.agentEditNotes || '')
                                setRequestEditError(null)
                                setRequestEditSuccess(null)
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white hover:bg-slate-50 text-[#0B1320] border border-[#0B1320]/20 text-[10px] font-medium transition shadow-xs"
                              title="Request modification or price update from administration"
                            >
                              <Edit3 className="w-3 h-3 text-[#0B1320]/60" />
                              Request Edit
                            </button>
                          )}

                          {p.hasCompletedDeal && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-800 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              <Award className="w-3 h-3 text-emerald-600" />
                              Commission Dispatched
                            </span>
                          )}

                          {p.isPublished && (
                            <Link
                              href={`/collection/${p.slug}`}
                              target="_blank"
                              className="inline-flex items-center gap-1 text-[11px] text-[#0B1320]/70 hover:text-[#0B1320] underline ml-1"
                            >
                              Live Page
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* REQUEST EDIT MODAL */}
        {requestEditModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-[#0B1320]/15 space-y-5">
              <div className="flex items-center justify-between border-b border-[#0B1320]/10 pb-3">
                <div className="flex items-center gap-2 text-[#0B1320]">
                  <Edit3 className="w-5 h-5 text-sky-800" />
                  <h3 className="text-base font-serif font-semibold text-[#0B1320]">
                    Request Listing Edit
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setRequestEditModal(null)}
                  className="text-[#0B1320]/40 hover:text-[#0B1320] transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs space-y-1">
                <span className="text-[#0B1320]/50 font-mono">Property:</span>
                <p className="font-semibold text-sm text-[#0B1320]">{requestEditModal.name}</p>
                <p className="text-[11px] text-[#0B1320]/60">
                  Current Status: <strong className="font-mono text-[#0B1320]">{requestEditModal.submissionStatus}</strong>
                </p>
              </div>

              {requestEditError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{requestEditError}</span>
                </div>
              )}

              {requestEditSuccess && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{requestEditSuccess}</span>
                </div>
              )}

              <form onSubmit={handleSendEditRequest} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70 mb-1.5">
                    Describe Requested Changes *
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Clearly explain the updates needed (e.g., owner reduced asking price to AED 14.5M, new title deed attached, change bedrooms from 4 to 5, or new high-res photos available)..."
                    value={requestEditNotes}
                    onChange={(e) => setRequestEditNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1320]/20 bg-white text-xs text-[#0B1320] placeholder-[#0B1320]/40 focus:outline-none focus:ring-2 focus:ring-[#0B1320]/20"
                  />
                  <p className="text-[11px] text-[#0B1320]/50 mt-1">
                    Your request will be routed directly to the Apex Pacific Editorial & Advisory desk.
                  </p>
                </div>

                <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#0B1320]/10">
                  <button
                    type="button"
                    onClick={() => setRequestEditModal(null)}
                    className="px-4 py-2 rounded-lg border border-[#0B1320]/20 text-[#0B1320] text-xs font-medium hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={requestEditSubmitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition shadow-sm disabled:opacity-50"
                  >
                    {requestEditSubmitting ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        Submit Edit Request
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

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
