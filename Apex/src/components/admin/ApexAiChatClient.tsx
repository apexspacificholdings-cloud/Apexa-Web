'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
  MessageSquare,
  Users,
  Globe,
  Shield,
  Lock,
  RefreshCw,
  Search,
  Trash2,
  ChevronDown,
  ChevronUp,
  User,
  Clock,
  Zap,
} from 'lucide-react'
import { useAdminToast } from './AdminToast'
import {
  SentAttachmentChip,
  type SentAttachmentBadge,
} from '@/components/ai/AttachmentComposer'

type ChatScope = 'AGENT' | 'CLIENT' | 'ADMIN'

interface SessionSummary {
  id: string
  botScope: ChatScope
  userRole: string
  userLabel: string
  userSublabel: string | null
  title: string
  messageCount: number
  totalTokens: number
  createdAt: string
  lastMessageAt: string
}

interface SourceItem {
  id: string
  sourceType: string
  title: string
  similarity: number
  snippet: string
}

interface TranscriptMessage {
  id: string
  role: 'user' | 'assistant' | 'system' | 'tool'
  content: string
  promptTokens: number | null
  completionTokens: number | null
  latencyMs: number | null
  sources: SourceItem[] | null
  attachments?: SentAttachmentBadge[]
  createdAt: string
}

interface SessionDetail {
  id: string
  botScope: ChatScope
  userRole: string
  userLabel: string
  userSublabel: string | null
  title: string
  createdAt: string
  updatedAt: string
  messages: TranscriptMessage[]
}

const TABS: Array<{
  key: ChatScope
  label: string
  enabled: boolean
  icon: React.ComponentType<{ className?: string }>
}> = [
  { key: 'AGENT', label: 'Agent', enabled: true, icon: Users },
  { key: 'CLIENT', label: 'Apex_client', enabled: false, icon: Globe },
  { key: 'ADMIN', label: 'Admin', enabled: false, icon: Shield },
]

function renderFormattedText(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  const pattern = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let keyIdx = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }
    if (match[1] && match[2]) {
      const href = match[2].trim()
      const safe = href.startsWith('/') || href.startsWith('https://') || href.startsWith('http://')
      if (safe) {
        nodes.push(
          <Link
            key={`lnk_${keyIdx++}`}
            href={href}
            className="text-sky-700 underline font-semibold hover:text-sky-900"
          >
            {match[1]}
          </Link>
        )
      } else {
        nodes.push(match[1])
      }
    } else if (match[3]) {
      nodes.push(
        <strong key={`b_${keyIdx++}`} className="font-semibold text-[#0B1320]">
          {match[3]}
        </strong>
      )
    }
    lastIndex = pattern.lastIndex
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }
  return nodes
}

