'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Shield,
  FileText,
  Users,
  Building2,
  Target,
  Upload,
  Search,
  Download,
  Eye,
  Pencil,
  Trash2,
  Lock,
  KeyRound,
  Copy,
  RefreshCw,
  Plus,
  X,
  Check,
  AlertTriangle,
} from 'lucide-react'
import { useAdminToast } from './AdminToast'

type VaultScope = 'LEAD' | 'AGENT' | 'PROJECT'
type MasterScope = 'LEAD' | 'AGENT' | 'PROJECT' | 'ALL'
type ActiveTab = 'LEAD' | 'AGENT' | 'PROJECT' | 'MASTER'

export interface LeadOption {
  id: string
  leadRef: string
  name: string
  email?: string | null
}

export interface PropertyOption {
  id: string
  name: string
  cityName?: string | null
}

interface MasterDocTypeItem {
  id: string
  code: string
  name: string
  scope: MasterScope
  description?: string | null
  isRequired: boolean
  isConfidential: boolean
  isActive: boolean
  sortOrder: number
  _count?: { documents: number }
}

interface VaultDocumentItem {
  id: string
  title: string
  fileName: string
  r2Key: string
  mimeType?: string | null
  fileSizeBytes?: number | null
  scope: VaultScope
  source: string
  notes?: string | null
  isConfidential: boolean
  isArchived: boolean
  createdAt: string
  documentType?: MasterDocTypeItem | null
  lead?: { id: string; leadRef: string; name: string; email: string } | null
  agent?: { id: string; agentCode: string; name: string; email: string; verificationStatus: string } | null
  property?: { id: string; slug: string; name: string } | null
  uploadedByAdmin?: { id: string; name?: string | null; email: string } | null
  uploadedByAgent?: { id: string; agentCode: string; name: string } | null
}

interface AgentVaultItem {
  id: string
  agentCode: string
  name: string
  email: string
  phone: string
  agencyName?: string | null
  verificationStatus: string
  hasVaultCredential: boolean
  credentialUpdatedAt?: string | null
  passwordUpdatedAt?: string | null
  documentCount: number
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return '—'
  }
}

