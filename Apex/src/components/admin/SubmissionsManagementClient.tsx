'use client'

import React, { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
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
  Edit3,
  Send,
  CheckSquare,
  Square,
} from 'lucide-react'
import { calculateListingFinancials } from '@/lib/agent/financialCalculator'

const STANDARD_DOC_CATEGORIES = [
  {
    key: 'PROPERTY_OWNERSHIP_PROOF',
    label: 'Property Ownership Document (Title Deed / Land Registry)',
    shortName: 'Title Deed / Ownership Proof',
    isMandatory: true,
  },
  {
    key: 'PROPERTY_OWNER_ID',
    label: 'Property Owner ID (Passport / National Identity)',
    shortName: 'Owner Passport / Emirates ID',
    isMandatory: true,
  },
  {
    key: 'MARKETING_AUTHORISATION',
    label: 'Marketing Authorisation Agreement',
    shortName: 'Signed Marketing Mandate',
    isMandatory: true,
  },
  {
    key: 'REPRESENTATIVE_AUTHORISATION',
    label: 'Representative Authorisation (Power of Attorney)',
    shortName: 'Power of Attorney (POA)',
    isMandatory: false,
  },
]

function isCategoryAttached(catKey: string, docs: any[]): boolean {
  if (!Array.isArray(docs)) return false
  return docs.some((d: any) => {
    const t = `${d.title || ''} ${d.documentType || ''} ${d.type || ''} ${d.name || ''}`.toLowerCase()
    if (catKey === 'PROPERTY_OWNERSHIP_PROOF') {
      return t.includes('ownership') || t.includes('title') || t.includes('deed') || t.includes('registry')
    }
    if (catKey === 'PROPERTY_OWNER_ID') {
      return t.includes('owner') || t.includes('passport') || t.includes('id') || t.includes('emirates')
    }
    if (catKey === 'MARKETING_AUTHORISATION') {
      return t.includes('marketing') || t.includes('authoris') || t.includes('authoriz') || t.includes('mandate')
    }
    if (catKey === 'REPRESENTATIVE_AUTHORISATION') {
      return t.includes('attorney') || t.includes('poa') || t.includes('representative')
    }
    return false
  })
}

export interface PropertySubmissionItem {
  id: string
  title: string
  slug: string
  type: string
  submissionStatus: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'EDIT_REQUESTED' | 'APPROVED' | 'REJECTED'
  mandateType: string
  adminFeedbackNotes: string | null
  agentEditNotes?: string | null
  ownerExpectedPrice: number | null
  agentCommissionPct: number | null
  apexCommissionPct: number | null
  commissionRatePerSqft?: number | null
  askingPriceNumeric: number | null
  askingCurrency: string
  price: string
  bedrooms: number
  bathrooms: number
  areaSqFt: number | null
  city: string | null
  locationAddress: string | null
  videoTourUrl: string | null
  mainVideoMobileUrl?: string | null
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

  // Attach Request state
  const [selectedMissingDocs, setSelectedMissingDocs] = useState<string[]>([])
  const [attachRequestInstructions, setAttachRequestInstructions] = useState('')
  const [attachRequestSending, setAttachRequestSending] = useState(false)
  const [approvalAgentCommissionPct, setApprovalAgentCommissionPct] = useState('')
  const [approvalApexCommissionPct, setApprovalApexCommissionPct] = useState('')
  const [approvalRatePerSqft, setApprovalRatePerSqft] = useState('')

