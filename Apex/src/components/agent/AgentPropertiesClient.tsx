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
  MapPin,
  LayoutGrid,
  List,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'

export interface AgentPropertyRow {
  id: string
  name: string
  slug: string
  countrySlug?: string | null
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
    email?: string
    phone?: string
    avatarUrl?: string | null
    agencyName?: string | null
    verificationStatus: string
  }
  initialProperties: AgentPropertyRow[]
}

function getPropertyLiveUrl(slug: string, cityName?: string | null, countrySlug?: string | null): string {
  const c =
    countrySlug ||
    (cityName?.toLowerCase().includes('london')
      ? 'united-kingdom'
      : cityName?.toLowerCase().includes('tbilisi')
      ? 'georgia'
      : cityName?.toLowerCase().includes('thailand') || cityName?.toLowerCase().includes('phuket')
      ? 'thailand'
      : cityName?.toLowerCase().includes('australia') || cityName?.toLowerCase().includes('sydney')
      ? 'australia'
      : 'dubai')
  return `/collection/${c}/${slug}`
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
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards')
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
    <AgentLayoutShell agent={agent}>
      <div className="space-y-6">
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

        {/* Filters and View Switcher */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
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

          {/* View Mode Toggle: Cards (No Scroll) vs Table */}
          <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-[#0B1320]/15 self-end sm:self-auto shrink-0 shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
                viewMode === 'cards'
                  ? 'bg-[#0B1320] text-white shadow-xs'
                  : 'text-[#0B1320]/60 hover:text-[#0B1320]'
              }`}
              title="Card Stack View (No horizontal scroll)"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
                viewMode === 'table'
                  ? 'bg-[#0B1320] text-white shadow-xs'
                  : 'text-[#0B1320]/60 hover:text-[#0B1320]'
              }`}
              title="Table Spreadsheet View"
            >
              <List className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>
        </div>

        {/* LISTINGS CONTAINER */}
        {filtered.length === 0 ? (
          <div className="py-16 text-center border-2 border-dashed border-[#0B1320]/10 rounded-xl bg-white space-y-2">
            <Building className="w-8 h-8 text-[#0B1320]/20 mx-auto" />
            <p className="text-sm font-medium text-[#0B1320]/70">No property listings match your query.</p>
            <p className="text-xs text-[#0B1320]/40">Adjust your status filter or search keywords.</p>
          </div>
        ) : viewMode === 'cards' ? (
          /* CARD STACK VIEW - NO HORIZONTAL SCROLLBAR */
          <div className="space-y-4">
            {filtered.map((p) => {
              const estimatedComm =
                p.ownerExpectedPrice && p.agentCommissionPct
                  ? Math.round((p.ownerExpectedPrice * p.agentCommissionPct) / 100)
                  : null

              return (
                <div
                  key={p.id}
                  className="bg-white rounded-xl border border-[#0B1320]/10 p-5 shadow-sm space-y-4 hover:border-[#0B1320]/25 transition"
                >
                  {/* Card Top: Title, Mandate, Status */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-[#0B1320]/5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="font-serif font-bold text-base text-[#0B1320]">{p.name}</h3>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                        {p.mandateType || 'EXCLUSIVE'}
                      </span>
                      <span className="text-[11px] text-[#0B1320]/50 font-mono">
                        · {p.imagesCount} photos
                      </span>
                    </div>
                    <div>{getStatusBadge(p)}</div>
                  </div>

                  {/* Location & Specifications */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#0B1320]/70">
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#0B1320]/50" />
                      <span className="font-medium text-[#0B1320]">
                        {p.cityName || p.locationLine || 'Location Pending'}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[#0B1320]/60">
                      {p.bedroomsCount ? `${p.bedroomsCount} Beds` : '-'}
                      {p.bathroomsCount ? ` · ${p.bathroomsCount} Baths` : ''}
                      {p.areaNumeric ? ` · ${p.areaNumeric.toLocaleString()} ${p.areaUnit}` : ''}
                    </div>
                  </div>

                  {/* Financial Breakdown Grid: 3 Clean Panels with ZERO Horizontal Scroll */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-[#FBF9F6] rounded-xl border border-[#0B1320]/5 text-xs">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#0B1320]/50 block">
                        Owner Expected Value
                      </span>
                      <span className="font-mono font-bold text-sm text-[#0B1320] block mt-0.5">
                        {p.ownerExpectedPrice
                          ? `${p.askingCurrency} ${p.ownerExpectedPrice.toLocaleString()}`
                          : 'Pending Calculation'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#0B1320]/50 block">
                        Your Commission Cut
                      </span>
                      <span className="font-mono font-bold text-sm text-emerald-800 block mt-0.5">
                        {p.agentCommissionPct !== null && p.agentCommissionPct !== undefined ? (
                          <>
                            {p.agentCommissionPct}%
                            {estimatedComm !== null && (
                              <span className="text-xs font-normal text-emerald-700/80 ml-1.5">
                                ({p.askingCurrency} {estimatedComm.toLocaleString()})
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-xs font-sans font-medium text-amber-700">
                            Pending Admin Review
                          </span>
                        )}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#0B1320]/50 block">
                        Public Listing Price
                      </span>
                      <span className="font-mono font-bold text-sm text-[#0B1320] block mt-0.5">
                        {p.askingPriceNumeric
                          ? `${p.askingCurrency} ${p.askingPriceNumeric.toLocaleString()}`
                          : 'Formulated upon approval'}
                      </span>
                    </div>
                  </div>

                  {/* Admin Feedback Banner (if notes exist) */}
                  {p.adminFeedbackNotes && (
                    <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div className="space-y-0.5 flex-1">
                        <span className="font-bold block">Apex Administration Review Feedback:</span>
                        <p className="leading-relaxed">{p.adminFeedbackNotes}</p>
                      </div>
                    </div>
                  )}

                  {/* Card Action Footer */}
                  <div className="pt-2 border-t border-[#0B1320]/5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-[11px] text-[#0B1320]/40 font-mono">
                      Updated: {new Date(p.updatedAt).toLocaleDateString()}
                    </span>

                    <div className="flex items-center gap-2 flex-wrap">
                      {p.submissionStatus === 'CHANGES_REQUESTED' && (
                        <Link
                          href={`/agent/properties/${p.id}/edit`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-800 text-white text-xs font-semibold hover:bg-amber-900 transition shadow-xs"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Attach Missing Documents</span>
                        </Link>
                      )}

                      {p.adminFeedbackNotes && (
                        <button
                          onClick={() => setActiveFeedbackModal(p)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-medium hover:bg-rose-100 transition"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>View Review Notes</span>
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
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-[#0B1320] border border-[#0B1320]/20 text-xs font-medium transition shadow-xs"
                          title="Request modification or price update from administration"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#0B1320]/70" />
                          <span>Request Edit</span>
                        </button>
                      )}

                      {p.hasCompletedDeal && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-800 font-semibold bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-200">
                          <Award className="w-3.5 h-3.5 text-emerald-600" />
                          Deal Completed
                        </span>
                      )}

                      {p.isPublished && (
                        <Link
                          href={getPropertyLiveUrl(p.slug, p.cityName, p.countrySlug)}
                          target="_blank"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition"
                        >
                          <span>Live Showcase</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          /* SPREADSHEET TABLE VIEW (Optional Toggle) */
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
                  {filtered.map((p) => (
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
                        {p.agentCommissionPct !== null && p.agentCommissionPct !== undefined
                          ? `${p.agentCommissionPct}%`
                          : <span className="text-[11px] font-sans font-medium text-amber-700">Pending</span>}
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        {p.askingPriceNumeric
                          ? `${p.askingCurrency} ${p.askingPriceNumeric.toLocaleString()}`
                          : '-'}
                      </td>
                      <td className="py-3.5 px-4">{getStatusBadge(p)}</td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          {p.submissionStatus === 'CHANGES_REQUESTED' && (
                            <Link
                              href={`/agent/properties/${p.id}/edit`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-800 hover:bg-amber-900 text-white text-[10px] font-semibold transition shadow-xs"
                            >
                              <FileText className="w-3 h-3" />
                              Attach Docs
                            </Link>
                          )}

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
                            >
                              <Edit3 className="w-3 h-3 text-[#0B1320]/60" />
                              Request Edit
                            </button>
                          )}

                          {p.isPublished && (
                            <Link
                              href={getPropertyLiveUrl(p.slug, p.cityName, p.countrySlug)}
                              target="_blank"
                              className="inline-flex items-center gap-1 text-[11px] text-[#0B1320]/70 hover:text-[#0B1320] underline ml-1"
                            >
                              Live
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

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
      </div>
    </AgentLayoutShell>
  )
}
