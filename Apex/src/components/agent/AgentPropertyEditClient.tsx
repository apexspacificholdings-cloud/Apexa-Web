'use client'

import React, { useState, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  FileCheck,
  UploadCloud,
  Check,
  ExternalLink,
  AlertCircle,
  Clock,
  Shield,
  FileText,
  RefreshCw,
  Send,
  Building,
} from 'lucide-react'

interface DocumentItem {
  title: string
  documentType: string
  url: string
  filename?: string
  isMandatory?: boolean
}

interface AgentPropertyEditClientProps {
  property: {
    id: string
    name: string
    cityName?: string | null
    submissionStatus: string
    adminFeedbackNotes?: string | null
    confidentialDocs?: any
    askingCurrency?: string | null
    askingPriceNumeric?: number | null
  }
}

const CATEGORIES = [
  {
    type: 'PROPERTY_OWNERSHIP_PROOF',
    num: '01',
    title: 'Property Ownership Document',
    description: 'Title deed, land registry deed, or purchase agreement verifying ownership.',
    isMandatory: true,
  },
  {
    type: 'PROPERTY_OWNER_ID',
    num: '02',
    title: 'Property Owner ID',
    description: "Owner's national identity card, Emirates ID, or passport copy.",
    isMandatory: true,
  },
  {
    type: 'MARKETING_AUTHORISATION',
    num: '03',
    title: 'Marketing Authorisation Agreement',
    description: 'Signed agreement authorizing Apex Pacific Holdings to market this residence.',
    isMandatory: true,
  },
  {
    type: 'REPRESENTATIVE_AUTHORISATION',
    num: '04',
    title: 'Representative Authorisation (Power of Attorney)',
    description: 'Power of attorney or company board resolution, if applicable.',
    isMandatory: false,
  },
]