  // Review modal state
  const [actionInProgress, setActionInProgress] = useState<string | null>(null)
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false)
  const [feedbackNotes, setFeedbackNotes] = useState('')
  const [reviewAction, setReviewAction] = useState<'REQUEST_CHANGES' | 'REJECT'>('REQUEST_CHANGES')
  const [successToast, setSuccessToast] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const pendingCount = submissions.filter((s) => s.submissionStatus === 'PENDING_REVIEW').length
  const editRequestedCount = submissions.filter((s) => s.submissionStatus === 'EDIT_REQUESTED').length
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

  // Synchronize missing documents selection and commission inputs when selecting a submission
  React.useEffect(() => {
    if (selectedSubmission) {
      const missing = STANDARD_DOC_CATEGORIES.filter(
        (cat) => !isCategoryAttached(cat.key, selectedSubmission.confidentialDocs)
      ).map((c) => c.label)
      setSelectedMissingDocs(missing)
      setAttachRequestInstructions('')
      setApprovalAgentCommissionPct(
        selectedSubmission.agentCommissionPct !== null && selectedSubmission.agentCommissionPct !== undefined
          ? String(selectedSubmission.agentCommissionPct)
          : ''
      )
      setApprovalApexCommissionPct(
        selectedSubmission.apexCommissionPct !== null && selectedSubmission.apexCommissionPct !== undefined
          ? String(selectedSubmission.apexCommissionPct)
          : ''
      )
      setApprovalRatePerSqft(
        selectedSubmission.commissionRatePerSqft !== null && selectedSubmission.commissionRatePerSqft !== undefined
          ? String(selectedSubmission.commissionRatePerSqft)
          : ''
      )
    }
  }, [selectedSubmission])

  const searchParams = useSearchParams()

  // Deep-link / direct redirection from notifications: auto-open target submission
  React.useEffect(() => {
    if (!searchParams) return
    const targetId = searchParams.get('id')
    if (targetId) {
      const match = submissions.find((s) => s.id === targetId)
      if (match) {
        setSelectedSubmission(match)
      }
    }
  }, [searchParams, submissions])

  const handleSendAttachRequest = async () => {
    if (!selectedSubmission) return
    if (selectedMissingDocs.length === 0) {
      setErrorMessage('Please select at least one document to request from the agent.')
      return
    }

    try {
      setAttachRequestSending(true)
      setErrorMessage(null)

      const res = await fetch(`/api/admin/submissions/${selectedSubmission.id}/request-docs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missingDocs: selectedMissingDocs,
          instructions: attachRequestInstructions.trim() || undefined,
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch attach request')

      setSuccessToast(data.message || 'Attach request sent to agent via email & portal.')

      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === selectedSubmission.id
            ? {
                ...s,
                submissionStatus: 'CHANGES_REQUESTED',
                adminFeedbackNotes: data.adminFeedbackNotes || s.adminFeedbackNotes,
              }
            : s
        )
      )

      setSelectedSubmission((prev) =>
        prev
          ? {
              ...prev,
              submissionStatus: 'CHANGES_REQUESTED',
              adminFeedbackNotes: data.adminFeedbackNotes || prev.adminFeedbackNotes,
            }
          : null
      )
    } catch (err: any) {
      setErrorMessage(err.message || 'Error dispatching attach request')
    } finally {
      setAttachRequestSending(false)
    }
  }

  const handleApprove = async (submission: PropertySubmissionItem) => {
    try {
      setActionInProgress('APPROVE')
      setErrorMessage(null)

      const agentPctVal = approvalAgentCommissionPct.trim() !== '' ? Number(approvalAgentCommissionPct) : null
      const apexPctVal = approvalApexCommissionPct.trim() !== '' ? Number(approvalApexCommissionPct) : null
      if ((agentPctVal !== null && agentPctVal < 0) || (apexPctVal !== null && apexPctVal < 0)) {
        throw new Error('Commission percentages must be zero or positive numbers.')
      }
      if ((agentPctVal ?? 0) + (apexPctVal ?? 0) >= 100) {
        throw new Error('Combined Agent Commission % and Company Commission % must be less than 100%.')
      }

      const res = await fetch(`/api/admin/submissions/${submission.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPROVE',
          agentCommissionPct: agentPctVal,
          apexCommissionPct: apexPctVal,
          commissionRatePerSqft: approvalRatePerSqft.trim() !== '' ? Number(approvalRatePerSqft) : null,
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to approve submission')

      const updatedFields = {
        submissionStatus: 'APPROVED' as const,
        isPublished: true,
        isPubliclyVisible: true,
        adminFeedbackNotes: null,
        agentCommissionPct: data.property?.agentCommissionPct ?? submission.agentCommissionPct,
        apexCommissionPct: data.property?.apexCommissionPct ?? submission.apexCommissionPct,
        commissionRatePerSqft: data.property?.commissionRatePerSqft ?? submission.commissionRatePerSqft,
        askingPriceNumeric: data.property?.askingPriceNumeric ?? submission.askingPriceNumeric,
        price: data.property?.price ?? submission.price,
      }

      setSubmissions((prev) =>
        prev.map((s) => (s.id === submission.id ? { ...s, ...updatedFields } : s))
      )

      if (selectedSubmission?.id === submission.id) {
        setSelectedSubmission((prev) => (prev ? { ...prev, ...updatedFields } : null))
      }

      setSuccessToast(`Property "${submission.title}" verified, commissions saved, and published live.`)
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
    <div className="p-4 sm:p-8 space-y-8 max-w-7xl mx-auto text-[#0B1320]">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#0B1320]/10 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <FileCheck className="w-6 h-6 text-[#0B1320]/70" />
            <h1 className="text-2xl sm:text-3xl font-serif tracking-tight text-[#0B1320]">
              Agent Property Submissions
            </h1>
          </div>
          <p className="text-sm text-[#0B1320]/60 mt-1">
            Audit confidential title deeds, inspect financial commission splits, and publish live listings.
          </p>
        </div>

        {/* Global Summary Badges */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white border border-[#0B1320]/15 rounded-lg px-4 py-2 shadow-sm">
            <span className="text-[11px] font-mono text-[#0B1320]/60 uppercase tracking-wider block">
              Pending Review
            </span>
            <span className="text-lg font-mono font-bold text-amber-700">{pendingCount}</span>
          </div>
          <div className="bg-white border border-[#0B1320]/15 rounded-lg px-4 py-2 shadow-sm">
            <span className="text-[11px] font-mono text-[#0B1320]/60 uppercase tracking-wider block">
              Edit Requests
            </span>
            <span className="text-lg font-mono font-bold text-amber-900">{editRequestedCount}</span>
          </div>
          <div className="bg-white border border-[#0B1320]/15 rounded-lg px-4 py-2 shadow-sm">
            <span className="text-[11px] font-mono text-[#0B1320]/60 uppercase tracking-wider block">
              Changes Requested
            </span>
            <span className="text-lg font-mono font-bold text-sky-700">{changesCount}</span>
          </div>
          <div className="bg-white border border-[#0B1320]/15 rounded-lg px-4 py-2 shadow-sm">
            <span className="text-[11px] font-mono text-[#0B1320]/60 uppercase tracking-wider block">
              Approved Live
            </span>
            <span className="text-lg font-mono font-bold text-emerald-700">{approvedCount}</span>
          </div>
        </div>
      </div>

      {/* Success Notification */}
      {successToast && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-3 rounded-lg text-sm flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white p-1 rounded-lg border border-[#0B1320]/15 shadow-sm w-full sm:w-auto">
          {[
            { label: 'Pending Review', value: 'PENDING_REVIEW', count: pendingCount },
            { label: 'Edit Requested by Agent', value: 'EDIT_REQUESTED', count: editRequestedCount },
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
                  ? 'bg-[#0B1320] text-white font-semibold shadow-sm'
                  : 'text-[#0B1320]/70 hover:text-[#0B1320] hover:bg-black/5'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  statusFilter === tab.value ? 'bg-white/20 text-white' : 'bg-slate-100 text-[#0B1320]/70'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#0B1320]/40" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search property or agent..."
            className="w-full bg-white border border-[#0B1320]/15 rounded-lg pl-9 pr-3 py-2 text-xs text-[#0B1320] placeholder-[#0B1320]/40 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#0B1320]/20"
          />
        </div>
      </div>

      {/* Submissions Table */}
      <div className="bg-white border border-[#0B1320]/15 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[#0B1320]/10 text-[#0B1320]/70 uppercase tracking-wider text-[11px] font-mono">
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
            <tbody className="divide-y divide-[#0B1320]/10">
              {filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#0B1320]/40">
                    No submissions found in this status category.
                  </td>
                </tr>
              ) : (
                filteredSubmissions.map((sub) => {
                  const coverImage = sub.images.find((img) => img.isCover) || sub.images[0]

                  return (
                    <tr
                      key={sub.id}
                      className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                      onClick={() => setSelectedSubmission(sub)}
                    >
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-lg bg-slate-100 border border-[#0B1320]/10 overflow-hidden flex-shrink-0 relative">
                            {coverImage ? (
                              <Image
                                src={coverImage.url}
                                alt={sub.title}
                                fill
                                className="object-cover"
                              />
                            ) : (
                              <Building className="w-5 h-5 text-slate-400 absolute inset-0 m-auto" />
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-[#0B1320] group-hover:underline line-clamp-1">
                              {sub.title}
                            </div>
                            <div className="text-[11px] text-[#0B1320]/60 mt-0.5">
                              {sub.city || 'Dubai'} | {sub.bedrooms} Bed | {sub.bathrooms} Bath
                              {sub.areaSqFt ? ` | ${sub.areaSqFt.toLocaleString()} sq.ft` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        {sub.agent ? (
                          <div>
                            <div className="font-mono text-[11px] text-sky-800 font-semibold">
                              {sub.agent.agentCode}
                            </div>
                            <div className="text-[#0B1320] font-medium">{sub.agent.name}</div>
                            <div className="text-[10px] text-[#0B1320]/60">{sub.agent.phone}</div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Direct / Internal</span>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-700">
                          {sub.mandateType}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-[#0B1320]">
                        {formatCurrency(sub.ownerExpectedPrice, sub.askingCurrency)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono font-bold text-[#0B1320]">
                        {formatCurrency(sub.askingPriceNumeric, sub.askingCurrency)}
                      </td>
                      <td className="py-4 px-4 text-center">
                        {sub.submissionStatus === 'PENDING_REVIEW' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-300">
                            <Clock className="w-3 h-3 text-amber-600" />
                            Pending Review
                          </span>
                        )}
                        {sub.submissionStatus === 'EDIT_REQUESTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-900 border border-amber-400">
                            <Clock className="w-3 h-3 text-amber-700" />
                            Edit Requested by Agent
                          </span>
                        )}
                        {sub.submissionStatus === 'CHANGES_REQUESTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-800 border border-sky-300">
                            <AlertCircle className="w-3 h-3 text-sky-600" />
                            Changes Requested
                          </span>
                        )}
                        {sub.submissionStatus === 'APPROVED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Approved Live
                          </span>
                        )}
                        {sub.submissionStatus === 'REJECTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-300">
                            <XCircle className="w-3 h-3 text-rose-600" />
                            Rejected
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => setSelectedSubmission(sub)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-[#0B1320]/20 hover:bg-[#0B1320] hover:text-white text-[#0B1320] text-[11px] font-medium transition shadow-sm inline-flex items-center gap-1"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto p-6 md:p-8 space-y-6 text-[#0B1320] shadow-2xl relative">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-[#0B1320] border border-slate-300 font-semibold">
                    {selectedSubmission.mandateType} MANDATE
                  </span>
                  <span className="text-xs text-slate-500">
                    Submitted {new Date(selectedSubmission.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <h2 className="text-xl md:text-2xl font-serif text-[#0B1320] mt-1">
                  {selectedSubmission.title}
                </h2>
                <p className="text-xs text-slate-500">{selectedSubmission.locationAddress || selectedSubmission.city}</p>
              </div>

              <button
                onClick={() => setSelectedSubmission(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-[#0B1320]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error in modal */}
            {errorMessage && (
              <div className="bg-rose-50 border border-rose-300 text-rose-900 px-4 py-2.5 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Agent Requested Edit Notes */}
            {selectedSubmission.agentEditNotes && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs shadow-xs">
                <div className="font-semibold text-amber-900 flex items-center gap-1.5 mb-1 font-mono">
                  <Edit3 className="w-4 h-4 text-amber-700" />
                  Edit Requested by Agent:
                </div>
                <p className="text-amber-950 font-medium leading-relaxed bg-white/70 p-2.5 rounded-lg border border-amber-200 font-sans">
                  {selectedSubmission.agentEditNotes}
                </p>
                <p className="text-[10px] text-amber-800 mt-1.5">
                  Click &quot;Edit &amp; Publish Project (Curate in CMS)&quot; below to adjust pricing, specifications, or media before approving.
                </p>
              </div>
            )}

            {/* Current Admin Feedback note if any */}
            {selectedSubmission.adminFeedbackNotes && (
              <div className="p-4 rounded-xl bg-sky-50 border border-sky-300 text-sky-900 text-xs">
                <div className="font-semibold text-sky-800 flex items-center gap-1.5 mb-1 font-mono">
                  <AlertCircle className="w-4 h-4 text-sky-600" />
                  Administrator Feedback on Record:
                </div>
                <p className="text-slate-800 italic">{selectedSubmission.adminFeedbackNotes}</p>
              </div>
            )}

            {/* Grid 2-cols: Media & Docs on Left, Financials & Audit on Right */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column: Media & Legal Title Deeds */}
              <div className="space-y-4">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#0B1320] font-bold flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#0B1320]/70" />
                  Media & Asset Inspection
                </h3>

                {/* Video Tour Inspection (Desktop & Mobile) */}
                <div className="space-y-2">
                  <div className="text-[11px] text-slate-500 font-mono">
                    Video Presentations ({[selectedSubmission.videoTourUrl, selectedSubmission.mainVideoMobileUrl].filter(Boolean).length} attached)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Desktop Horizontal Video */}
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500 mb-1 flex items-center justify-between font-mono">
                        <span className="flex items-center gap-1.5 text-slate-700 font-semibold">
                          <Video className="w-3.5 h-3.5 text-sky-700" />
                          Horizontal / Desktop
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">16:9</span>
                      </div>
                      {selectedSubmission.videoTourUrl ? (
                        <a
                          href={selectedSubmission.videoTourUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-sky-700 hover:underline flex items-center gap-1 break-all mt-1"
                        >
                          <span className="truncate">{selectedSubmission.videoTourUrl}</span>
                          <ExternalLink className="w-3 h-3 flex-shrink-0" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-400 block mt-1">Not provided</span>
                      )}
                    </div>

                    {/* Mobile Vertical Video */}
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500 mb-1 flex items-center justify-between font-mono">
                        <span className="flex items-center gap-1.5 text-slate-700 font-semibold">
                          <Video className="w-3.5 h-3.5 text-indigo-700" />
                          Vertical / Mobile Reel
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">9:16</span>
                      </div>
                      {selectedSubmission.mainVideoMobileUrl ? (
                        <a
                          href={selectedSubmission.mainVideoMobileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-sky-700 hover:underline flex items-center gap-1 break-all mt-1"
                        >
                          <span className="truncate">{selectedSubmission.mainVideoMobileUrl}</span>
                          <ExternalLink className="w-3 h-3 flex-shrink-0" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-400 block mt-1">Not provided</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Photos Gallery */}
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-500 font-mono">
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
                          className="aspect-video relative rounded-lg border border-slate-200 overflow-hidden group block shadow-sm"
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
                    <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-center text-xs text-slate-500 font-mono">
                      No photos uploaded.
                    </div>
                  )}
                </div>

                {/* Confidential Title Deeds & Legal Mandate */}
                <div className="space-y-1.5 pt-2">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-[#0B1320] font-bold flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-[#0B1320]/70" />
                    Confidential Legal Documents
                  </h4>
                  {selectedSubmission.confidentialDocs.length > 0 ? (
                    <div className="space-y-2">
                      {selectedSubmission.confidentialDocs.map((doc: any, i: number) => (
                        <div
                          key={i}
                          className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-[#0B1320]/70" />
                            <div>
                              <div className="text-xs font-medium text-[#0B1320]">
                                {doc.title || doc.name || `Document ${i + 1}`}
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono">{doc.type || 'Legal Deed / Mandate'}</div>
                            </div>
                          </div>
                          {doc.url && (
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded bg-white border border-slate-300 text-[#0B1320] hover:bg-slate-100 text-[10px] font-mono flex items-center gap-1 shadow-sm"
                            >
                              View <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500 font-mono">
                      No confidential title deed documents attached.
                    </div>
                  )}

                  {/* Comprehensive 4-Category Legal Documents Audit */}
                  <div className="space-y-3 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-mono uppercase tracking-wider text-[#0B1320] font-bold flex items-center gap-1.5">
                        <FileCheck className="w-4 h-4 text-[#0B1320]/70" />
                        Document Compliance Checklist
                      </h4>
                      <span className="text-[10px] font-mono text-slate-500">
                        {
                          STANDARD_DOC_CATEGORIES.filter((c) =>
                            isCategoryAttached(c.key, selectedSubmission.confidentialDocs)
                          ).length
                        }{' '}
                        of 4 Present
                      </span>
                    </div>

                    <div className="space-y-2">
                      {STANDARD_DOC_CATEGORIES.map((cat) => {
                        const attached = isCategoryAttached(cat.key, selectedSubmission.confidentialDocs)
                        const isSelected = selectedMissingDocs.includes(cat.label)

                        return (
                          <div
                            key={cat.key}
                            className={`p-3 rounded-xl border transition ${
                              attached
                                ? 'bg-emerald-50/50 border-emerald-200'
                                : 'bg-amber-50/50 border-amber-200'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-2.5 min-w-0">
                                {!attached ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedMissingDocs((prev) =>
                                        isSelected
                                          ? prev.filter((d) => d !== cat.label)
                                          : [...prev, cat.label]
                                      )
                                    }}
                                    className="mt-0.5 text-amber-900 hover:text-black transition shrink-0 cursor-pointer"
                                    title="Toggle selection for Attach Request"
                                  >
                                    {isSelected ? (
                                      <CheckSquare className="w-4 h-4 text-amber-800" />
                                    ) : (
                                      <Square className="w-4 h-4 text-slate-400" />
                                    )}
                                  </button>
                                ) : (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-[#0B1320] flex items-center gap-1.5 flex-wrap">
                                    <span>{cat.shortName}</span>
                                    {cat.isMandatory ? (
                                      <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-slate-100 text-[#0B1320] border border-slate-300">
                                        Mandatory
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                                        Conditional
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">
                                    {cat.label}
                                  </div>
                                </div>
                              </div>

                              <span
                                className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold shrink-0 ${
                                  attached
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-amber-100 text-amber-800 border border-amber-300'
                                }`}
                              >
                                {attached ? 'Attached' : 'Missing'}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    {/* Attach Request Action Box */}
                    <div className="p-4 rounded-xl bg-white border border-[#0B1320]/15 space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-semibold text-[#0B1320] flex items-center gap-1.5">
                          <Send className="w-3.5 h-3.5 text-amber-800" />
                          <span>Dispatch Attach Request to Agent</span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500">
                          {selectedMissingDocs.length} selected
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Select missing documents above and click Attach Request. The agent will receive an official compliance email and an internal notification with a direct link to upload missing files.
                      </p>

                      <div>
                        <input
                          type="text"
                          value={attachRequestInstructions}
                          onChange={(e) => setAttachRequestInstructions(e.target.value)}
                          placeholder="Optional note: e.g. Please upload the stamped land registry title deed and owner Emirates ID copy."
                          className="w-full bg-white text-[#0B1320] placeholder-[#0B1320]/40 border border-[#0B1320]/20 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleSendAttachRequest}
                        disabled={attachRequestSending || selectedMissingDocs.length === 0}
                        className="w-full py-2.5 px-4 rounded-lg bg-amber-800 hover:bg-amber-900 text-white font-medium text-xs transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {attachRequestSending
                            ? 'Dispatching Request...'
                            : `Send Attach Request (${selectedMissingDocs.length} document${
                                selectedMissingDocs.length === 1 ? '' : 's'
                              })`}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Agent Profile & Financial Audit */}
              <div className="space-y-4">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#0B1320] font-bold flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-[#0B1320]/70" />
                  Financial Calculation Audit
                </h3>

                {/* Financial Summary & Commission Assignment Box */}
                {(() => {
                  const ownerNet = selectedSubmission.ownerExpectedPrice ?? 0
                  const aPct = approvalAgentCommissionPct.trim() !== '' ? Number(approvalAgentCommissionPct) : 0
                  const cPct = approvalApexCommissionPct.trim() !== '' ? Number(approvalApexCommissionPct) : 0
                  const hasAnyPct =
                    approvalAgentCommissionPct.trim() !== '' || approvalApexCommissionPct.trim() !== ''
                  let preview: ReturnType<typeof calculateListingFinancials> | null = null
                  if (ownerNet > 0 && aPct >= 0 && cPct >= 0 && aPct + cPct < 100) {
                    preview = calculateListingFinancials(
                      ownerNet,
                      aPct,
                      cPct,
                      selectedSubmission.askingCurrency || 'AED'
                    )
                  }

                  return (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-300 space-y-3 font-mono">
                      <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200">
                        <span className="text-slate-600">Owner Net Expectation:</span>
                        <span className="text-sm font-semibold text-[#0B1320]">
                          {formatCurrency(selectedSubmission.ownerExpectedPrice, selectedSubmission.askingCurrency)}
                        </span>
                      </div>

                      <div className="space-y-2 pb-2 border-b border-slate-200">
                        <div className="text-[10px] uppercase tracking-wider text-amber-800 font-semibold font-sans">
                          Set Commissions (Admin Verification)
                        </div>
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="text-slate-700 font-medium">Agent Commission (%):</span>
                          <input
                            type="number"
                            min="0"
                            max="99"
                            step="0.1"
                            placeholder="e.g. 2.0"
                            value={approvalAgentCommissionPct}
                            onChange={(e) => setApprovalAgentCommissionPct(e.target.value)}
                            className="w-28 bg-white border border-emerald-400 rounded-lg px-2.5 py-1 text-right font-mono font-bold text-[#0B1320]"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="text-slate-700 font-medium">Company / Apex Commission (%):</span>
                          <input
                            type="number"
                            min="0"
                            max="99"
                            step="0.1"
                            placeholder="e.g. 2.0"
                            value={approvalApexCommissionPct}
                            onChange={(e) => setApprovalApexCommissionPct(e.target.value)}
                            className="w-28 bg-white border border-sky-400 rounded-lg px-2.5 py-1 text-right font-mono font-bold text-[#0B1320]"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="text-slate-500">Rate / sqft (optional, {selectedSubmission.askingCurrency}):</span>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            placeholder="Optional"
                            value={approvalRatePerSqft}
                            onChange={(e) => setApprovalRatePerSqft(e.target.value)}
                            className="w-28 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-right font-mono text-[#0B1320]"
                          />
                        </div>
                      </div>

                      {preview && hasAnyPct && (
                        <div className="space-y-1.5 text-xs pb-2 border-b border-slate-200">
                          <div className="flex items-center justify-between">
                            <span className="text-emerald-800">Agent Payout ({aPct}%):</span>
                            <span className="font-semibold text-emerald-800">
                              {formatCurrency(preview.agentPayout, selectedSubmission.askingCurrency)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-sky-800">Company Payout ({cPct}%):</span>
                            <span className="font-semibold text-sky-800">
                              {formatCurrency(preview.apexPayout, selectedSubmission.askingCurrency)}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-xs pt-1 font-bold">
                        <span className="text-[#0B1320] uppercase tracking-wider">
                          Public Listing Price:
                        </span>
                        <span className="text-base text-[#0B1320]">
                          {preview && hasAnyPct
                            ? formatCurrency(preview.publicListingPrice, selectedSubmission.askingCurrency)
                            : formatCurrency(selectedSubmission.askingPriceNumeric, selectedSubmission.askingCurrency)}
                        </span>
                      </div>
                      {preview && hasAnyPct && (
                        <div className="text-[10px] text-slate-500 font-sans">
                          Formula: Owner Net / (1 - (Agent% + Company%)) — updates live listing price on approval.
                        </div>
                      )}
                    </div>
                  )
                })()}

                {/* Submitting Agent Info */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="text-[11px] font-mono text-[#0B1320] font-bold uppercase tracking-wider mb-1">
                    Agent Verification Dossier
                  </div>
                  {selectedSubmission.agent ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 font-mono">Code:</span>
                        <span className="font-mono font-bold text-sky-800">{selectedSubmission.agent.agentCode}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Name:</span>
                        <span className="font-medium text-[#0B1320]">{selectedSubmission.agent.name}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Agency:</span>
                        <span className="text-slate-800">{selectedSubmission.agent.agencyName || 'Independent'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Status:</span>
                        <span className="font-mono text-emerald-700 font-semibold">{selectedSubmission.agent.verificationStatus}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-400 font-mono">No agent linked.</div>
                  )}
                </div>

                {/* Review Action Buttons */}
                <div className="pt-4 border-t border-slate-200 space-y-2">
                  <div className="text-[11px] uppercase tracking-wider text-slate-500 font-mono mb-2">
                    Administrative Action
                  </div>

                  {/* Primary Action: Edit & Publish Project */}
                  <Link
                    href={`/admin/properties/${selectedSubmission.id}?from=submission`}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#0B1320] hover:bg-[#0B1320]/90 text-white font-medium text-xs transition flex items-center justify-center gap-2 shadow-sm"
                  >
                    <Edit3 className="w-4 h-4 text-sky-400" />
                    <span>Edit & Publish Project (Curate in CMS)</span>
                  </Link>

                  {selectedSubmission.submissionStatus !== 'APPROVED' && (
                    <button
                      onClick={() => handleApprove(selectedSubmission)}
                      disabled={Boolean(actionInProgress)}
                      className="w-full py-2 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-medium text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      {actionInProgress === 'APPROVE' ? 'Publishing...' : 'Quick Approve & Publish'}
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleOpenActionModal(selectedSubmission, 'REQUEST_CHANGES')}
                      disabled={Boolean(actionInProgress)}
                      className="py-2 px-3 rounded-lg bg-white border border-sky-500 text-sky-700 hover:bg-sky-50 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      Request Changes
                    </button>
                    <button
                      onClick={() => handleOpenActionModal(selectedSubmission, 'REJECT')}
                      disabled={Boolean(actionInProgress)}
                      className="py-2 px-3 rounded-lg bg-white border border-rose-500 text-rose-700 hover:bg-rose-50 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 shadow-sm"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 space-y-4 text-[#0B1320] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-serif text-[#0B1320]">
                {reviewAction === 'REQUEST_CHANGES'
                  ? 'Request Revisions from Agent'
                  : 'Reject Property Submission'}
              </h3>
              <button
                onClick={() => setFeedbackModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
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
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-[#0B1320] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B1320]/20"
            />

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setFeedbackModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitFeedback}
                disabled={Boolean(actionInProgress)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors ${
                  reviewAction === 'REQUEST_CHANGES'
                    ? 'bg-sky-700 hover:bg-sky-800'
                    : 'bg-rose-700 hover:bg-rose-800'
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