export default function ApexAiChatClient() {
  const { toast } = useAdminToast()
  const [scope, setScope] = useState<ChatScope>('AGENT')
  const [search, setSearch] = useState('')
  const [sessions, setSessions] = useState<SessionSummary[]>([])
  const [loadingList, setLoadingList] = useState(true)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<SessionDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [openSources, setOpenSources] = useState<Record<string, boolean>>({})

  const fetchSessions = useCallback(async () => {
    setLoadingList(true)
    try {
      const qs = new URLSearchParams({ scope })
      if (search.trim()) qs.set('search', search.trim())
      const res = await fetch(`/api/admin/apex-ai/chat?${qs.toString()}`, {
        cache: 'no-store',
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Failed to load chat logs.')
      const list: SessionSummary[] = data.sessions || []
      setSessions(list)
      if (list.length > 0 && (!selectedId || !list.some((s) => s.id === selectedId))) {
        setSelectedId(list[0].id)
      } else if (list.length === 0) {
        setSelectedId(null)
        setDetail(null)
      }
    } catch (err: any) {
      toast('error', err?.message || 'Unable to load chat sessions.')
    } finally {
      setLoadingList(false)
    }
  }, [scope, search, selectedId, toast])

  useEffect(() => {
    const t = setTimeout(fetchSessions, 150)
    return () => clearTimeout(t)
  }, [scope, search])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      return
    }
    let cancelled = false
    setLoadingDetail(true)
    fetch(`/api/admin/apex-ai/chat?scope=${scope}&sessionId=${selectedId}`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null)
        if (!res.ok) throw new Error(data?.error || 'Failed to load transcript.')
        if (!cancelled) setDetail(data.session || null)
      })
      .catch((err: any) => {
        if (!cancelled) toast('error', err?.message || 'Unable to load transcript.')
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedId, scope, toast])

  const handleDeleteSession = async (id: string) => {
    if (!confirm('Delete this chat conversation permanently?')) return
    try {
      const res = await fetch(`/api/admin/apex-ai/chat?sessionId=${id}`, {
        method: 'DELETE',
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Failed to delete session.')
      toast('success', 'Chat session deleted.')
      if (selectedId === id) {
        setSelectedId(null)
        setDetail(null)
      }
      await fetchSessions()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to delete session.')
    }
  }

  const activeTab = TABS.find((t) => t.key === scope)!

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-black/15">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320] flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-sky-700" />
            <span>Apex AI — Chat History &amp; Transcripts</span>
          </h1>
          <p className="text-xs text-[#0B1320]/70 mt-1">
            Review every conversation made with Apex AI across Agents, Clients, and Admins, including retrieved sources and token usage.
          </p>
        </div>

        <button
          onClick={fetchSessions}
          disabled={loadingList}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium text-[#0B1320] hover:bg-slate-50 shadow-sm cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* 3 Subsection Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const selected = scope === tab.key
          return (
            <button
              key={tab.key}
              onClick={() => {
                setScope(tab.key)
                setSelectedId(null)
                setDetail(null)
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer shadow-sm ${
                selected
                  ? 'bg-[#0B1320] border-[#0B1320] text-white'
                  : 'bg-white border-slate-200 text-[#0B1320] hover:border-slate-400'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${selected ? 'text-sky-300' : 'text-slate-600'}`} />
              <span>{tab.label}</span>
              {tab.enabled ? (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    selected
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  Live
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full ${
                    selected ? 'bg-white/15 text-slate-200' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Lock className="w-2.5 h-2.5" /> Soon
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Viewer Panel */}
      {!activeTab.enabled ? (
        <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-12 text-center space-y-2">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-[#0B1320]">
            {activeTab.label} Chat Logs — Coming Soon
          </h2>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Once the <strong>{activeTab.label}</strong> bot is enabled, all conversations will appear here automatically for review.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[66vh] min-h-[480px]">
          {/* Left: Sessions List */}
          <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-col overflow-hidden">
            <div className="p-3 border-b border-slate-200 space-y-2 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search agent, email, or topic..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:border-sky-600"
                />
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                {sessions.length} conversation{sessions.length === 1 ? '' : 's'}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
              {loadingList ? (
                <div className="p-6 text-center text-xs text-slate-500">Loading chats...</div>
              ) : sessions.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No <strong>{activeTab.label}</strong> conversations recorded yet.
                </div>
              ) : (
                sessions.map((s) => {
                  const active = s.id === selectedId
                  return (
                    <button
                      key={s.id}
                      onClick={() => setSelectedId(s.id)}
                      className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                        active ? 'bg-sky-50 border-l-2 border-l-sky-700' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0B1320] truncate">
                          {s.userLabel}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">
                          {s.totalTokens.toLocaleString()} tok
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-700 truncate mt-0.5">{s.title}</div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1.5">
                        <span>{s.messageCount} msgs</span>
                        <span>{new Date(s.lastMessageAt).toLocaleString()}</span>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {/* Right: Transcript Viewer */}
          <div className="lg:col-span-8 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-col overflow-hidden">
            {!detail ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-slate-500">
                <MessageSquare className="w-8 h-8 text-slate-300 mb-2" />
                {loadingDetail
                  ? 'Loading conversation...'
                  : 'Select a conversation on the left to inspect its transcript.'}
              </div>
            ) : (
              <>
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-slate-50">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-sky-700 shrink-0" />
                      <span className="text-sm font-bold text-[#0B1320] truncate">
                        {detail.userLabel}
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                        {detail.userRole}
                      </span>
                    </div>
                    {detail.userSublabel && (
                      <div className="text-[11px] text-slate-500 font-mono truncate mt-0.5">
                        {detail.userSublabel}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => handleDeleteSession(detail.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-semibold hover:bg-rose-100 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4 bg-slate-50/60">
                  {detail.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div className="text-[10px] font-mono text-slate-500 mb-1 px-1 flex items-center gap-2">
                        <span>{m.role === 'user' ? detail.userLabel : 'Apex AI'}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap shadow-xs ${
                          m.role === 'user'
                            ? 'bg-[#0B1320] text-white'
                            : 'bg-white border border-slate-200 text-[#0B1320]'
                        }`}
                      >
                        {m.role === 'assistant' ? renderFormattedText(m.content) : m.content}
                        {Array.isArray(m.attachments) && m.attachments.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {m.attachments.map((att) => (
                              <SentAttachmentChip
                                key={att.id}
                                attachment={att}
                                portal="admin"
                                tone={m.role === 'user' ? 'dark' : 'light'}
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      {m.role === 'assistant' &&
                        (m.promptTokens != null ||
                          m.completionTokens != null ||
                          (Array.isArray(m.sources) && m.sources.length > 0)) && (
                          <div className="mt-1.5 max-w-[85%]">
                            <button
                              onClick={() =>
                                setOpenSources((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                              }
                              className="inline-flex items-center gap-1.5 text-[10px] font-mono text-slate-600 hover:text-[#0B1320] cursor-pointer"
                            >
                              <Zap className="w-3 h-3 text-amber-600" />
                              <span>
                                {(m.promptTokens ?? 0) + (m.completionTokens ?? 0)} tokens (
                                {m.promptTokens ?? 0}/{m.completionTokens ?? 0})
                                {m.latencyMs ? ` · ${m.latencyMs}ms` : ''}
                                {Array.isArray(m.sources) ? ` · ${m.sources.length} sources` : ''}
                              </span>
                              {openSources[m.id] ? (
                                <ChevronUp className="w-3 h-3" />
                              ) : (
                                <ChevronDown className="w-3 h-3" />
                              )}
                            </button>

                            {openSources[m.id] && Array.isArray(m.sources) && m.sources.length > 0 && (
                              <div className="mt-1.5 p-2.5 rounded-lg bg-white border border-slate-200 space-y-2">
                                {m.sources.map((s) => (
                                  <div
                                    key={s.id}
                                    className="text-[10px] border-b border-slate-100 pb-1.5 last:border-b-0 last:pb-0"
                                  >
                                    <div className="flex items-center justify-between gap-2 font-mono font-semibold text-sky-800">
                                      <span>
                                        [{s.sourceType}] {s.title}
                                      </span>
                                      <span className="text-emerald-700">
                                        {((s.similarity ?? 0) * 100).toFixed(1)}%
                                      </span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 line-clamp-2">{s.snippet}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