export default function AgentPropertyEditClient({ property }: AgentPropertyEditClientProps) {
  const router = useRouter()

  // Parse existing confidential documents
  const initialDocs: DocumentItem[] = Array.isArray(property.confidentialDocs)
    ? property.confidentialDocs
    : typeof property.confidentialDocs === 'string'
    ? (() => {
        try {
          return JSON.parse(property.confidentialDocs)
        } catch {
          return []
        }
      })()
    : []

  const [docs, setDocs] = useState<DocumentItem[]>(initialDocs)
  const [agentNote, setAgentNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [uploadingCategory, setUploadingCategory] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({})

  const getDocForCategory = (type: string): DocumentItem | undefined => {
    return docs.find(
      (d) =>
        d.documentType === type ||
        d.title?.toLowerCase().includes(type.toLowerCase().replace(/_/g, ' '))
    )
  }

  async function handleFileUpload(file: File, catType: string, catTitle: string, isMandatory: boolean) {
    setUploadingCategory(catType)
    setErrorMessage(null)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('category', 'document')

      const res = await fetch('/api/agent/properties/upload', {
        method: 'POST',
        body: formData,
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to upload document file.')
      }

      const newDoc: DocumentItem = {
        title: catTitle,
        documentType: catType,
        url: data.url,
        filename: data.originalFilename || file.name,
        isMandatory,
      }

      setDocs((prev) => {
        const filtered = prev.filter((d) => d.documentType !== catType)
        return [...filtered, newDoc]
      })
    } catch (err: any) {
      setErrorMessage(err.message || 'Error uploading document.')
    } finally {
      setUploadingCategory(null)
      if (inputRefs.current[catType]) {
        inputRefs.current[catType]!.value = ''
      }
    }
  }

  function handleRemoveDoc(catType: string) {
    setDocs((prev) => prev.filter((d) => d.documentType !== catType))
  }

  async function handleSubmitRevisedDocs(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setErrorMessage(null)

    try {
      const res = await fetch(`/api/agent/properties/${property.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confidentialDocs: docs,
          submitForReview: true,
          agentNote: agentNote.trim() || undefined,
        }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit updated documents.')
      }

      setSuccessMessage(data.message || 'Documents attached and listing queued for review.')
      setTimeout(() => {
        router.push('/agent/properties')
        router.refresh()
      }, 1500)
    } catch (err: any) {
      setErrorMessage(err.message || 'Error submitting revised documents.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Breadcrumb & Return */}
      <div className="flex items-center justify-between">
        <Link
          href="/agent/properties"
          className="inline-flex items-center gap-1.5 text-xs text-[#0B1320]/60 hover:text-[#0B1320] transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to My Listings</span>
        </Link>
        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300 font-semibold uppercase">
          {property.submissionStatus.replace(/_/g, ' ')}
        </span>
      </div>

      {/* Property Overview Header */}
      <div className="bg-white border border-[#0B1320]/10 rounded-2xl p-6 sm:p-8 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#0B1320]/10 pb-4">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#0B1320]/50 block">
              Document Compliance Audit
            </span>
            <h1 className="text-xl sm:text-2xl font-serif text-[#0B1320] font-semibold mt-0.5">
              {property.name}
            </h1>
          </div>
          {property.cityName && (
            <span className="text-xs font-mono px-3 py-1 rounded bg-slate-100 text-[#0B1320] border border-slate-200 self-start sm:self-auto">
              {property.cityName}
            </span>
          )}
        </div>

        {/* Admin Feedback Notes Banner */}
        {property.adminFeedbackNotes && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-700" />
              <span>Compliance Administrator Request</span>
            </div>
            <p className="text-xs text-amber-900/90 leading-relaxed font-mono">
              {property.adminFeedbackNotes}
            </p>
          </div>
        )}

        <p className="text-xs text-[#0B1320]/60 leading-relaxed">
          Upload or update the required verification papers below. Files are encrypted and stored in secure Cloudflare R2 storage for compliance audit only.
        </p>
      </div>

      {/* Alert Messages */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* 4 Document Categories */}
      <form onSubmit={handleSubmitRevisedDocs} className="space-y-4">
        {CATEGORIES.map((cat) => {
          const doc = getDocForCategory(cat.type)
          const isUploading = uploadingCategory === cat.type

          return (
            <div
              key={cat.type}
              className="bg-white border border-[#0B1320]/15 rounded-2xl p-5 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-[#0B1320]/50">{cat.num}</span>
                <span
                  className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-semibold ${
                    doc
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : cat.isMandatory
                      ? 'bg-amber-50 text-amber-800 border border-amber-300'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                >
                  {doc ? 'Attached' : cat.isMandatory ? 'Required' : 'Conditional'}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#0B1320]">{cat.title}</h3>
                <p className="text-xs text-[#0B1320]/60 mt-0.5">{cat.description}</p>
              </div>

              {doc ? (
                <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 truncate min-w-0 pr-3">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-medium text-emerald-900 truncate">
                      {doc.filename || cat.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 font-mono text-[11px] flex items-center gap-1 shadow-xs"
                    >
                      View <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemoveDoc(cat.type)}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px]"
                    >
                      Replace
                    </button>
                  </div>
                </div>
              ) : isUploading ? (
                <div className="py-6 text-center space-y-1.5 bg-slate-50 rounded-xl border border-dashed border-[#0B1320]/20">
                  <RefreshCw className="w-5 h-5 animate-spin text-sky-700 mx-auto" />
                  <p className="text-xs text-[#0B1320]/60">Uploading to encrypted R2 storage...</p>
                </div>
              ) : (
                <div>
                  <input
                    type="file"
                    ref={(el) => {
                      inputRefs.current[cat.type] = el
                    }}
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) handleFileUpload(file, cat.type, cat.title, cat.isMandatory)
                    }}
                  />
                  <div
                    onClick={() => inputRefs.current[cat.type]?.click()}
                    className="border-2 border-dashed border-[#0B1320]/20 hover:border-[#0B1320] rounded-xl p-5 text-center cursor-pointer transition bg-slate-50/50 hover:bg-slate-50 space-y-1.5"
                  >
                    <UploadCloud className="w-6 h-6 text-[#0B1320]/50 mx-auto" />
                    <div className="text-xs font-semibold text-[#0B1320]">
                      Click to Upload {cat.title}
                    </div>
                    <div className="text-[10px] text-[#0B1320]/50 font-mono">
                      PDF, JPG, PNG (up to 25MB)
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {/* Optional Agent Revision Note */}
        <div className="bg-white border border-[#0B1320]/15 rounded-2xl p-5 shadow-xs space-y-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#0B1320]/70">
            Notes to Compliance Desk (Optional)
          </label>
          <textarea
            rows={3}
            value={agentNote}
            onChange={(e) => setAgentNote(e.target.value)}
            placeholder="E.g. Attached the stamped Land Registry Deed and the owner's updated passport copy as requested."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#0B1320]/20 bg-white text-[#0B1320] placeholder-[#0B1320]/40 text-xs focus:ring-2 focus:ring-[#0B1320]/20 focus:outline-none"
          />
        </div>

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting || Boolean(uploadingCategory)}
            className="w-full py-3.5 px-6 rounded-xl bg-[#0B1320] hover:bg-[#0B1320]/90 text-white font-semibold text-xs uppercase tracking-wider transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Submitting Revised Documents...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Submit Documents to Compliance for Re-Review</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
