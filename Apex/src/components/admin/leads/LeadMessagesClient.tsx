'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  Search,
  Mail,
  Send,
  StickyNote,
  UserPlus,
  CalendarPlus,
  Building2,
  Phone,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react'
import { useAdminToast } from '../AdminToast'
import AdminAiReplyAssistant from '../AdminAiReplyAssistant'

interface MessageSummary {
  id: string
  enquiryRef: string
  name: string
  email: string
  phone: string
  country: string | null
  subject: string | null
  message: string | null
  messageStatus: string
  isRead: boolean
  submittedAt: string
  lead: {
    id: string
    leadRef: string
    name: string
    status: string
    followUps?: Array<{
      id: string
      title: string
      channel: string
      status: string
      dueAt: string
      outcome?: string | null
      assignedAgent?: { name: string; agentCode: string } | null
    }>
    communications?: Array<{
      id: string
      channel: string
      direction: string
      subject: string | null
      summary: string
      outcome: string | null
      isInternalNote: boolean
      createdAt: string
      agent?: { name: string; agentCode: string } | null
      admin?: { name: string | null; email: string } | null
    }>
  } | null
  property: { id: string; name: string; slug: string; cityName: string | null } | null
  _count: { notes: number; replies: number; followUps: number }
}

interface MessageDetail {
  id: string
  enquiryRef: string
  name: string
  email: string
  phone: string
  country: string | null
  subject: string | null
  message: string | null
  source: string | null
  messageStatus: string
  isRead: boolean
  submittedAt: string
  lead: {
    id: string
    leadRef: string
    name: string
    email: string | null
    phone: string | null
    status: string
    followUps?: Array<{
      id: string
      title: string
      channel: string
      status: string
      dueAt: string
      outcome?: string | null
      assignedAgent?: { name: string; agentCode: string } | null
    }>
    communications?: Array<{
      id: string
      channel: string
      direction: string
      subject: string | null
      summary: string
      outcome: string | null
      isInternalNote: boolean
      createdAt: string
      agent?: { name: string; agentCode: string } | null
      admin?: { name: string | null; email: string } | null
    }>
  } | null
  property: { id: string; name: string; slug: string; cityName: string | null; price: string | null } | null
  notes: Array<{
    id: string
    note: string
    createdAt: string
    author: { name: string | null; email: string } | null
  }>
  replies: Array<{
    id: string
    channel: string
    direction: string
    deliveryStatus: string
    subject: string | null
    body: string
    sentAt: string
    sender: { name: string | null; email: string } | null
  }>
  followUps: Array<{
    id: string
    title: string
    channel: string
    status: string
    dueAt: string
  }>
}

const FILTER_TABS = [
  { key: 'ALL', label: 'All Messages' },
  { key: 'NEW_INTEREST', label: 'New Interests' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'ALREADY_CONTACTED', label: 'Already Contacted' },
  { key: 'AWAITING_RESPONSE', label: 'Awaiting Response' },
  { key: 'RESOLVED', label: 'Resolved' },
] as const

