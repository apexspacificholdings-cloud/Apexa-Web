'use client'

import React, { useState } from 'react'
import Image from 'next/image'
import {
  FileCheck,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  Eye,
  ExternalLink,
  Building,
  User,
  Phone,
  Mail,
  DollarSign,
  FileText,
  Video,
  ChevronRight,
  X,
  Check,
  Shield,
  Layers,
} from 'lucide-react'

export interface PropertySubmissionItem {
  id: string
  title: string
  slug: string
  type: string
  submissionStatus: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED'
  mandateType: string
  adminFeedbackNotes: string | null
  ownerExpectedPrice: number | null
  agentCommissionPct: number | null
  apexCommissionPct: number | null
  askingPriceNumeric: number | null
  askingCurrency: string
  price: string
  bedrooms: number
  bathrooms: number
  areaSqFt: number | null
  city: string | null
  locationAddress: string | null
  videoTourUrl: string | null
  confidentialDocs: any[]
  isPublished: boolean
  isPubliclyVisible: boolean
  isArchived: boolean
  createdAt: string
  updatedAt: string
  agent: {
    id: string
    agentCode: string
    name: string
    email: string
    phone: string
    verificationStatus: string
    agencyName: string | null
    locationCity: string | null
  } | null
  images: Array<{
    id: string
    url: string
    caption: string | null
    order: number
    isCover: boolean
  }>
  country: {
    id: string
    name: string
    slug: string
  } | null
}

interface SubmissionsManagementClientProps {
  initialSubmissions: PropertySubmissionItem[]
}