export default function DataManagementClient({
  leads,
  properties,
}: {
  leads: LeadOption[]
  properties: PropertyOption[]
}) {
  const { toast } = useAdminToast()
  const addToast = useCallback(
    (msg: string, type: 'success' | 'error' | 'info' = 'info') => toast(type, msg),
    [toast]
  )

  const [activeTab, setActiveTab] = useState<ActiveTab>('LEAD')
  const [searchQuery, setSearchQuery] = useState('')
  const [filterDocTypeId, setFilterDocTypeId] = useState('')
  const [filterEntityId, setFilterEntityId] = useState('')

  const [masterDocs, setMasterDocs] = useState<MasterDocTypeItem[]>([])
  const [documents, setDocuments] = useState<VaultDocumentItem[]>([])
  const [agents, setAgents] = useState<AgentVaultItem[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)

  // Upload modal state
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadScope, setUploadScope] = useState<VaultScope>('LEAD')
  const [uploadEntityId, setUploadEntityId] = useState('')
  const [uploadDocTypeId, setUploadDocTypeId] = useState('')
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadNotes, setUploadNotes] = useState('')
  const [uploadConfidential, setUploadConfidential] = useState(true)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)

  // Edit Document modal state
  const [editDoc, setEditDoc] = useState<VaultDocumentItem | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDocTypeId, setEditDocTypeId] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editConfidential, setEditConfidential] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)

  // Preview Document modal
  const [previewDoc, setPreviewDoc] = useState<VaultDocumentItem | null>(null)

  // Master Doc Type modal
  const [masterModalOpen, setMasterModalOpen] = useState(false)
  const [editingMaster, setEditingMaster] = useState<MasterDocTypeItem | null>(null)
  const [masterName, setMasterName] = useState('')
  const [masterCode, setMasterCode] = useState('')
  const [masterScope, setMasterScope] = useState<MasterScope>('ALL')
  const [masterDesc, setMasterDesc] = useState('')
  const [masterRequired, setMasterRequired] = useState(false)
  const [masterConfidential, setMasterConfidential] = useState(false)
  const [masterSort, setMasterSort] = useState('0')
  const [savingMaster, setSavingMaster] = useState(false)

  // Step-Up Credential Reveal / Reset modal
  const [vaultAgent, setVaultAgent] = useState<AgentVaultItem | null>(null)
  const [adminPassword, setAdminPassword] = useState('')
  const [revealing, setRevealing] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [customResetPassword, setCustomResetPassword] = useState('')
  const [revealedCred, setRevealedCred] = useState<{
    email: string
    password: string
    expiresIn: number
  } | null>(null)
  const [copiedField, setCopiedField] = useState<string | null>(null)

  // 30-second auto-mask countdown for revealed password
  useEffect(() => {
    if (!revealedCred) return
    if (revealedCred.expiresIn <= 0) {
      setRevealedCred(null)
      return
    }
    const t = setTimeout(() => {
      setRevealedCred((prev) => (prev ? { ...prev, expiresIn: prev.expiresIn - 1 } : null))
    }, 1000)
    return () => clearTimeout(t)
  }, [revealedCred])

  const loadMasterDocs = useCallback(async () => {
    const res = await fetch('/api/admin/data-management/master-docs?includeInactive=true', {
      credentials: 'include',
      cache: 'no-store',
    })
    if (res.ok) {
      setMasterDocs(await res.json())
    }
  }, [])

  const loadAgents = useCallback(async (q = '') => {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    const res = await fetch(`/api/admin/data-management/agents?${params.toString()}`, {
      credentials: 'include',
      cache: 'no-store',
    })
    if (res.ok) {
      setAgents(await res.json())
    }
  }, [])

  const loadDocuments = useCallback(
    async (scope: VaultScope, q = '', docTypeId = '', entityId = '') => {
      const params = new URLSearchParams({ scope })
      if (q) params.set('q', q)
      if (docTypeId) params.set('documentTypeId', docTypeId)
      if (entityId) {
        if (scope === 'LEAD') params.set('leadId', entityId)
        if (scope === 'AGENT') params.set('agentId', entityId)
        if (scope === 'PROJECT') params.set('propertyId', entityId)
      }
      const res = await fetch(`/api/admin/data-management/documents?${params.toString()}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (res.ok) {
        setDocuments(await res.json())
      }
    },
    []
  )

  const refreshAll = useCallback(async () => {
    setLoading(true)
    try {
      await Promise.all([
        loadMasterDocs(),
        loadAgents(activeTab === 'AGENT' ? searchQuery : ''),
        activeTab !== 'MASTER'
          ? loadDocuments(activeTab, searchQuery, filterDocTypeId, filterEntityId)
          : Promise.resolve(),
      ])
    } catch {
      addToast('Failed to load Data Management data', 'error')
    } finally {
      setLoading(false)
    }
  }, [activeTab, searchQuery, filterDocTypeId, filterEntityId, loadMasterDocs, loadAgents, loadDocuments, addToast])

  useEffect(() => {
    refreshAll()
  }, [refreshAll])

  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab)
    setFilterDocTypeId('')
    setFilterEntityId('')
    setSearchQuery('')
  }

  const handleSyncLegacy = async () => {
    try {
      setSyncing(true)
      const res = await fetch('/api/admin/data-management/sync', {
        method: 'POST',
        credentials: 'include',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Sync failed')
      addToast(
        `Synced ${data.syncedAgentDocs} agent doc(s) and ${data.syncedProjectDocs} project doc(s)`,
        'success'
      )
      await refreshAll()
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : 'Sync failed', 'error')
    } finally {
      setSyncing(false)
    }
  }

  const scopedMasterDocs = useMemo(() => {
    const scope = activeTab === 'MASTER' ? uploadScope : activeTab
    return masterDocs.filter((m) => m.isActive && (m.scope === scope || m.scope === 'ALL'))
  }, [masterDocs, activeTab, uploadScope])

  const uploadScopedMasterDocs = useMemo(() => {
    return masterDocs.filter((m) => m.isActive && (m.scope === uploadScope || m.scope === 'ALL'))
  }, [masterDocs, uploadScope])

  const openUploadModal = (presetScope?: VaultScope, presetEntityId?: string) => {
    const targetScope = presetScope || (activeTab === 'MASTER' ? 'LEAD' : activeTab)
    setUploadScope(targetScope)
    setUploadEntityId(presetEntityId || '')
    setUploadDocTypeId('')
    setUploadTitle('')
    setUploadNotes('')
    setUploadConfidential(true)
    setUploadFile(null)
    setUploadOpen(true)
  }

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!uploadFile) {
      addToast('Please select a file to upload', 'error')
      return
    }
    if (!uploadEntityId) {
      addToast(`Please select a ${uploadScope.toLowerCase()}`, 'error')
      return
    }

    try {
      setUploading(true)
      const fd = new FormData()
      fd.append('file', uploadFile)
      fd.append('scope', uploadScope)
      fd.append('entityId', uploadEntityId)
      if (uploadDocTypeId) fd.append('documentTypeId', uploadDocTypeId)
      if (uploadTitle.trim()) fd.append('title', uploadTitle.trim())
      if (uploadNotes.trim()) fd.append('notes', uploadNotes.trim())
      fd.append('isConfidential', String(uploadConfidential))

      const res = await fetch('/api/admin/data-management/documents', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed')

      addToast(`Saved "${data.title}" to vault`, 'success')
      setUploadOpen(false)
      if (activeTab !== uploadScope) setActiveTab(uploadScope)
      await refreshAll()
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : 'Upload failed', 'error')
    } finally {
      setUploading(false)
    }
  }

  const openEditDoc = (doc: VaultDocumentItem) => {
    setEditDoc(doc)
    setEditTitle(doc.title)
    setEditDocTypeId(doc.documentType?.id || '')
    setEditNotes(doc.notes || '')
    setEditConfidential(doc.isConfidential)
  }

  const handleSaveDocEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editDoc || !editTitle.trim()) return

    try {
      setSavingEdit(true)
      const res = await fetch(`/api/admin/data-management/documents/${editDoc.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          documentTypeId: editDocTypeId || null,
          notes: editNotes.trim() || null,
          isConfidential: editConfidential,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Update failed')

      addToast('Document updated', 'success')
      setEditDoc(null)
      await refreshAll()
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : 'Failed to update document', 'error')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleArchiveDoc = async (doc: VaultDocumentItem) => {
    if (!confirm(`Archive "${doc.title}"? It will be hidden from the active vault.`)) return
    try {
      const res = await fetch(`/api/admin/data-management/documents/${doc.id}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Archive failed')
      }
      addToast(`Archived "${doc.title}"`, 'success')
      await refreshAll()
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : 'Failed to archive document', 'error')
    }
  }

  const openMasterModal = (item?: MasterDocTypeItem) => {
    if (item) {
      setEditingMaster(item)
      setMasterName(item.name)
      setMasterCode(item.code)
      setMasterScope(item.scope)
      setMasterDesc(item.description || '')
      setMasterRequired(item.isRequired)
      setMasterConfidential(item.isConfidential)
      setMasterSort(String(item.sortOrder))
    } else {
      setEditingMaster(null)
      setMasterName('')
      setMasterCode('')
      setMasterScope('ALL')
      setMasterDesc('')
      setMasterRequired(false)
      setMasterConfidential(false)
      setMasterSort('0')
    }
    setMasterModalOpen(true)
  }

  const handleSaveMaster = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!masterName.trim()) {
      addToast('Document type name is required', 'error')
      return
    }

    try {
      setSavingMaster(true)
      const url = editingMaster
        ? `/api/admin/data-management/master-docs/${editingMaster.id}`
        : '/api/admin/data-management/master-docs'
      const method = editingMaster ? 'PATCH' : 'POST'
      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: masterName.trim(),
          ...(editingMaster ? {} : { code: masterCode.trim() }),
          scope: masterScope,
          description: masterDesc.trim() || null,
          isRequired: masterRequired,
          isConfidential: masterConfidential,
          sortOrder: parseInt(masterSort || '0', 10),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save document type')

      addToast(editingMaster ? 'Document type updated' : 'Document type created', 'success')
      setMasterModalOpen(false)
      await loadMasterDocs()
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : 'Failed to save', 'error')
    } finally {
      setSavingMaster(false)
    }
  }

  const handleToggleMasterActive = async (item: MasterDocTypeItem) => {
    try {
      const res = await fetch(`/api/admin/data-management/master-docs/${item.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !item.isActive }),
      })
      if (!res.ok) throw new Error('Failed to update status')
      await loadMasterDocs()
    } catch {
      addToast('Failed to update status', 'error')
    }
  }

  const openVaultModal = (agent: AgentVaultItem) => {
    setVaultAgent(agent)
    setAdminPassword('')
    setCustomResetPassword('')
    setRevealedCred(null)
  }

  const handleRevealCredential = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!vaultAgent || !adminPassword) return
    try {
      setRevealing(true)
      const res = await fetch(
        `/api/admin/data-management/agents/${vaultAgent.id}/reveal-credential`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ adminPassword }),
        }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Verification failed')

      setRevealedCred({
        email: data.email,
        password: data.password,
        expiresIn: 30,
      })
      setAdminPassword('')
      addToast('Credential decrypted & logged to audit trail', 'success')
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : 'Failed to reveal credential', 'error')
    } finally {
      setRevealing(false)
    }
  }

  const handleResetCredential = async () => {
    if (!vaultAgent) return
    try {
      setResetting(true)
      const res = await fetch(
        `/api/admin/data-management/agents/${vaultAgent.id}/reset-credential`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            newPassword: customResetPassword.trim() || undefined,
          }),
        }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Reset failed')

      setRevealedCred({
        email: data.email,
        password: data.password,
        expiresIn: 30,
      })
      setCustomResetPassword('')
      addToast('Agent credential reset & encrypted in vault', 'success')
      await loadAgents(searchQuery)
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : 'Reset failed', 'error')
    } finally {
      setResetting(false)
    }
  }

  const copyValue = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedField(label)
      setTimeout(() => setCopiedField(null), 2000)
    } catch {
      addToast('Clipboard copy failed', 'error')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1A3AA6] mb-1">
            <Shield className="w-4 h-4" />
            <span>Security Vault & Document Registry</span>
          </div>
          <h1 className="text-2xl font-bold text-[#0B1320]">Data Management</h1>
          <p className="text-sm text-slate-600 mt-1">
            Centralized private vault for Lead documents, Agent KYC &amp; encrypted credentials, Project files, and the Master Document List.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncLegacy}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing...' : 'Sync Legacy Docs'}</span>
          </button>
          {activeTab === 'MASTER' ? (
            <button
              type="button"
              onClick={() => openMasterModal()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1320] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Document Type</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openUploadModal()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1320] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Document</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white border border-slate-200 rounded-2xl p-2 shadow-sm">
        {[
          { key: 'LEAD' as ActiveTab, label: 'Leads Data', icon: Target },
          { key: 'AGENT' as ActiveTab, label: 'Agents Data & Vault', icon: Users },
          { key: 'PROJECT' as ActiveTab, label: 'Projects Data', icon: Building2 },
          { key: 'MASTER' as ActiveTab, label: 'Master Document List', icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabChange(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-[#0B1320] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B1320]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Search & Filters (for LEAD / AGENT / PROJECT) */}
      {activeTab !== 'MASTER' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab.toLowerCase()} documents, names, emails...`}
              className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-sm text-[#0B1320] focus:outline-none focus:border-[#0B1320]"
            />
          </div>

          <select
            value={filterEntityId}
            onChange={(e) => setFilterEntityId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-[#0B1320] bg-white focus:outline-none focus:border-[#0B1320]"
          >
            <option value="">
              All {activeTab === 'LEAD' ? 'Leads' : activeTab === 'AGENT' ? 'Agents' : 'Projects'}
            </option>
            {activeTab === 'LEAD' &&
              leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.leadRef})
                </option>
              ))}
            {activeTab === 'AGENT' &&
              agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.agentCode})
                </option>
              ))}
            {activeTab === 'PROJECT' &&
              properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>

          <select
            value={filterDocTypeId}
            onChange={(e) => setFilterDocTypeId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-[#0B1320] bg-white focus:outline-none focus:border-[#0B1320]"
          >
            <option value="">All Document Types</option>
            {scopedMasterDocs.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* AGENTS CREDENTIAL VAULT SECTION */}
      {activeTab === 'AGENT' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-4 h-4 text-[#1A3AA6]" />
              <div>
                <h2 className="text-sm font-bold text-[#0B1320]">
                  Agent Credential Vault (AES-256-GCM Encrypted)
                </h2>
                <p className="text-xs text-slate-500">
                  Step-up admin password verification required to reveal. Every access is logged.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-slate-500">{agents.length} Agent(s)</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 bg-slate-50/50">
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Login Email</th>
                  <th className="py-3 px-4">Vault Password</th>
                  <th className="py-3 px-4">Docs</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {agents.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0B1320]">{a.name}</div>
                      <div className="text-xs font-mono text-slate-500">{a.agentCode}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{a.email}</td>
                    <td className="py-3 px-4 font-mono text-xs">
                      {a.hasVaultCredential ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700">
                          <Lock className="w-3 h-3" />
                          <span>••••••••••••</span>
                        </span>
                      ) : (
                        <span className="text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                          Not yet vaulted
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700">
                      {a.documentCount}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {formatDate(a.credentialUpdatedAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openUploadModal('AGENT', a.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                        >
                          + Doc
                        </button>
                        <button
                          type="button"
                          onClick={() => openVaultModal(a)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1320] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Vault</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {agents.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                      No agents found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DOCUMENTS TABLE (LEAD / AGENT / PROJECT) */}
      {activeTab !== 'MASTER' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <h2 className="text-sm font-bold text-[#0B1320]">
              {activeTab === 'LEAD'
                ? 'Lead Documents'
                : activeTab === 'AGENT'
                  ? 'Agent KYC & Submitted Documents'
                  : 'Project & Property Documents'}
            </h2>
            <span className="text-xs font-mono text-slate-500">
              {loading ? 'Loading...' : `${documents.length} Document(s)`}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 bg-slate-50/50">
                  <th className="py-3 px-4">Document</th>
                  <th className="py-3 px-4">Master Type</th>
                  <th className="py-3 px-4">Linked To</th>
                  <th className="py-3 px-4">Source / Size</th>
                  <th className="py-3 px-4">Uploaded</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {documents.map((doc) => {
                  const linkedLabel =
                    doc.lead?.name || doc.agent?.name || doc.property?.name || '—'
                  const linkedSub =
                    doc.lead?.leadRef || doc.agent?.agentCode || doc.property?.slug || ''
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#0B1320]">{doc.title}</span>
                          {doc.isConfidential && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                              <Lock className="w-2.5 h-2.5" />
                              Confidential
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-mono text-slate-500 truncate max-w-xs">
                          {doc.fileName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {doc.documentType ? (
                          <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-medium">
                            {doc.documentType.name}
                          </span>
                        ) : (
                          <span className="text-slate-400">Custom</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs font-semibold text-[#0B1320]">{linkedLabel}</div>
                        {linkedSub && (
                          <div className="text-[11px] font-mono text-slate-500">{linkedSub}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div>{doc.source.replace(/_/g, ' ')}</div>
                        <div className="text-[11px] text-slate-400">
                          {formatBytes(doc.fileSizeBytes)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {formatDate(doc.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            title="Preview"
                            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <a
                            href={`/api/admin/data-management/documents/${doc.id}/download`}
                            title="Download"
                            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => openEditDoc(doc)}
                            title="Rename / Edit"
                            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleArchiveDoc(doc)}
                            title="Archive"
                            className="p-2 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {!loading && documents.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                      No documents found in this category. Click <strong>Upload Document</strong> to add one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MASTER DOCUMENT LIST TAB */}
      {activeTab === 'MASTER' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div>
              <h2 className="text-sm font-bold text-[#0B1320]">Master Document List</h2>
              <p className="text-xs text-slate-500">
                Standardized document categories used across Leads, Agents, and Projects.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500">{masterDocs.length} Type(s)</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 bg-slate-50/50">
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Name &amp; Code</th>
                  <th className="py-3 px-4">Scope</th>
                  <th className="py-3 px-4">Flags</th>
                  <th className="py-3 px-4">Docs</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {masterDocs.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{item.sortOrder}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0B1320]">{item.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{item.code}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700">{item.scope}</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {item.isRequired && (
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 text-[10px] font-semibold">
                            Required
                          </span>
                        )}
                        {item.isConfidential && (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-semibold">
                            Confidential
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700">
                      {item._count?.documents ?? 0}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleToggleMasterActive(item)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          item.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {item.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openMasterModal(item)}
                        className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* UPLOAD DOCUMENT MODAL */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B1320]">Upload Document to Vault</h3>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUploadSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={uploadScope}
                    onChange={(e) => {
                      setUploadScope(e.target.value as VaultScope)
                      setUploadEntityId('')
                      setUploadDocTypeId('')
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white text-[#0B1320]"
                  >
                    <option value="LEAD">Lead</option>
                    <option value="AGENT">Agent</option>
                    <option value="PROJECT">Project</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target {uploadScope === 'LEAD' ? 'Lead' : uploadScope === 'AGENT' ? 'Agent' : 'Project'} *
                  </label>
                  <select
                    value={uploadEntityId}
                    onChange={(e) => setUploadEntityId(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white text-[#0B1320]"
                  >
                    <option value="">Select...</option>
                    {uploadScope === 'LEAD' &&
                      leads.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name} ({l.leadRef})
                        </option>
                      ))}
                    {uploadScope === 'AGENT' &&
                      agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.agentCode})
                        </option>
                      ))}
                    {uploadScope === 'PROJECT' &&
                      properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Master Document Type
                </label>
                <select
                  value={uploadDocTypeId}
                  onChange={(e) => {
                    const id = e.target.value
                    setUploadDocTypeId(id)
                    const found = uploadScopedMasterDocs.find((m) => m.id === id)
                    if (found) {
                      setUploadConfidential(found.isConfidential)
                      if (!uploadTitle.trim()) setUploadTitle(found.name)
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white text-[#0B1320]"
                >
                  <option value="">Custom / Uncategorized</option>
                  {uploadScopedMasterDocs.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Document Name / Title *
                </label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="e.g. Passport Copy - John Doe"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-[#0B1320]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  File (PDF, Image, Word, Excel, CSV, TXT — max 25 MB) *
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.csv,.txt"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  required
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-800 file:font-semibold hover:file:bg-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Internal Notes
                </label>
                <textarea
                  rows={2}
                  value={uploadNotes}
                  onChange={(e) => setUploadNotes(e.target.value)}
                  placeholder="Optional context or verification note..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-[#0B1320]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={uploadConfidential}
                  onChange={(e) => setUploadConfidential(e.target.checked)}
                />
                <span>Mark as Confidential (private vault restriction)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-5 py-2 rounded-xl bg-[#0B1320] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {uploading ? 'Uploading...' : 'Save to Vault'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT DOCUMENT MODAL */}
      {editDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B1320]">Rename / Edit Document</h3>
              <button
                type="button"
                onClick={() => setEditDoc(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveDocEdit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Document Title *
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-[#0B1320]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Master Document Type
                </label>
                <select
                  value={editDocTypeId}
                  onChange={(e) => setEditDocTypeId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white text-[#0B1320]"
                >
                  <option value="">Custom / Uncategorized</option>
                  {masterDocs
                    .filter((m) => m.isActive && (m.scope === editDoc.scope || m.scope === 'ALL'))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-[#0B1320]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editConfidential}
                  onChange={(e) => setEditConfidential(e.target.checked)}
                />
                <span>Confidential</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditDoc(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-[#0B1320] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PREVIEW DOCUMENT MODAL */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0B1320]">{previewDoc.title}</h3>
                <p className="text-xs font-mono text-slate-500">{previewDoc.fileName}</p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/admin/data-management/documents/${previewDoc.id}/download`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1320] text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 overflow-auto flex items-center justify-center p-4">
              {previewDoc.mimeType?.startsWith('image/') ||
              /\.(jpg|jpeg|png|webp|gif)$/i.test(previewDoc.fileName) ? (
                <img
                  src={`/api/admin/data-management/documents/${previewDoc.id}/download?inline=1`}
                  alt={previewDoc.title}
                  className="max-w-full max-h-full object-contain rounded-lg shadow"
                />
              ) : (
                <iframe
                  src={`/api/admin/data-management/documents/${previewDoc.id}/download?inline=1`}
                  title={previewDoc.title}
                  className="w-full h-full rounded-lg bg-white border border-slate-200"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* MASTER DOCUMENT TYPE MODAL */}
      {masterModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B1320]">
                {editingMaster ? 'Edit Document Type' : 'Add Master Document Type'}
              </h3>
              <button
                type="button"
                onClick={() => setMasterModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMaster} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Name *</label>
                <input
                  type="text"
                  value={masterName}
                  onChange={(e) => setMasterName(e.target.value)}
                  required
                  placeholder="e.g. Source of Wealth Declaration"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-[#0B1320]"
                />
              </div>
              {!editingMaster && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Code (optional, auto-generated if blank)
                  </label>
                  <input
                    type="text"
                    value={masterCode}
                    onChange={(e) => setMasterCode(e.target.value)}
                    placeholder="e.g. LEAD_SOURCE_OF_WEALTH"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono text-[#0B1320]"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Scope</label>
                  <select
                    value={masterScope}
                    onChange={(e) => setMasterScope(e.target.value as MasterScope)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white text-[#0B1320]"
                  >
                    <option value="LEAD">LEAD</option>
                    <option value="AGENT">AGENT</option>
                    <option value="PROJECT">PROJECT</option>
                    <option value="ALL">ALL</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={masterSort}
                    onChange={(e) => setMasterSort(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-[#0B1320]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={masterDesc}
                  onChange={(e) => setMasterDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-[#0B1320]"
                />
              </div>
              <div className="flex items-center gap-5">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={masterRequired}
                    onChange={(e) => setMasterRequired(e.target.checked)}
                  />
                  <span>Required</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={masterConfidential}
                    onChange={(e) => setMasterConfidential(e.target.checked)}
                  />
                  <span>Confidential</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMasterModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMaster}
                  className="px-5 py-2 rounded-xl bg-[#0B1320] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingMaster ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STEP-UP CREDENTIAL VAULT MODAL */}
      {vaultAgent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#0B1320] text-white">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-sky-300" />
                <div>
                  <h3 className="text-sm font-bold">Agent Security Vault</h3>
                  <p className="text-[11px] text-slate-300">
                    {vaultAgent.name} · {vaultAgent.agentCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setVaultAgent(null)
                  setRevealedCred(null)
                }}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Revealed Credential Display */}
              {revealedCred ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
                    <span>Decrypted Credentials</span>
                    <span className="font-mono">Auto-hides in {revealedCred.expiresIn}s</span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-emerald-200">
                      <span className="font-mono text-xs text-[#0B1320] truncate">
                        {revealedCred.email}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyValue('email', revealedCred.email)}
                        className="text-xs text-slate-600 hover:text-[#0B1320] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedField === 'email' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-emerald-200">
                      <span className="font-mono text-xs font-bold text-[#0B1320] truncate">
                        {revealedCred.password}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyValue('password', revealedCred.password)}
                        className="text-xs text-slate-600 hover:text-[#0B1320] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedField === 'password' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRevealCredential} className="space-y-3">
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      Enter your <strong>Admin Password</strong> to decrypt and view{' '}
                      <strong>{vaultAgent.email}</strong>&apos;s password. This action is audited.
                    </span>
                  </div>
                  <input
                    type="password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Your Admin Password..."
                    required
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1320]"
                  />
                  <button
                    type="submit"
                    disabled={revealing}
                    className="w-full py-2.5 rounded-xl bg-[#0B1320] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {revealing ? 'Verifying & Decrypting...' : 'Verify & Reveal Password'}
                  </button>
                </form>
              )}

              {/* Reset & Store New Encrypted Credential */}
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <p className="text-xs font-semibold text-slate-700">
                  Issue / Reset Encrypted Vault Password
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customResetPassword}
                    onChange={(e) => setCustomResetPassword(e.target.value)}
                    placeholder="Custom (min 8) or leave blank to auto-generate"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0B1320]"
                  />
                  <button
                    type="button"
                    onClick={handleResetCredential}
                    disabled={resetting}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-[#0B1320] cursor-pointer disabled:opacity-50"
                  >
                    {resetting ? '...' : 'Reset'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