export default function LeadMessagesClient() {
  const searchParams = useSearchParams()
  const { toast } = useAdminToast()

  const [messages, setMessages] = useState<MessageSummary[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [filter, setFilter] = useState<string>('ALL')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('id'))
  const [detail, setDetail] = useState<MessageDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const [composerMode, setComposerMode] = useState<'EMAIL' | 'LOG_COMMUNICATION' | 'INTERNAL_NOTE'>('EMAIL')
  const [replySubject, setReplySubject] = useState('')
  const [replyBody, setReplyBody] = useState('')
  const [sending, setSending] = useState(false)

  const [fuTitle, setFuTitle] = useState('')
  const [fuDueAt, setFuDueAt] = useState('')
  const [fuChannel, setFuChannel] = useState('CALL')
  const [dateRange, setDateRange] = useState<'ALL' | 'TODAY' | '7D' | '30D'>('ALL')
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc')

  const fetchInbox = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams()
      qs.set('filter', filter)
      qs.set('dateRange', dateRange)
      qs.set('sort', sortOrder)
      if (search.trim()) qs.set('search', search.trim())
      const res = await fetch(`/api/admin/leads/messages?${qs.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load messages.')
      setMessages(data.messages || [])
      setCounts(data.counts || {})
    } catch (err: any) {
      toast('error', err?.message || 'Failed to load messages.')
    } finally {
      setLoading(false)
    }
  }, [filter, dateRange, sortOrder, search, toast])

  useEffect(() => {
    const t = setTimeout(fetchInbox, 200)
    return () => clearTimeout(t)
  }, [fetchInbox])

  const openMessage = useCallback(
    async (id: string) => {
      setSelectedId(id)
      setDetailLoading(true)
      try {
        await fetch(`/api/admin/leads/messages/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ openConversation: true, markRead: true }),
        })
        const res = await fetch(`/api/admin/leads/messages/${id}`, { cache: 'no-store' })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Failed to load conversation.')
        setDetail(data.message)
        setReplySubject(`Re: ${data.message.subject || data.message.enquiryRef} — Apex Pacific Holdings`)
        fetchInbox()
      } catch (err: any) {
        toast('error', err?.message || 'Failed to open message.')
      } finally {
        setDetailLoading(false)
      }
    },
    [fetchInbox, toast]
  )

  useEffect(() => {
    const initialId = searchParams.get('id')
    if (initialId) {
      openMessage(initialId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleStatusUpdate = async (nextStatus: string) => {
    if (!detail) return
    try {
      const res = await fetch(`/api/admin/leads/messages/${detail.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageStatus: nextStatus }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update status.')
      toast('success', `Message marked ${nextStatus.replace(/_/g, ' ')}.`)
      setDetail((prev) => (prev ? { ...prev, messageStatus: data.message.messageStatus } : prev))
      fetchInbox()
    } catch (err: any) {
      toast('error', err?.message || 'Failed to update status.')
    }
  }

  const handleCreateLeadFromMessage = async () => {
    if (!detail) return
    try {
      const res = await fetch(`/api/admin/leads/messages/${detail.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ createLead: true }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to link lead.')
      toast('success', data.leadCreated ? 'New Lead created and linked.' : 'Linked to existing Lead.')
      openMessage(detail.id)
    } catch (err: any) {
      toast('error', err?.message || 'Failed to create lead.')
    }
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!detail || !replyBody.trim()) return
    setSending(true)
    try {
      const res = await fetch(`/api/admin/leads/messages/${detail.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: composerMode,
          subject: replySubject.trim(),
          message: replyBody.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to submit.')
      toast(
        'success',
        composerMode === 'INTERNAL_NOTE'
          ? 'Internal note added.'
          : composerMode === 'LOG_COMMUNICATION'
            ? 'Communication logged.'
            : 'Reply sent.'
      )
      setReplyBody('')
      openMessage(detail.id)
    } catch (err: any) {
      toast('error', err?.message || 'Failed to send.')
    } finally {
      setSending(false)
    }
  }

  const handleScheduleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!detail || !fuTitle.trim() || !fuDueAt) return
    try {
      const res = await fetch(`/api/admin/leads/messages/${detail.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scheduleFollowUp: {
            title: fuTitle.trim(),
            channel: fuChannel,
            dueAt: new Date(fuDueAt).toISOString(),
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to schedule follow-up.')
      toast('success', 'Follow-up scheduled.')
      setFuTitle('')
      setFuDueAt('')
      openMessage(detail.id)
    } catch (err: any) {
      toast('error', err?.message || 'Failed to schedule follow-up.')
    }
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#0B1320]">Lead Messages Inbox</h1>
          <p className="text-xs text-[#0B1320]/70 mt-1">
            Centralized buyer enquiries & property interest messages ({counts.unread || 0} unread).
          </p>
        </div>
        <button
          onClick={fetchInbox}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-black/15 text-[#0B1320] text-xs font-medium hover:bg-slate-50 cursor-pointer self-start shadow-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Inbox</span>
        </button>
      </div>

      {/* 6 Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.key
          const count = counts[tab.key] ?? 0
          return (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${
                active
                  ? 'bg-sky-100 text-[#0B1320] border border-sky-500 font-semibold shadow-sm'
                  : 'bg-white text-[#0B1320] hover:bg-slate-50 border border-black/10'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Split Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left List */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-black/10 p-4 text-[#0B1320] space-y-3 shadow-sm">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search buyer name, email, ref, property..."
              className="w-full bg-slate-50 border border-black/10 rounded-lg pl-9 pr-3 py-2 text-xs text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:border-[#0E2A47]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as any)}
              className="bg-slate-50 border border-black/10 rounded-lg px-2.5 py-1.5 text-xs text-[#0B1320]"
            >
              <option value="ALL">All Dates</option>
              <option value="TODAY">Today</option>
              <option value="7D">Last 7 Days</option>
              <option value="30D">Last 30 Days</option>
            </select>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as any)}
              className="bg-slate-50 border border-black/10 rounded-lg px-2.5 py-1.5 text-xs text-[#0B1320]"
            >
              <option value="desc">Newest First</option>
              <option value="asc">Oldest First</option>
            </select>
          </div>

          <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">No messages in this filter.</p>
            ) : (
              messages.map((msg) => {
                const isSelected = selectedId === msg.id
                const isNew = !msg.isRead || msg.messageStatus === 'NEW_INTEREST'
                return (
                  <button
                    key={msg.id}
                    onClick={() => openMessage(msg.id)}
                    className={`w-full text-left rounded-xl p-3.5 border transition cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-sky-50 border-[#0E2A47] shadow-xs'
                        : isNew
                          ? 'bg-amber-50/70 border-amber-300 hover:border-amber-400'
                          : 'bg-slate-50 border-black/10 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-[#0B1320] flex items-center gap-1.5 truncate">
                        {!msg.isRead && <span className="w-2 h-2 rounded-full bg-sky-600 shrink-0" />}
                        <span className="truncate">{msg.name}</span>
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-black/10 text-slate-700 shrink-0">
                        {msg.messageStatus.replace(/_/g, ' ')}
                      </span>
                    </div>
                    {msg.property && (
                      <div className="text-[11px] text-[#0E2A47] font-medium flex items-center gap-1 truncate">
                        <Building2 className="w-3 h-3 shrink-0" />
                        <span>{msg.property.name}</span>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-600 line-clamp-2">
                      {msg.message || msg.subject || msg.email}
                    </p>
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-0.5">
                      <span>{msg.enquiryRef}</span>
                      <span>{new Date(msg.submittedAt).toLocaleDateString()}</span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Right Thread */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-black/10 p-5 text-[#0B1320] shadow-sm">
          {!selectedId ? (
            <div className="h-full min-h-[400px] flex flex-col items-center justify-center text-slate-500 text-xs space-y-2">
              <Mail className="w-8 h-8 text-slate-300" />
              <p>Select a message from the inbox to view conversation history and reply.</p>
            </div>
          ) : detailLoading || !detail ? (
            <div className="py-16 text-center text-xs text-slate-500">Loading conversation...</div>
          ) : (
            <div className="space-y-5 text-xs">
              {/* Top Info & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-black/10">
                <div className="space-y-1">
                  <div className="text-[11px] font-mono text-[#0E2A47] font-semibold">{detail.enquiryRef}</div>
                  <h2 className="text-lg font-bold text-[#0B1320]">{detail.name}</h2>
                  <div className="text-slate-600 flex flex-wrap gap-3">
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3" /> {detail.email}
                    </span>
                    <span className="flex items-center gap-1 font-mono">
                      <Phone className="w-3 h-3" /> {detail.phone}
                    </span>
                  </div>
                  {detail.property && (
                    <div className="text-[#0E2A47] font-medium flex items-center gap-1.5 pt-1">
                      <Building2 className="w-3.5 h-3.5" />
                      <span>Interested Property: {detail.property.name}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-end gap-2">
                  <select
                    value={detail.messageStatus}
                    onChange={(e) => handleStatusUpdate(e.target.value)}
                    className="bg-slate-50 border border-black/15 rounded-lg px-3 py-1.5 text-xs font-mono text-[#0B1320]"
                  >
                    {FILTER_TABS.filter((t) => t.key !== 'ALL').map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  {detail.lead ? (
                    <Link
                      href={`/admin/leads/all?leadId=${detail.lead.id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-mono font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Lead: {detail.lead.leadRef}</span>
                    </Link>
                  ) : (
                    <button
                      onClick={handleCreateLeadFromMessage}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-[#0E2A47] text-[11px] font-semibold cursor-pointer hover:bg-sky-100"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Create Lead from Message</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Original Enquiry */}
              <div className="rounded-xl bg-slate-50 border border-black/10 p-3.5 space-y-1">
                <div className="text-[11px] font-mono text-slate-500">
                  Original Enquiry · {new Date(detail.submittedAt).toLocaleString()}
                </div>
                {detail.subject && <div className="font-semibold text-[#0B1320]">{detail.subject}</div>}
                <p className="text-slate-700 whitespace-pre-wrap">{detail.message || 'No message body.'}</p>
              </div>

              {/* Conversation History, Agent Interactions & Notes */}
              {(detail.replies.length > 0 ||
                detail.notes.length > 0 ||
                (detail.lead?.communications?.length || 0) > 0) && (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {detail.replies.map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-xl bg-sky-50/60 border border-sky-200 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                        <span>
                          {rep.direction} · {rep.channel} · {rep.deliveryStatus}
                        </span>
                        <span>{new Date(rep.sentAt).toLocaleString()}</span>
                      </div>
                      <p className="text-[#0B1320] whitespace-pre-wrap">{rep.body}</p>
                    </div>
                  ))}
                  {(detail.lead?.communications || []).map((comm) => (
                    <div
                      key={comm.id}
                      className={`rounded-xl border p-3 space-y-1 ${
                        comm.isInternalNote
                          ? 'bg-amber-50/70 border-amber-200'
                          : 'bg-emerald-50/50 border-emerald-200'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-600">
                        <span>
                          {comm.isInternalNote ? 'AGENT NOTE' : `${comm.direction} · ${comm.channel}`}
                          {comm.agent ? ` · ${comm.agent.name} (${comm.agent.agentCode})` : ''}
                        </span>
                        <span>{new Date(comm.createdAt).toLocaleString()}</span>
                      </div>
                      {comm.subject && <div className="font-semibold text-[#0B1320]">{comm.subject}</div>}
                      <p className="text-[#0B1320] whitespace-pre-wrap">{comm.summary}</p>
                      {comm.outcome && (
                        <div className="text-[11px] text-emerald-800 font-medium">Outcome: {comm.outcome}</div>
                      )}
                    </div>
                  ))}
                  {detail.notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono text-amber-800 font-semibold">
                        <span>INTERNAL NOTE</span>
                        <span>{new Date(n.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-amber-950 whitespace-pre-wrap">{n.note}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Composer */}
              <form onSubmit={handleSend} className="rounded-xl bg-slate-50 border border-black/10 p-3.5 space-y-3">
                <div className="flex items-center gap-2">
                  {(
                    [
                      { key: 'EMAIL', label: 'Reply via Email' },
                      { key: 'LOG_COMMUNICATION', label: 'Record Communication' },
                      { key: 'INTERNAL_NOTE', label: 'Internal Note' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setComposerMode(m.key)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                        composerMode === m.key
                          ? 'bg-sky-100 text-[#0B1320] border border-sky-500 font-semibold'
                          : 'bg-white text-slate-700 border border-black/10 hover:bg-slate-100'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <AdminAiReplyAssistant
                  leadId={detail.lead?.id}
                  variant="light"
                  previousThread={[
                    `Client: ${detail.name} (${detail.email})`,
                    detail.property?.name ? `Property: ${detail.property.name}` : null,
                    detail.subject ? `Subject: ${detail.subject}` : null,
                    detail.message ? `Enquiry: ${detail.message}` : null,
                    ...(detail.replies || []).slice(-4).map((r) => `Reply (${r.direction}): ${r.body}`),
                  ]
                    .filter(Boolean)
                    .join('\n')}
                  onInsert={(draft) => {
                    if (draft.subject && composerMode === 'EMAIL') {
                      setReplySubject(draft.subject)
                    }
                    setReplyBody(draft.message)
                  }}
                />

                {composerMode === 'EMAIL' && (
                  <input
                    type="text"
                    value={replySubject}
                    onChange={(e) => setReplySubject(e.target.value)}
                    placeholder="Email subject..."
                    className="w-full bg-white border border-black/10 rounded-lg px-3 py-1.5 text-xs text-[#0B1320]"
                  />
                )}

                <textarea
                  rows={3}
                  required
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder={
                    composerMode === 'INTERNAL_NOTE'
                      ? 'Add internal advisory note...'
                      : 'Write your message or communication summary...'
                  }
                  className="w-full bg-white border border-black/10 rounded-lg px-3 py-2 text-xs text-[#0B1320]"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-500 text-[#0B1320] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {composerMode === 'INTERNAL_NOTE' ? (
                      <StickyNote className="w-3.5 h-3.5" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{sending ? 'Submitting...' : 'Submit'}</span>
                  </button>
                </div>
              </form>

              {/* Existing Follow-ups (Enquiry + Agent CRM) */}
              {(() => {
                const mergedMap = new Map<
                  string,
                  {
                    id: string
                    title: string
                    channel: string
                    status: string
                    dueAt: string
                    outcome?: string | null
                    assignedAgent?: { name: string; agentCode: string } | null
                  }
                >()
                for (const f of detail.followUps || []) mergedMap.set(f.id, f)
                for (const f of detail.lead?.followUps || []) mergedMap.set(f.id, f)
                const allFollowUps = Array.from(mergedMap.values()).sort(
                  (a, b) => new Date(b.dueAt).getTime() - new Date(a.dueAt).getTime()
                )
                if (allFollowUps.length === 0) return null
                return (
                  <div className="rounded-xl bg-slate-50 border border-black/10 p-3 space-y-1.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      Lead Follow-ups ({allFollowUps.length})
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {allFollowUps.map((f) => (
                        <div
                          key={f.id}
                          className="rounded-lg bg-white border border-black/10 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#0B1320] truncate">{f.title}</div>
                            <div className="text-[10px] font-mono text-slate-500">
                              {f.channel} · {new Date(f.dueAt).toLocaleString()}
                              {f.assignedAgent ? ` · ${f.assignedAgent.name}` : ''}
                            </div>
                            {f.outcome && (
                              <div className="text-[10px] text-emerald-700 mt-0.5">Outcome: {f.outcome}</div>
                            )}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold shrink-0 ${
                              f.status === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : f.status === 'CANCELLED'
                                ? 'bg-slate-100 text-slate-500'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {f.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })()}

              {/* Schedule Follow-up directly from message */}
              <form
                onSubmit={handleScheduleFollowUp}
                className="rounded-xl bg-slate-50 border border-black/10 p-3 grid grid-cols-1 sm:grid-cols-4 gap-2"
              >
                <input
                  type="text"
                  required
                  value={fuTitle}
                  onChange={(e) => setFuTitle(e.target.value)}
                  placeholder="Schedule follow-up..."
                  className="sm:col-span-2 bg-white border border-black/10 rounded-lg px-2.5 py-1.5 text-[#0B1320]"
                />
                <select
                  value={fuChannel}
                  onChange={(e) => setFuChannel(e.target.value)}
                  className="bg-white border border-black/10 rounded-lg px-2 py-1.5 text-[#0B1320]"
                >
                  <option value="CALL">CALL</option>
                  <option value="EMAIL">EMAIL</option>
                  <option value="WHATSAPP">WHATSAPP</option>
                  <option value="MEETING">MEETING</option>
                </select>
                <input
                  type="datetime-local"
                  required
                  value={fuDueAt}
                  onChange={(e) => setFuDueAt(e.target.value)}
                  className="bg-white border border-black/10 rounded-lg px-2 py-1.5 text-[#0B1320]"
                />
                <button
                  type="submit"
                  className="sm:col-span-4 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-white border border-black/15 hover:bg-slate-100 text-[#0B1320] font-medium cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-[#0E2A47]" />
                  <span>Schedule Follow-up</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
