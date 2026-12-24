'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  BookOpen,
  Upload,
  RefreshCw,
  Trash2,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Database,
  FileText,
  X,
  Globe,
  Shield,
  Users,
  Power,
} from 'lucide-react'
import { useAdminToast } from './AdminToast'

type BotScope = 'CLIENT' | 'AGENT' | 'ADMIN'

const SCOPE_TABS: Array<{
  key: BotScope
  label: string
  sublabel: string
  icon: React.ComponentType<{ className?: string }>
}> = [
  {
    key: 'CLIENT',
    label: 'Apex_client_KB',
    sublabel: 'Public client & buyer concierge knowledge',
    icon: Globe,
  },
  {
    key: 'AGENT',
    label: 'apex_agent',
    sublabel: 'Agent portal workflows, CRM & safe inventory',
    icon: Users,
  },
  {
    key: 'ADMIN',
    label: 'apex_admin',
    sublabel: 'Internal admin portal manual & operations',
    icon: Shield,
  },
]

interface KbDocRow {
  id: string
  title: string
  fileName: string
  kbScope: BotScope
  mimeType: string
  sizeBytes: number
  status: 'INDEXING' | 'READY' | 'FAILED'
  errorMessage: string | null
  chunkCount: number
  tokenEstimate: number
  isActive: boolean
  lastIndexedAt: string | null
  createdAt: string
}

interface CrawlRunRow {
  id: string
  kbScope: BotScope
  source: string
  status: 'RUNNING' | 'COMPLETED' | 'FAILED'
  itemsProcessed: number
  chunksCreated: number
  tokenEstimate: number
  summary: Record<string, any> | null
  errorMessage: string | null
  startedAt: string
  finishedAt: string | null
}

interface PreviewChunk {
  id: string
  chunkIndex: number
  content: string
  sourceType?: string
  title?: string
  url?: string | null
  tokenEstimate?: number
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Never'
  return new Date(iso).toLocaleString()
}

