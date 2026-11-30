'use client'

import React, { useState, useRef } from 'react'
import Link from 'next/link'
import {
  FileText,
  ShieldCheck,
  UploadCloud,
  ExternalLink,
  PlusCircle,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Lock,
  Building,
  ArrowRight,
  X,
  FileCheck,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'

export interface SupplementaryDoc {
  id: string
  title: string
  category: string
  documentUrl: string
  uploadedAt: string
}

interface AgentDocumentsClientProps {
  agent: {
    id: string
    agentCode: string
    name: string
    email?: string
    phone?: string
    avatarUrl?: string | null
    photoUrl?: string | null
    agencyName?: string | null
    verificationStatus: string
    govtIdDocUrl?: string | null
    licenseDocUrl?: string | null
    govtIdUrl?: string | null
    licenseUrl?: string | null
  }
  initialSupplementaryDocs: SupplementaryDoc[]
}

export default function AgentDocumentsClient({
  agent,
  initialSupplementaryDocs,
}: AgentDocumentsClientProps) {
  const [govtIdUrl, setGovtIdUrl] = useState(agent.govtIdUrl || agent.govtIdDocUrl || '')
  const [licenseUrl, setLicenseUrl] = useState(agent.licenseUrl || agent.licenseDocUrl || '')
  const [supplementaryDocs, setSupplementaryDocs] = useState<SupplementaryDoc[]>(initialSupplementaryDocs)

  // Replace KYC Modal State
  const [replaceKycModal, setReplaceKycModal] = useState<'govtId' | 'license' | null>(null)
  const [replaceKycUrl, setReplaceKycUrl] = useState('')
  const [replacingKyc, setReplacingKyc] = useState(false)
  const [replaceKycError, setReplaceKycError] = useState<string | null>(null)
  const [replaceKycSuccess, setReplaceKycSuccess] = useState<string | null>(null)

  // Add Supplementary Doc State
  const [showAddModal, setShowAddModal] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState('Commercial Licensing')
  const [newDocUrl, setNewDocUrl] = useState('')
  const [addingDoc, setAddingDoc] = useState(false)
  const [addDocError, setAddDocError] = useState<string | null>(null)

  // File Upload State
  const [uploadingFile, setUploadingFile] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const supplementaryFileInputRef = useRef<HTMLInputElement>(null)

  // File upload to Cloudflare R2
  async function handleFileUpload(file: File, target: 'replaceKyc' | 'supplementary') {
    setUploadingFile(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (res.ok && data.url) {
        if (target === 'replaceKyc') {
          setReplaceKycUrl(data.url)
        } else {
          setNewDocUrl(data.url)
        }
      } else {
        alert(data.error || 'Upload failed. You may enter a secure document URL manually.')
      }
    } catch (e) {
      console.error('File upload failed', e)
      alert('Upload failed. You may enter a secure document URL manually.')
    } finally {
      setUploadingFile(false)
    }
  }

  async function handleReplaceKycSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!replaceKycModal) return
    if (!replaceKycUrl.trim()) {
      setReplaceKycError('Please provide a valid document URL or upload a file. Removal without replacement is prohibited.')
      return
    }

    setReplacingKyc(true)
    setReplaceKycError(null)

    try {
      const res = await fetch('/api/agent/documents', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kycType: replaceKycModal,
          documentUrl: replaceKycUrl.trim(),
        }),
      })

      const data = await res.json()
      if (res.ok) {
        if (replaceKycModal === 'govtId') setGovtIdUrl(replaceKycUrl.trim())
        if (replaceKycModal === 'license') setLicenseUrl(replaceKycUrl.trim())
        setReplaceKycSuccess('Document updated and submitted for regulatory compliance.')
        setTimeout(() => {
          setReplaceKycModal(null)
          setReplaceKycUrl('')
          setReplaceKycSuccess(null)
        }, 1200)
      } else {
        setReplaceKycError(data.error || 'Failed to update KYC document')
      }
    } catch (err) {
      setReplaceKycError('An unexpected network error occurred.')
    } finally {
      setReplacingKyc(false)
    }
  }

  async function handleAddSupplementarySubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!newTitle.trim()) {
      setAddDocError('Please specify the document title or name.')
      return
    }
    if (!newDocUrl.trim()) {
      setAddDocError('Please upload the document file or specify a secure URL.')
      return
    }

    setAddingDoc(true)
    setAddDocError(null)

    try {
      const res = await fetch('/api/agent/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          category: newCategory,
          documentUrl: newDocUrl.trim(),
        }),
      })

      const data = await res.json()
      if (res.ok && data.document) {
        setSupplementaryDocs((prev) => [...prev, data.document])
        setShowAddModal(false)
        setNewTitle('')
        setNewDocUrl('')
        setNewCategory('Commercial Licensing')
      } else {
        setAddDocError(data.error || 'Failed to save supplementary document')
      }
    } catch (err) {
      setAddDocError('An unexpected network error occurred.')
    } finally {
      setAddingDoc(false)
    }
  }

  return (
    <AgentLayoutShell agent={agent}>
      <div className="space-y-8 font-sans max-w-5xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#0B1320]/10">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck className="w-6 h-6 text-[#0B1320]/80" />
              <h1 className="text-2xl sm:text-3xl font-serif text-[#0B1320]">
                Compliance & Legal Dossier
              </h1>
            </div>
            <p className="text-xs text-[#0B1320]/60 mt-1">
              Broker regulatory credentials, identity verification, and requested compliance documents.
            </p>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Requested Document</span>
          </button>
        </div>

        {/* Section 1: Mandatory Broker KYC Credentials */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-serif font-semibold text-[#0B1320] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                Mandatory Regulatory Credentials
              </h2>
              <p className="text-xs text-[#0B1320]/50 mt-0.5">
                Required for active broker accreditation. In compliance with regulatory policy, existing records cannot be deleted without an active replacement.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Government ID Card */}
            <div className="p-5 bg-white rounded-xl border border-[#0B1320]/10 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[#0B1320]/5 text-[#0B1320]/80">
                      Category 01
                    </span>
                    <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Compliant
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#0B1320]">
                    Government National ID / Passport
                  </h3>
                  <p className="text-xs text-[#0B1320]/50">
                    Official biometric passport or Emirates ID document.
                  </p>
                </div>
                <Lock className="w-4 h-4 text-[#0B1320]/30 shrink-0 mt-1" />
              </div>

              <div className="pt-2 border-t border-[#0B1320]/5 flex items-center justify-between gap-2">
                {govtIdUrl ? (
                  <a
                    href={govtIdUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-[#0B1320] hover:underline flex items-center gap-1"
                  >
                    <span>View Filed Document</span>
                    <ExternalLink className="w-3 h-3 text-[#0B1320]/60" />
                  </a>
                ) : (
                  <span className="text-xs text-amber-800">Pending initial upload</span>
                )}

                <button
                  onClick={() => {
                    setReplaceKycModal('govtId')
                    setReplaceKycUrl('')
                    setReplaceKycError(null)
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#0B1320]/15 text-[#0B1320] text-xs font-medium hover:bg-[#0B1320]/5 transition flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Replace Document</span>
                </button>
              </div>
            </div>

            {/* Regulatory License Card */}
            <div className="p-5 bg-white rounded-xl border border-[#0B1320]/10 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[#0B1320]/5 text-[#0B1320]/80">
                      Category 02
                    </span>
                    <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Compliant
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#0B1320]">
                    Brokerage Regulatory License
                  </h3>
                  <p className="text-xs text-[#0B1320]/50">
                    Certified RERA broker card or regulatory operational permit.
                  </p>
                </div>
                <Lock className="w-4 h-4 text-[#0B1320]/30 shrink-0 mt-1" />
              </div>

              <div className="pt-2 border-t border-[#0B1320]/5 flex items-center justify-between gap-2">
                {licenseUrl ? (
                  <a
                    href={licenseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-[#0B1320] hover:underline flex items-center gap-1"
                  >
                    <span>View Filed License</span>
                    <ExternalLink className="w-3 h-3 text-[#0B1320]/60" />
                  </a>
                ) : (
                  <span className="text-xs text-amber-800">Pending initial upload</span>
                )}

                <button
                  onClick={() => {
                    setReplaceKycModal('license')
                    setReplaceKycUrl('')
                    setReplaceKycError(null)
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#0B1320]/15 text-[#0B1320] text-xs font-medium hover:bg-[#0B1320]/5 transition flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Replace License</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Supplementary Compliance Documents */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-serif font-semibold text-[#0B1320] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0B1320]/70" />
                Supplementary & Requested Legal Papers
              </h2>
              <p className="text-xs text-[#0B1320]/50 mt-0.5">
                Upload corporate trade licenses, tax registration certifications, or documents requested by Apex compliance advisory.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#0B1320]/10 shadow-sm overflow-hidden">
            {supplementaryDocs.length === 0 ? (
              <div className="py-12 text-center space-y-3 px-4">
                <FileText className="w-8 h-8 text-[#0B1320]/20 mx-auto" />
                <p className="text-xs text-[#0B1320]/50 max-w-sm mx-auto">
                  No supplementary corporate papers currently on file. If Apex administration requests additional certifications, click below to attach them.
                </p>
                <button
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Add First Document</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#0B1320]/5">
                {supplementaryDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#0B1320]/[0.01] transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                          {doc.category}
                        </span>
                        <h4 className="text-xs font-bold text-[#0B1320]">{doc.title}</h4>
                      </div>
                      <p className="text-[11px] text-[#0B1320]/50 font-mono">
                        Logged: {new Date(doc.uploadedAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <a
                        href={doc.documentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg border border-[#0B1320]/15 text-[#0B1320] text-xs font-medium hover:bg-[#0B1320]/5 transition flex items-center gap-1.5"
                      >
                        <span>View Document</span>
                        <ExternalLink className="w-3 h-3 text-[#0B1320]/50" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Section 3: Property Documents Governance Information */}
        <div className="p-5 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
          <h3 className="text-xs font-serif font-semibold text-[#0B1320] uppercase tracking-wider">
            Mandate Property Documentation Framework
          </h3>
          <p className="text-xs text-[#0B1320]/70 leading-relaxed">
            When submitting new luxury residences, each property dossier requires digital verification across 4 distinct categories:
            (1) Property Ownership Document / Title Deed, (2) Property Owner Identification, (3) Owner Marketing Authorisation, and (4) Additional Representative Authorisation (POA). You may inspect and manage property-specific documents directly inside the submission wizard or on each listing card.
          </p>
          <div className="pt-1">
            <Link
              href="/agent/properties"
              className="text-xs font-medium text-[#0B1320] hover:underline flex items-center gap-1"
            >
              <span>Manage Property Listings</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* MODAL 1: Replace Mandatory KYC */}
        {replaceKycModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-[#0B1320]/15 space-y-5">
              <div className="flex items-center justify-between border-b border-[#0B1320]/10 pb-3">
                <div className="flex items-center gap-2 text-[#0B1320]">
                  <RefreshCw className="w-5 h-5 text-sky-700" />
                  <h3 className="text-sm font-semibold">
                    {replaceKycModal === 'govtId' ? 'Replace Government National ID' : 'Replace Broker Regulatory License'}
                  </h3>
                </div>
                <button
                  onClick={() => setReplaceKycModal(null)}
                  className="text-[#0B1320]/40 hover:text-[#0B1320]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed">
                <strong>Policy Notice:</strong> Outright document deletion is blocked. Regulatory governance requires an active replacement file to maintain verified broker status.
              </div>

              {replaceKycError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{replaceKycError}</span>
                </div>
              )}

              {replaceKycSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{replaceKycSuccess}</span>
                </div>
              )}

              <form onSubmit={handleReplaceKycSubmit} className="space-y-4">
                {/* File Upload Box */}
                <div>
                  <label className="block text-xs font-medium text-[#0B1320] mb-1">
                    Upload Updated File (PDF, JPG, PNG)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) handleFileUpload(file, 'replaceKyc')
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingFile}
                    className="w-full py-4 border-2 border-dashed border-[#0B1320]/20 rounded-xl bg-slate-50 hover:bg-slate-100 transition flex flex-col items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UploadCloud className="w-5 h-5 text-[#0B1320]/50" />
                    <span className="text-xs font-medium text-[#0B1320]">
                      {uploadingFile ? 'Uploading to secure storage...' : 'Click to select replacement file'}
                    </span>
                    <span className="text-[10px] text-[#0B1320]/40">Max size 25MB · Stored encrypted</span>
                  </button>
                </div>

                {/* Direct URL alternative */}
                <div>
                  <label className="block text-xs font-medium text-[#0B1320] mb-1">
                    Or Document URL
                  </label>
                  <input
                    type="url"
                    value={replaceKycUrl}
                    onChange={(e) => setReplaceKycUrl(e.target.value)}
                    placeholder="https://pub-...r2.dev/..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] text-xs placeholder-[#0B1320]/40 focus:outline-none focus:ring-1 focus:ring-[#0B1320]"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReplaceKycModal(null)}
                    className="px-4 py-2 rounded-lg border border-[#0B1320]/15 text-[#0B1320] text-xs font-medium hover:bg-[#0B1320]/5 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={replacingKyc || uploadingFile}
                    className="px-4 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition disabled:opacity-50"
                  >
                    {replacingKyc ? 'Submitting...' : 'Confirm Replacement'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 2: Add Supplementary Document */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-[#0B1320]/15 space-y-5">
              <div className="flex items-center justify-between border-b border-[#0B1320]/10 pb-3">
                <div className="flex items-center gap-2 text-[#0B1320]">
                  <PlusCircle className="w-5 h-5 text-emerald-700" />
                  <h3 className="text-sm font-semibold">Add Requested Document</h3>
                </div>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="text-[#0B1320]/40 hover:text-[#0B1320]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {addDocError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{addDocError}</span>
                </div>
              )}

              <form onSubmit={handleAddSupplementarySubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#0B1320] mb-1">
                    Document Title / Designation *
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Commercial Trade License 2026, VAT Certificate, Power of Attorney"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] text-xs placeholder-[#0B1320]/40 focus:outline-none focus:ring-1 focus:ring-[#0B1320]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0B1320] mb-1">
                    Classification Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] text-xs focus:outline-none focus:ring-1 focus:ring-[#0B1320]"
                  >
                    <option value="Commercial Licensing">Commercial Licensing</option>
                    <option value="Tax & Regulatory (VAT)">Tax & Regulatory (VAT)</option>
                    <option value="Corporate Mandate / POA">Corporate Mandate / POA</option>
                    <option value="Banking & Remittance Wire">Banking & Remittance Wire</option>
                    <option value="General Compliance">General Compliance</option>
                  </select>
                </div>

                {/* File Upload Box */}
                <div>
                  <label className="block text-xs font-medium text-[#0B1320] mb-1">
                    Upload Document File (PDF, JPG, PNG)
                  </label>
                  <input
                    ref={supplementaryFileInputRef}
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) handleFileUpload(file, 'supplementary')
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => supplementaryFileInputRef.current?.click()}
                    disabled={uploadingFile}
                    className="w-full py-4 border-2 border-dashed border-[#0B1320]/20 rounded-xl bg-slate-50 hover:bg-slate-100 transition flex flex-col items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UploadCloud className="w-5 h-5 text-[#0B1320]/50" />
                    <span className="text-xs font-medium text-[#0B1320]">
                      {uploadingFile ? 'Uploading to secure storage...' : 'Click to select document file'}
                    </span>
                    <span className="text-[10px] text-[#0B1320]/40">Direct upload to encrypted R2 bucket</span>
                  </button>
                </div>

                {/* Direct URL input */}
                <div>
                  <label className="block text-xs font-medium text-[#0B1320] mb-1">
                    Or Document URL *
                  </label>
                  <input
                    type="url"
                    required
                    value={newDocUrl}
                    onChange={(e) => setNewDocUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] text-xs placeholder-[#0B1320]/40 focus:outline-none focus:ring-1 focus:ring-[#0B1320]"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 rounded-lg border border-[#0B1320]/15 text-[#0B1320] text-xs font-medium hover:bg-[#0B1320]/5 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addingDoc || uploadingFile}
                    className="px-4 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition disabled:opacity-50"
                  >
                    {addingDoc ? 'Saving...' : 'Add Document'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AgentLayoutShell>
  )
}