export default function SubmissionsManagementClient({
  initialSubmissions,
}: SubmissionsManagementClientProps) {
  const [submissions, setSubmissions] = useState<PropertySubmissionItem[]>(initialSubmissions)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('PENDING_REVIEW')
  const [selectedSubmission, setSelectedSubmission] = useState<PropertySubmissionItem | null>(null)

  // Review modal state
  const [actionInProgress, setActionInProgress] = useState<string | null>(null)
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false)
  const [feedbackNotes, setFeedbackNotes] = useState('')
  const [reviewAction, setReviewAction] = useState<'REQUEST_CHANGES' | 'REJECT'>('REQUEST_CHANGES')
  const [successToast, setSuccessToast] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const pendingCount = submissions.filter((s) => s.submissionStatus === 'PENDING_REVIEW').length
  const changesCount = submissions.filter((s) => s.submissionStatus === 'CHANGES_REQUESTED').length
  const approvedCount = submissions.filter((s) => s.submissionStatus === 'APPROVED').length
  const rejectedCount = submissions.filter((s) => s.submissionStatus === 'REJECTED').length

  const filteredSubmissions = submissions.filter((sub) => {
    const matchesStatus = statusFilter === 'ALL' || sub.submissionStatus === statusFilter
    const q = search.toLowerCase()
    const matchesSearch =
      !q ||
      sub.title.toLowerCase().includes(q) ||
      (sub.city && sub.city.toLowerCase().includes(q)) ||
      (sub.agent && sub.agent.name.toLowerCase().includes(q)) ||
      (sub.agent && sub.agent.agentCode.toLowerCase().includes(q)) ||
      (sub.agent && sub.agent.email.toLowerCase().includes(q))

    return matchesStatus && matchesSearch
  })

  const handleApprove = async (submission: PropertySubmissionItem) => {
    try {
      setActionInProgress('APPROVE')
      setErrorMessage(null)

      const res = await fetch(`/api/admin/submissions/${submission.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'APPROVE' }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to approve submission')

      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === submission.id
            ? {
                ...s,
                submissionStatus: 'APPROVED',
                isPublished: true,
                isPubliclyVisible: true,
                adminFeedbackNotes: null,
              }
            : s
        )
      )

      if (selectedSubmission?.id === submission.id) {
        setSelectedSubmission((prev) =>
          prev
            ? {
                ...prev,
                submissionStatus: 'APPROVED',
                isPublished: true,
                isPubliclyVisible: true,
                adminFeedbackNotes: null,
              }
            : null
        )
      }

      setSuccessToast(`Property "${submission.title}" approved and published live.`)
      setTimeout(() => setSuccessToast(null), 4000)
    } catch (err: any) {
      setErrorMessage(err.message || 'Error executing approval.')
    } finally {
      setActionInProgress(null)
    }
  }

  const handleOpenActionModal = (
    submission: PropertySubmissionItem,
    action: 'REQUEST_CHANGES' | 'REJECT'
  ) => {
    setSelectedSubmission(submission)
    setReviewAction(action)
    setFeedbackNotes(submission.adminFeedbackNotes || '')
    setFeedbackModalOpen(true)
    setErrorMessage(null)
  }

  const handleSubmitFeedback = async () => {
    if (!selectedSubmission) return

    if (reviewAction === 'REQUEST_CHANGES' && !feedbackNotes.trim()) {
      setErrorMessage('Please provide instructions for what needs to be revised.')
      return
    }

    try {
      setActionInProgress(reviewAction)
      setErrorMessage(null)

      const res = await fetch(`/api/admin/submissions/${selectedSubmission.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: reviewAction,
          notes: feedbackNotes.trim(),
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to submit feedback')

      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === selectedSubmission.id
            ? {
                ...s,
                submissionStatus: data.submissionStatus,
                isPublished: data.isPublished,
                adminFeedbackNotes: data.adminFeedbackNotes,
              }
            : s
        )
      )

      setSelectedSubmission((prev) =>
        prev
          ? {
              ...prev,
              submissionStatus: data.submissionStatus,
              isPublished: data.isPublished,
              adminFeedbackNotes: data.adminFeedbackNotes,
            }
          : null
      )

      setFeedbackModalOpen(false)
      const actionName = reviewAction === 'REQUEST_CHANGES' ? 'Revision request sent' : 'Submission rejected'
      setSuccessToast(`${actionName} for "${selectedSubmission.title}".`)
      setTimeout(() => setSuccessToast(null), 4000)
    } catch (err: any) {
      setErrorMessage(err.message || 'Error processing review action.')
    } finally {
      setActionInProgress(null)
    }
  }

  const formatCurrency = (val: number | null, curr: string = 'AED') => {
    if (!val) return 'N/A'
    return `${curr} ${val.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`
  }

  return (
    <div className="p-6 md:p-10 space-y-8 bg-[#0B1320] min-h-screen text-[#E2E8F0]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1E293B] pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37]">
              <FileCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-serif text-[#F8FAFC]">
                Agent Property Submissions
              </h1>
              <p className="text-xs text-[#94A3B8] uppercase tracking-widest mt-0.5">
                Due Diligence Audit & Publication Control
              </p>
            </div>
          </div>
        </div>

        {/* Global Summary Badges */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-[#111C2E] border border-[#1E293B] rounded-lg px-3.5 py-2">
            <span className="text-[11px] text-[#94A3B8] uppercase tracking-wider block">
              Pending Review
            </span>
            <span className="text-lg font-mono font-bold text-[#F59E0B]">{pendingCount}</span>
          </div>
          <div className="bg-[#111C2E] border border-[#1E293B] rounded-lg px-3.5 py-2">
            <span className="text-[11px] text-[#94A3B8] uppercase tracking-wider block">
              Changes Requested
            </span>
            <span className="text-lg font-mono font-bold text-[#38BDF8]">{changesCount}</span>
          </div>
          <div className="bg-[#111C2E] border border-[#1E293B] rounded-lg px-3.5 py-2">
            <span className="text-[11px] text-[#94A3B8] uppercase tracking-wider block">
              Approved Live
            </span>
            <span className="text-lg font-mono font-bold text-[#10B981]">{approvedCount}</span>
          </div>
        </div>
      </div>

      {/* Success Notification */}
      {successToast && (
        <div className="bg-emerald-950/80 border border-emerald-500/40 text-emerald-200 px-4 py-3 rounded-lg text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast(null)} className="text-emerald-400 hover:text-emerald-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-[#111C2E] p-1 rounded-lg border border-[#1E293B] w-full sm:w-auto">
          {[
            { label: 'Pending Review', value: 'PENDING_REVIEW', count: pendingCount },
            { label: 'Changes Requested', value: 'CHANGES_REQUESTED', count: changesCount },
            { label: 'Approved Live', value: 'APPROVED', count: approvedCount },
            { label: 'Rejected', value: 'REJECTED', count: rejectedCount },
            { label: 'All Submissions', value: 'ALL', count: submissions.length },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all flex items-center gap-1.5 ${
                statusFilter === tab.value
                  ? 'bg-[#D4AF37] text-[#0B1320] font-semibold shadow-sm'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  statusFilter === tab.value ? 'bg-[#0B1320]/20 text-[#0B1320]' : 'bg-[#1E293B] text-[#94A3B8]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search property or agent..."
            className="w-full bg-[#111C2E] border border-[#1E293B] rounded-lg pl-9 pr-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#D4AF37]/50"
          />
        </div>
      </div>

      {/* Submissions Table */}
      <div className="bg-[#111C2E] border border-[#1E293B] rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B1320] border-b border-[#1E293B] text-[#94A3B8] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3.5 px-4">Property</th>
                <th className="py-3.5 px-4">Submitting Agent</th>
                <th className="py-3.5 px-4">Mandate</th>
                <th className="py-3.5 px-4 text-right">Owner Net</th>
                <th className="py-3.5 px-4 text-right">Public Asking Price</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#94A3B8]">
                    No submissions found in this status category.
                  </td>
                </tr>
              ) : (
                filteredSubmissions.map((sub) => {
                  const coverImage = sub.images.find((img) => img.isCover) || sub.images[0]

                  return (
                    <tr
                      key={sub.id}
                      className="hover:bg-[#162338]/60 transition-colors group cursor-pointer"
                      onClick={() => setSelectedSubmission(sub)}
                    >
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-lg bg-[#0B1320] border border-[#1E293B] overflow-hidden flex-shrink-0 relative">
                            {coverImage ? (
                              <Image
                                src={coverImage.url}
                                alt={sub.title}
                                fill
                                className="object-cover"
                              />
                            ) : (
                              <Building className="w-5 h-5 text-[#64748B] absolute inset-0 m-auto" />
                            )}
                          </div>
                          <div>
                            <div className="font-medium text-[#F8FAFC] group-hover:text-[#D4AF37] transition-colors line-clamp-1">
                              {sub.title}
                            </div>
                            <div className="text-[11px] text-[#94A3B8] mt-0.5">
                              {sub.city || 'Dubai'} | {sub.bedrooms} Bed | {sub.bathrooms} Bath
                              {sub.areaSqFt ? ` | ${sub.areaSqFt.toLocaleString()} sq.ft` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        {sub.agent ? (
                          <div>
                            <div className="font-mono text-[11px] text-[#D4AF37]">
                              {sub.agent.agentCode}
                            </div>
                            <div className="text-[#E2E8F0] font-medium">{sub.agent.name}</div>
                            <div className="text-[10px] text-[#94A3B8]">{sub.agent.phone}</div>
                          </div>
                        ) : (
                          <span className="text-[#64748B]">Direct / Internal</span>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#0B1320] border border-[#1E293B] text-[#94A3B8]">
                          {sub.mandateType}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-[#E2E8F0]">
                        {formatCurrency(sub.ownerExpectedPrice, sub.askingCurrency)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono font-medium text-[#D4AF37]">
                        {formatCurrency(sub.askingPriceNumeric, sub.askingCurrency)}
                      </td>
                      <td className="py-4 px-4 text-center">
                        {sub.submissionStatus === 'PENDING_REVIEW' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                            <Clock className="w-3 h-3" />
                            Pending Review
                          </span>
                        )}
                        {sub.submissionStatus === 'CHANGES_REQUESTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/30">
                            <AlertCircle className="w-3 h-3" />
                            Changes Requested
                          </span>
                        )}
                        {sub.submissionStatus === 'APPROVED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" />
                            Approved Live
                          </span>
                        )}
                        {sub.submissionStatus === 'REJECTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                            <XCircle className="w-3 h-3" />
                            Rejected
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => setSelectedSubmission(sub)}
                          className="px-3 py-1.5 rounded bg-[#0B1320] border border-[#1E293B] hover:border-[#D4AF37]/50 text-[#D4AF37] text-[11px] font-medium transition-colors inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Audit & Review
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

      {/* Due Diligence Audit & Review Drawer / Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#111C2E] border border-[#1E293B] rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto p-6 md:p-8 space-y-6 text-[#E2E8F0] shadow-2xl relative">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-[#1E293B] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/30">
                    {selectedSubmission.mandateType} MANDATE
                  </span>
                  <span className="text-xs text-[#94A3B8]">
                    Submitted {new Date(selectedSubmission.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <h2 className="text-xl md:text-2xl font-serif text-[#F8FAFC] mt-1">
                  {selectedSubmission.title}
                </h2>
                <p className="text-xs text-[#94A3B8]">{selectedSubmission.locationAddress || selectedSubmission.city}</p>
              </div>

              <button
                onClick={() => setSelectedSubmission(null)}
                className="p-1 rounded-lg hover:bg-[#1E293B] text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error in modal */}
            {errorMessage && (
              <div className="bg-rose-950/80 border border-rose-500/40 text-rose-200 px-4 py-2.5 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Current Admin Feedback note if any */}
            {selectedSubmission.adminFeedbackNotes && (
              <div className="p-4 rounded-xl bg-sky-950/40 border border-sky-500/30 text-sky-200 text-xs">
                <div className="font-semibold text-sky-400 flex items-center gap-1.5 mb-1">
                  <AlertCircle className="w-4 h-4" />
                  Administrator Feedback on Record:
                </div>
                <p className="text-[#E2E8F0] italic">{selectedSubmission.adminFeedbackNotes}</p>
              </div>
            )}

            {/* Grid 2-cols: Media & Docs on Left, Financials & Audit on Right */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column: Media & Legal Title Deeds */}
              <div className="space-y-4">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] flex items-center gap-1.5">
                  <Layers className="w-4 h-4" />
                  Media & Asset Inspection
                </h3>

                {/* Video Tour Preview */}
                {selectedSubmission.videoTourUrl ? (
                  <div className="p-3 rounded-lg bg-[#0B1320] border border-[#1E293B]">
                    <div className="text-[11px] text-[#94A3B8] mb-1 flex items-center gap-1.5">
                      <Video className="w-3.5 h-3.5 text-[#D4AF37]" />
                      Video Presentation
                    </div>
                    <a
                      href={selectedSubmission.videoTourUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-[#38BDF8] hover:underline flex items-center gap-1 break-all"
                    >
                      {selectedSubmission.videoTourUrl}
                      <ExternalLink className="w-3 h-3 flex-shrink-0" />
                    </a>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-lg bg-[#0B1320] border border-[#1E293B] text-[11px] text-[#64748B]">
                    No video tour attached.
                  </div>
                )}

                {/* Photos Gallery */}
                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#94A3B8]">
                    Property Gallery ({selectedSubmission.images.length} images)
                  </div>
                  {selectedSubmission.images.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2">
                      {selectedSubmission.images.map((img) => (
                        <a
                          key={img.id}
                          href={img.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="aspect-video relative rounded border border-[#1E293B] overflow-hidden group block"
                        >
                          <Image
                            src={img.url}
                            alt={img.caption || 'Property'}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform"
                          />
                        </a>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 rounded bg-[#0B1320] border border-[#1E293B] text-center text-xs text-[#64748B]">
                      No photos uploaded.
                    </div>
                  )}
                </div>

                {/* Confidential Title Deeds & Legal Mandate */}
                <div className="space-y-1.5 pt-2">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] flex items-center gap-1.5">
                    <Shield className="w-4 h-4" />
                    Confidential Legal Documents
                  </h4>
                  {selectedSubmission.confidentialDocs.length > 0 ? (
                    <div className="space-y-2">
                      {selectedSubmission.confidentialDocs.map((doc: any, i: number) => (
                        <div
                          key={i}
                          className="p-3 rounded-lg bg-[#0B1320] border border-[#1E293B] flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-[#D4AF37]" />
                            <div>
                              <div className="text-xs font-medium text-[#F8FAFC]">
                                {doc.title || doc.name || `Document ${i + 1}`}
                              </div>
                              <div className="text-[10px] text-[#94A3B8]">{doc.type || 'Legal Deed / Mandate'}</div>
                            </div>
                          </div>
                          {doc.url && (
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-1 rounded bg-[#111C2E] border border-[#1E293B] text-[#D4AF37] hover:text-[#F8FAFC] text-[10px] flex items-center gap-1"
                            >
                              View <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 rounded bg-[#0B1320] border border-[#1E293B] text-xs text-[#64748B]">
                      No confidential title deed documents attached.
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Agent Profile & Financial Audit */}
              <div className="space-y-4">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4" />
                  Financial Calculation Audit
                </h3>

                {/* Financial Summary Box */}
                <div className="p-4 rounded-xl bg-[#0B1320] border border-[#D4AF37]/30 space-y-3 font-mono">
                  <div className="flex items-center justify-between text-xs pb-2 border-b border-[#1E293B]">
                    <span className="text-[#94A3B8]">Owner Net Expectation:</span>
                    <span className="text-sm font-semibold text-[#F8FAFC]">
                      {formatCurrency(selectedSubmission.ownerExpectedPrice, selectedSubmission.askingCurrency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs pb-2 border-b border-[#1E293B]">
                    <span className="text-[#94A3B8]">
                      Agent Commission ({selectedSubmission.agentCommissionPct}%):
                    </span>
                    <span className="text-emerald-400">
                      {selectedSubmission.askingPriceNumeric && selectedSubmission.agentCommissionPct
                        ? formatCurrency(
                            (selectedSubmission.askingPriceNumeric * selectedSubmission.agentCommissionPct) / 100,
                            selectedSubmission.askingCurrency
                          )
                        : 'N/A'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs pb-2 border-b border-[#1E293B]">
                    <span className="text-[#94A3B8]">
                      Apex Platform Fee ({selectedSubmission.apexCommissionPct}%):
                    </span>
                    <span className="text-[#D4AF37]">
                      {selectedSubmission.askingPriceNumeric && selectedSubmission.apexCommissionPct
                        ? formatCurrency(
                            (selectedSubmission.askingPriceNumeric * selectedSubmission.apexCommissionPct) / 100,
                            selectedSubmission.askingCurrency
                          )
                        : 'N/A'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1 font-bold">
                    <span className="text-[#D4AF37] uppercase tracking-wider">
                      Public Listing Price:
                    </span>
                    <span className="text-base text-[#D4AF37]">
                      {formatCurrency(selectedSubmission.askingPriceNumeric, selectedSubmission.askingCurrency)}
                    </span>
                  </div>
                </div>

                {/* Submitting Agent Info */}
                <div className="p-4 rounded-xl bg-[#0B1320] border border-[#1E293B] space-y-2 text-xs">
                  <div className="text-[11px] font-mono text-[#D4AF37] uppercase tracking-wider mb-1">
                    Agent Verification Dossier
                  </div>
                  {selectedSubmission.agent ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[#94A3B8]">Code:</span>
                        <span className="font-mono text-[#D4AF37]">{selectedSubmission.agent.agentCode}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#94A3B8]">Name:</span>
                        <span className="font-medium text-[#F8FAFC]">{selectedSubmission.agent.name}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#94A3B8]">Agency:</span>
                        <span className="text-[#E2E8F0]">{selectedSubmission.agent.agencyName || 'Independent'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#94A3B8]">Status:</span>
                        <span className="font-mono text-emerald-400">{selectedSubmission.agent.verificationStatus}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[#64748B]">No agent linked.</div>
                  )}
                </div>

                {/* Review Action Buttons */}
                <div className="pt-4 border-t border-[#1E293B] space-y-2">
                  <div className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono mb-2">
                    Administrative Action
                  </div>

                  {selectedSubmission.submissionStatus !== 'APPROVED' && (
                    <button
                      onClick={() => handleApprove(selectedSubmission)}
                      disabled={Boolean(actionInProgress)}
                      className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs transition-colors flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
                    >
                      <Check className="w-4 h-4" />
                      {actionInProgress === 'APPROVE' ? 'Publishing...' : 'Approve & Publish Live'}
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleOpenActionModal(selectedSubmission, 'REQUEST_CHANGES')}
                      disabled={Boolean(actionInProgress)}
                      className="py-2 px-3 rounded-lg bg-[#0B1320] border border-sky-500/40 text-sky-400 hover:bg-sky-950/30 text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      Request Changes
                    </button>
                    <button
                      onClick={() => handleOpenActionModal(selectedSubmission, 'REJECT')}
                      disabled={Boolean(actionInProgress)}
                      className="py-2 px-3 rounded-lg bg-[#0B1320] border border-rose-500/40 text-rose-400 hover:bg-rose-950/30 text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Action Notes Modal (Request Changes / Reject) */}
      {feedbackModalOpen && selectedSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#111C2E] border border-[#1E293B] rounded-2xl w-full max-w-lg p-6 space-y-4 text-[#E2E8F0] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <h3 className="text-base font-serif text-[#F8FAFC]">
                {reviewAction === 'REQUEST_CHANGES'
                  ? 'Request Revisions from Agent'
                  : 'Reject Property Submission'}
              </h3>
              <button
                onClick={() => setFeedbackModalOpen(false)}
                className="text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#94A3B8]">
              {reviewAction === 'REQUEST_CHANGES'
                ? 'Specify the exact adjustments, missing title deeds, or photo improvements required before this property can be approved.'
                : 'State the formal reason for rejecting this property submission.'}
            </p>

            <textarea
              rows={4}
              value={feedbackNotes}
              onChange={(e) => setFeedbackNotes(e.target.value)}
              placeholder={
                reviewAction === 'REQUEST_CHANGES'
                  ? 'E.g., Please provide a higher-resolution title deed and update the floor area specs.'
                  : 'E.g., Property does not meet our luxury portfolio criteria.'
              }
              className="w-full bg-[#0B1320] border border-[#1E293B] rounded-lg p-3 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#D4AF37]/50"
            />

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setFeedbackModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#0B1320] border border-[#1E293B] text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitFeedback}
                disabled={Boolean(actionInProgress)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors ${
                  reviewAction === 'REQUEST_CHANGES'
                    ? 'bg-sky-600 hover:bg-sky-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {actionInProgress ? 'Submitting...' : 'Submit Decision'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