export default function ApexAiKbClient() {
  const { toast } = useAdminToast()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [scope, setScope] = useState<BotScope>('AGENT')
  const [loading, setLoading] = useState(true)
  const [documents, setDocuments] = useState<KbDocRow[]>([])
  const [crawlRuns, setCrawlRuns] = useState<CrawlRunRow[]>([])
  const [lastCrawl, setLastCrawl] = useState<CrawlRunRow | null>(null)
  const [totalChunks, setTotalChunks] = useState(0)
  const [chunksBySourceType, setChunksBySourceType] = useState<Record<string, number>>({})

  // Upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploading, setUploading] = useState(false)

  // Crawl state
  const [crawling, setCrawling] = useState(false)
  const [crawlUrl, setCrawlUrl] = useState('')
  const [crawlingUrl, setCrawlingUrl] = useState(false)

  // Chunk preview modal
  const [previewDoc, setPreviewDoc] = useState<{ title: string; chunks: PreviewChunk[] } | null>(
    null
  )
  const [previewLoading, setPreviewLoading] = useState(false)

  const fetchKb = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/apex-ai/kb?scope=${scope}`, { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Failed to load knowledge base.')
      setDocuments(data.documents || [])
      setCrawlRuns(data.crawlRuns || [])
      setLastCrawl(data.lastCrawl || null)
      setTotalChunks(data.totalChunks || 0)
      setChunksBySourceType(data.chunksBySourceType || {})
    } catch (err: any) {
      toast('error', err?.message || 'Unable to load knowledge base.')
    } finally {
      setLoading(false)
    }
  }, [scope, toast])

  useEffect(() => {
    fetchKb()
  }, [fetchKb])

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFile) {
      toast('error', 'Please select a .md or .txt file first.')
      return
    }
    const lowerName = selectedFile.name.toLowerCase()
    if (
      !lowerName.endsWith('.md') &&
      !lowerName.endsWith('.markdown') &&
      !lowerName.endsWith('.txt') &&
      !lowerName.endsWith('.pdf') &&
      !lowerName.endsWith('.docx')
    ) {
      toast(
        'error',
        `Unsupported file "${selectedFile.name}". Please upload .md, .txt, .pdf, or .docx.`
      )
      return
    }
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      formData.append('scope', scope)
      if (uploadTitle.trim()) formData.append('title', uploadTitle.trim())

      const res = await fetch('/api/admin/apex-ai/kb/upload', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Upload failed.')

      toast(
        'success',
        `Indexed "${data.document?.title}" (${data.chunksCreated} chunks, ~${data.tokenEstimate} tokens).`
      )
      setSelectedFile(null)
      setUploadTitle('')
      if (fileInputRef.current) fileInputRef.current.value = ''
      await fetchKb()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to upload and index document.')
    } finally {
      setUploading(false)
    }
  }

  const handleCrawl = async () => {
    setCrawling(true)
    try {
      const res = await fetch('/api/admin/apex-ai/kb/crawl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Crawl failed.')

      toast(
        'success',
        `DB Crawl complete for ${scope}: ${data.itemsProcessed} items, ${data.chunksCreated} chunks (~${data.tokenEstimate} tokens).`
      )
      await fetchKb()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to run crawler.')
    } finally {
      setCrawling(false)
    }
  }

  const handleCrawlUrl = async (e: React.FormEvent) => {
    e.preventDefault()
    const targetUrl = crawlUrl.trim()
    if (!targetUrl) {
      toast('error', 'Please enter a website URL (e.g. https://apexpacificholdings.com).')
      return
    }
    setCrawlingUrl(true)
    try {
      const res = await fetch('/api/admin/apex-ai/kb/crawl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, url: targetUrl, maxPages: 12 }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Website crawl failed.')

      toast(
        'success',
        `Crawled ${data.itemsProcessed} pages from ${targetUrl} (${data.chunksCreated} chunks, ~${data.tokenEstimate} tokens).`
      )
      await fetchKb()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to crawl website URL.')
    } finally {
      setCrawlingUrl(false)
    }
  }

  const handleToggleActive = async (doc: KbDocRow) => {
    try {
      const res = await fetch(`/api/admin/apex-ai/kb/${doc.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !doc.isActive }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Update failed.')
      toast('success', `${doc.title} ${!doc.isActive ? 'enabled' : 'disabled'}.`)
      await fetchKb()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to update document.')
    }
  }

  const handleDelete = async (doc: KbDocRow) => {
    if (!confirm(`Delete "${doc.title}" and all ${doc.chunkCount} indexed chunks?`)) return
    try {
      const res = await fetch(`/api/admin/apex-ai/kb/${doc.id}`, { method: 'DELETE' })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Delete failed.')
      toast('success', `Deleted "${doc.title}".`)
      await fetchKb()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to delete document.')
    }
  }

  const handlePreviewCrawlChunks = async (run: CrawlRunRow) => {
    setPreviewLoading(true)
    setPreviewDoc({
      title:
        run.source === 'WEBSITE'
          ? `Website Crawl Chunks (${run.kbScope})`
          : `Database Crawl Chunks (${run.kbScope})`,
      chunks: [],
    })
    try {
      const res = await fetch(`/api/admin/apex-ai/kb/crawl/${encodeURIComponent(run.id)}/chunks`, {
        cache: 'no-store',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Failed to load crawl chunks.')
      setPreviewDoc({
        title: data.title || `Crawl Chunks (${run.kbScope})`,
        chunks: data.chunks || [],
      })
    } catch (err: any) {
      toast('error', err?.message || 'Unable to preview crawl chunks.')
      setPreviewDoc(null)
    } finally {
      setPreviewLoading(false)
    }
  }

  const handlePreviewChunks = async (doc: KbDocRow) => {
    setPreviewLoading(true)
    setPreviewDoc({ title: doc.title, chunks: [] })
    try {
      const res = await fetch(`/api/admin/apex-ai/kb/${doc.id}`, { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Failed to load chunks.')
      setPreviewDoc({
        title: data.document?.title || doc.title,
        chunks: data.document?.chunks || [],
      })
    } catch (err: any) {
      toast('error', err?.message || 'Unable to preview chunks.')
      setPreviewDoc(null)
    } finally {
      setPreviewLoading(false)
    }
  }

  const crawledChunksCount =
    (chunksBySourceType.CRAWL_SUMMARY || 0) +
    (chunksBySourceType.CRAWL_PROPERTY || 0) +
    (chunksBySourceType.CRAWL_COUNTRY || 0) +
    (chunksBySourceType.CRAWL_SERVICE || 0) +
    (chunksBySourceType.CRAWL_WEB || 0)

  const legacyChunksCount = Math.max(
    0,
    totalChunks - crawledChunksCount - (chunksBySourceType.KB_DOC || 0)
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-black/15">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320] flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-sky-700" />
            <span>Apex AI — Knowledge Base &amp; Crawler</span>
          </h1>
          <p className="text-xs text-[#0B1320]/70 mt-1">
            Upload scoped Markdown/Text knowledge bases and crawl live portfolio counts into pgvector.
          </p>
        </div>

        <button
          onClick={fetchKb}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium text-[#0B1320] hover:bg-slate-50 shadow-sm cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* 3 Scope Tabs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {SCOPE_TABS.map((tab) => {
          const Icon = tab.icon
          const active = scope === tab.key
          return (
            <button
              key={tab.key}
              onClick={() => setScope(tab.key)}
              className={`text-left p-4 rounded-xl border transition-all shadow-sm cursor-pointer ${
                active
                  ? 'bg-[#0B1320] border-[#0B1320] text-white'
                  : 'bg-white border-slate-200 text-[#0B1320] hover:border-slate-400'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <Icon className={`w-4 h-4 ${active ? 'text-sky-300' : 'text-slate-600'}`} />
                <span className="font-mono text-sm font-semibold">{tab.label}</span>
                {tab.key === 'AGENT' && (
                  <span
                    className={`ml-auto text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      active
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    Active Bot
                  </span>
                )}
              </div>
              <p className={`text-[11px] ${active ? 'text-slate-300' : 'text-slate-600'}`}>
                {tab.sublabel}
              </p>
            </button>
          )
        })}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div className="text-[11px] font-medium text-slate-600 flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-sky-700" /> Total Chunks ({scope})
          </div>
          <div className="text-2xl font-mono font-bold text-[#0B1320] mt-1">{totalChunks}</div>
          {legacyChunksCount > 0 && (
            <div className="text-[10px] text-slate-500 mt-0.5">
              Includes {legacyChunksCount} pre-existing synced chunks
            </div>
          )}
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div className="text-[11px] font-medium text-slate-600 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-indigo-700" /> Uploaded Docs
          </div>
          <div className="text-2xl font-mono font-bold text-[#0B1320] mt-1">{documents.length}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div className="text-[11px] font-medium text-slate-600 flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5 text-emerald-700" /> Crawled Chunks
          </div>
          <div className="text-2xl font-mono font-bold text-[#0B1320] mt-1">
            {crawledChunksCount}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div className="text-[11px] font-medium text-slate-600 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-700" /> Last Crawl
          </div>
          <div className="text-xs font-mono font-semibold text-[#0B1320] mt-2 truncate">
            {lastCrawl ? formatDateTime(lastCrawl.finishedAt || lastCrawl.startedAt) : 'Never'}
          </div>
        </div>
      </div>

      {/* Upload & Crawl Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Upload Card */}
        <form
          onSubmit={handleUpload}
          className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm space-y-4"
        >
          <div>
            <h2 className="text-sm font-bold text-[#0B1320] flex items-center gap-2">
              <Upload className="w-4 h-4 text-sky-700" />
              Upload Knowledge File ({scope})
            </h2>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Accepts Markdown (<code className="text-[#0B1320] font-semibold">.md</code>), text (<code className="text-[#0B1320] font-semibold">.txt</code>), <code className="text-[#0B1320] font-semibold">.pdf</code>, or <code className="text-[#0B1320] font-semibold">.docx</code> up to 10 MB. Embedded using <code className="text-[#0B1320] font-semibold">ADMIN_AGENT_BOT</code>.
            </p>
          </div>

          <input
            type="text"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
            placeholder="Document title (optional — defaults to filename)"
            className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-[#0B1320] placeholder:text-slate-500 focus:outline-none focus:border-sky-600"
          />

          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,.pdf,.docx,text/markdown,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="block w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-sky-200 file:text-xs file:font-semibold file:bg-sky-50 file:text-sky-800 hover:file:bg-sky-100 cursor-pointer"
          />

          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-semibold hover:bg-[#1a2740] disabled:opacity-40 cursor-pointer shadow-sm"
          >
            <Upload className={`w-3.5 h-3.5 ${uploading ? 'animate-pulse' : ''}`} />
            <span>{uploading ? 'Chunking & Embedding...' : 'Upload & Index'}</span>
          </button>
        </form>

        {/* Live Crawler Card */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#0B1320] flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-700" />
                Live Portfolio Crawler ({scope})
              </h2>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Indexes live DB counts (active/sold projects, country breakdown, services) so the bot answers count questions accurately.
              </p>
            </div>
            <button
              onClick={handleCrawl}
              disabled={crawling || crawlingUrl}
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${crawling ? 'animate-spin' : ''}`} />
              <span>{crawling ? 'Crawling DB...' : 'Crawl DB'}</span>
            </button>
          </div>

          {/* Website URL Crawler Input */}
          <form onSubmit={handleCrawlUrl} className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={crawlUrl}
              onChange={(e) => setCrawlUrl(e.target.value)}
              placeholder="https://apexpacificholdings.com (enter URL to crawl site)"
              disabled={crawlingUrl || crawling}
              className="flex-1 px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-[#0B1320] placeholder:text-slate-500 focus:outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={crawlingUrl || crawling || !crawlUrl.trim()}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1320] text-white text-xs font-semibold hover:bg-[#1a2740] disabled:opacity-40 cursor-pointer shadow-sm"
            >
              <Globe className={`w-3.5 h-3.5 ${crawlingUrl ? 'animate-pulse' : ''}`} />
              <span>{crawlingUrl ? 'Crawling Site...' : 'Crawl URL'}</span>
            </button>
          </form>

          {lastCrawl && lastCrawl.status === 'COMPLETED' && lastCrawl.summary ? (
            lastCrawl.source === 'WEBSITE' ? (
              <div className="p-3 rounded-lg bg-sky-50 border border-sky-200 text-[11px] text-sky-900 space-y-1">
                <div className="font-semibold">
                  Last Website Crawl: {lastCrawl.summary.pagesCrawled ?? lastCrawl.itemsProcessed} pages ·{' '}
                  {lastCrawl.chunksCreated} chunks
                </div>
                <div className="font-mono text-[10px] text-sky-800 truncate">
                  {lastCrawl.summary.startUrl}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200">
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] font-medium text-emerald-800">Active Projects</div>
                  <div className="text-base font-mono text-emerald-900 font-bold">
                    {lastCrawl.summary.activeProjects ?? '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-medium text-slate-600">Sold Projects</div>
                  <div className="text-base font-mono text-[#0B1320] font-bold">
                    {lastCrawl.summary.soldProjects ?? '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200">
                  <div className="text-[10px] font-medium text-sky-800">Countries</div>
                  <div className="text-base font-mono text-sky-900 font-bold">
                    {lastCrawl.summary.countriesCount ?? '—'}
                  </div>
                </div>
              </div>
            )
          ) : (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700">
              Enter a website URL and click <strong className="text-[#0B1320]">Crawl URL</strong>, or click{' '}
              <strong className="text-emerald-700">Crawl DB</strong> to index live portfolio counts.
            </div>
          )}
        </div>
      </div>

      {/* Uploaded Documents Table */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0B1320]">Uploaded Documents ({scope})</h3>
          <span className="text-[11px] font-mono text-slate-600">{documents.length} files</span>
        </div>

        {documents.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-600">
            No uploaded KB documents in <span className="font-mono font-semibold text-[#0B1320]">{scope}</span> yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Chunks</th>
                  <th className="px-4 py-3">Est. Tokens</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Indexed</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0B1320] flex items-center gap-2">
                        <span className={doc.isActive ? '' : 'opacity-40 line-through'}>
                          {doc.title}
                        </span>
                        {!doc.isActive && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                            Paused
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">{doc.fileName}</div>
                    </td>
                    <td className="px-4 py-3">
                      {doc.status === 'READY' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> READY
                        </span>
                      )}
                      {doc.status === 'INDEXING' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                          <RefreshCw className="w-3 h-3 animate-spin" /> INDEXING
                        </span>
                      )}
                      {doc.status === 'FAILED' && (
                        <span
                          title={doc.errorMessage || ''}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold"
                        >
                          <AlertTriangle className="w-3 h-3" /> FAILED
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#0B1320]">{doc.chunkCount}</td>
                    <td className="px-4 py-3 font-mono text-[#0B1320]">
                      {doc.tokenEstimate.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {formatBytes(doc.sizeBytes)}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-600">
                      {formatDateTime(doc.lastIndexedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handlePreviewChunks(doc)}
                          title="Preview Chunks"
                          className="p-1.5 rounded-md hover:bg-slate-200 text-slate-700 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleToggleActive(doc)}
                          title={doc.isActive ? 'Disable from RAG' : 'Enable in RAG'}
                          className={`p-1.5 rounded-md hover:bg-slate-200 cursor-pointer ${
                            doc.isActive ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(doc)}
                          title="Delete Document"
                          className="p-1.5 rounded-md hover:bg-rose-100 text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Crawl Runs */}
      {crawlRuns.length > 0 && (
        <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 text-sm font-bold text-[#0B1320]">
            Recent Crawl Runs ({scope})
          </div>
          <div className="divide-y divide-slate-100">
            {crawlRuns.slice(0, 5).map((run) => (
              <div
                key={run.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                      run.status === 'COMPLETED'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : run.status === 'FAILED'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {run.status}
                  </span>
                  <span className="text-[#0B1320] font-mono">{run.itemsProcessed} items</span>
                  <span className="text-slate-400">•</span>
                  <button
                    type="button"
                    onClick={() => handlePreviewCrawlChunks(run)}
                    disabled={run.chunksCreated <= 0}
                    className="text-sky-700 hover:text-sky-900 hover:underline font-mono font-semibold cursor-pointer disabled:text-slate-400 disabled:no-underline disabled:cursor-default"
                    title="Click to inspect generated chunks"
                  >
                    {run.chunksCreated} chunks
                  </button>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-600 font-mono">~{run.tokenEstimate} tokens</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {formatDateTime(run.finishedAt || run.startedAt)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Chunk Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[80vh] rounded-xl bg-white border border-slate-200 shadow-xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0B1320]">{previewDoc.title}</h3>
                <p className="text-[11px] text-slate-600">
                  {previewLoading ? 'Loading chunks...' : `${previewDoc.chunks.length} indexed chunks`}
                </p>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-[#0B1320] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3 bg-slate-50">
              {previewLoading ? (
                <div className="py-10 text-center text-xs text-slate-600">Loading...</div>
              ) : (
                previewDoc.chunks.map((c, idx) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-lg bg-white border border-slate-200 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="font-semibold text-sky-700">
                        Chunk #{idx + 1}
                        {typeof c.tokenEstimate === 'number' ? ` · ~${c.tokenEstimate} tokens` : ''}
                      </span>
                      {c.title && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 truncate max-w-xs">
                          {c.title}
                        </span>
                      )}
                    </div>
                    {c.url && (
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-[10px] font-mono text-slate-500 hover:text-sky-700 truncate"
                      >
                        {c.url}
                      </a>
                    )}
                    <pre className="text-[11px] text-[#0B1320] whitespace-pre-wrap font-sans leading-relaxed">
                      {c.content}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
