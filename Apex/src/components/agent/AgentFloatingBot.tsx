'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import {
  X,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  Plus,
  Trash2,
} from 'lucide-react'
import { BackgroundGradient } from '@/components/ui/background-gradient'
import {
  AttachmentChipsStrip,
  AttachmentTriggerButton,
  SentAttachmentChip,
  uploadAiAttachment,
  type PendingAttachmentItem,
  type SentAttachmentBadge,
} from '@/components/ai/AttachmentComposer'

interface BotMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  attachments?: SentAttachmentBadge[]
}

interface SavedChatThread {
  id: string
  title: string
  sessionId: string | null
  messages: BotMessage[]
  updatedAt: number
}

const MAX_SAVED_CHATS = 5
const TTL_MS = 12 * 60 * 60 * 1000 // Auto-reset after 12 hours
const STORAGE_KEY = 'apex_agent_ai_chat_queue_v1'

const STARTER_QUESTIONS = [
  'How many active projects are in Apex?',
  'How do I unlock Submit Property?',
  'Where do I see my commissions?',
  'Where are buyer lead chats?',
]

const HIDDEN_PATHS = ['/agent/login', '/agent/forgot-password', '/agent/reset-password']

function renderFormattedText(text: string, onNavigate?: () => void): React.ReactNode[] {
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
      const safe =
        href.startsWith('/agent') ||
        href.startsWith('/collection') ||
        href.startsWith('/services') ||
        href.startsWith('/')
      if (safe) {
        nodes.push(
          <Link
            key={`lnk_${keyIdx++}`}
            href={href}
            onClick={onNavigate}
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

function loadQueue(): SavedChatThread[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const cutoff = Date.now() - TTL_MS
    return parsed
      .filter((t) => t && typeof t.updatedAt === 'number' && t.updatedAt >= cutoff)
      .slice(0, MAX_SAVED_CHATS)
  } catch {
    return []
  }
}

function persistQueue(queue: SavedChatThread[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(queue.slice(0, MAX_SAVED_CHATS)))
  } catch {
    // Ignore storage quota errors
  }
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function AgentFloatingBot() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [showQueue, setShowQueue] = useState(false)

  const [queue, setQueue] = useState<SavedChatThread[]>([])
  const [activeThreadId, setActiveThreadId] = useState<string>(() => `t_${Date.now()}`)
  const [messages, setMessages] = useState<BotMessage[]>([])
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachmentItem[]>([])
  const [isDraggingFile, setIsDraggingFile] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setQueue(loadQueue())
  }, [])

  useEffect(() => {
    if (open && !showQueue) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, sending, open, showQueue])

  const upsertCurrentIntoQueue = useCallback(
    (msgs: BotMessage[], sid: string | null, threadId: string) => {
      if (msgs.length === 0) return
      const firstUser = msgs.find((m) => m.role === 'user')?.content?.trim()
      const title = firstUser ? firstUser.slice(0, 48) : 'New Chat'
      const entry: SavedChatThread = {
        id: threadId,
        title,
        sessionId: sid,
        messages: msgs,
        updatedAt: Date.now(),
      }
      setQueue((prev) => {
        const cutoff = Date.now() - TTL_MS
        const next = [entry, ...prev.filter((t) => t.id !== threadId && t.updatedAt >= cutoff)].slice(
          0,
          MAX_SAVED_CHATS
        )
        persistQueue(next)
        return next
      })
    },
    []
  )

  if (HIDDEN_PATHS.some((p) => pathname?.startsWith(p))) {
    return null
  }

  const handleClose = () => {
    if (messages.length > 0) {
      upsertCurrentIntoQueue(messages, sessionId, activeThreadId)
    }
    setOpen(false)
    setShowQueue(false)
  }

  const handleNewChat = () => {
    if (messages.length > 0) {
      upsertCurrentIntoQueue(messages, sessionId, activeThreadId)
    }
    setActiveThreadId(`t_${Date.now()}`)
    setMessages([])
    setSessionId(null)
    setShowQueue(false)
  }

  const handleOpenThread = (thread: SavedChatThread) => {
    setActiveThreadId(thread.id)
    setMessages(thread.messages)
    setSessionId(thread.sessionId)
    setShowQueue(false)
  }

  const handleDeleteThread = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    setQueue((prev) => {
      const next = prev.filter((t) => t.id !== id)
      persistQueue(next)
      return next
    })
    if (id === activeThreadId) {
      setActiveThreadId(`t_${Date.now()}`)
      setMessages([])
      setSessionId(null)
    }
  }

  const handleFilesSelected = async (files: File[]) => {
    const remainingSlots = Math.max(0, 3 - pendingAttachments.length)
    const slice = files.slice(0, remainingSlots)
    if (slice.length === 0) return

    for (const file of slice) {
      const localId = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
      const initial: PendingAttachmentItem = {
        localId,
        fileName: file.name || `screenshot-${Date.now()}.png`,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        progress: 0,
        status: 'uploading',
      }
      setPendingAttachments((prev) => [...prev, initial])

      uploadAiAttachment(file, {
        portal: 'agent',
        onUpdate: (patch) => {
          setPendingAttachments((prev) =>
            prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item))
          )
        },
      }).catch((err: any) => {
        setPendingAttachments((prev) =>
          prev.map((item) =>
            item.localId === localId
              ? { ...item, status: 'error', error: err?.message || 'Upload failed' }
              : item
          )
        )
      })
    }
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = Array.from(e.clipboardData?.items || [])
    const pastedFiles: File[] = []
    for (const item of items) {
      if (item.kind === 'file') {
        const file = item.getAsFile()
        if (file) pastedFiles.push(file)
      }
    }
    if (pastedFiles.length > 0) {
      e.preventDefault()
      handleFilesSelected(pastedFiles)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDraggingFile(false)
    const dropped = Array.from(e.dataTransfer?.files || [])
    if (dropped.length > 0) {
      handleFilesSelected(dropped)
    }
  }

  const hasUploadingAttachment = pendingAttachments.some(
    (a) => a.status === 'uploading' || a.status === 'verifying'
  )

  const sendMessage = async (text: string) => {
    const readyAttachments = pendingAttachments.filter((a) => a.status === 'ready' && a.attachmentId)
    const clean = text.trim() || (readyAttachments.length > 0 ? 'Please analyze the attached file(s).' : '')
    if (!clean || sending || hasUploadingAttachment) return

    const attachmentIds = readyAttachments.map((a) => a.attachmentId!)
    const attachmentBadges: SentAttachmentBadge[] = readyAttachments.map((a) => ({
      id: a.attachmentId!,
      fileName: a.fileName,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
    }))

    const userMsg: BotMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: clean,
      ...(attachmentBadges.length > 0 ? { attachments: attachmentBadges } : {}),
    }
    const optimistic = [...messages, userMsg]
    setMessages(optimistic)
    upsertCurrentIntoQueue(optimistic, sessionId, activeThreadId)
    setInput('')
    setPendingAttachments([])
    setSending(true)

    try {
      const res = await fetch('/api/agent/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-ai-portal': 'agent',
        },
        credentials: 'include',
        body: JSON.stringify({
          message: clean,
          sessionId,
          ...(attachmentIds.length > 0 ? { attachmentIds } : {}),
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || 'Could not reach the assistant.')
      }

      const nextSid = data.sessionId || sessionId
      if (data.sessionId) setSessionId(data.sessionId)
      const withReply: BotMessage[] = [
        ...optimistic,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: data.reply || 'No response received.',
        },
      ]
      setMessages(withReply)
      upsertCurrentIntoQueue(withReply, nextSid, activeThreadId)
    } catch (err: any) {
      const withError: BotMessage[] = [
        ...optimistic,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          content: err?.message || 'Something went wrong. Please try again.',
        },
      ]
      setMessages(withError)
      upsertCurrentIntoQueue(withError, sessionId, activeThreadId)
    } finally {
      setSending(false)
    }
  }

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 1500)
    } catch {
      // Ignore clipboard failure
    }
  }

  const panelSizeClass = expanded
    ? 'w-[540px] max-w-[calc(100vw-1.5rem)] h-[680px] max-h-[calc(100vh-9rem)] md:max-h-[calc(100vh-6rem)]'
    : 'w-[380px] max-w-[calc(100vw-1.5rem)] h-[520px] max-h-[calc(100vh-9rem)] md:max-h-[calc(100vh-6rem)]'

  return (
    <div className="fixed bottom-24 right-3 md:bottom-5 md:right-5 z-50 flex flex-col items-end gap-3">
      {/* Chat Panel with Animated BackgroundGradient Border */}
      {open && (
        <BackgroundGradient
          containerClassName="rounded-3xl shadow-2xl transition-all duration-200"
          className={`${panelSizeClass} rounded-[21px] overflow-hidden flex flex-col bg-white transition-all duration-200`}
        >
          {/* Header */}
          <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center p-1 shrink-0 shadow-xs">
                <Image
                  src="/apex-logo-icon.png"
                  alt="Apex AI"
                  width={26}
                  height={26}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#0B1320] leading-tight truncate">
                  Apex AI
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Agent Portal Assistant
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => setShowQueue((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  showQueue
                    ? 'bg-sky-50 text-sky-800 border-sky-300'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-[#0B1320] hover:border-slate-300'
                }`}
              >
                Chats ({queue.length}/{MAX_SAVED_CHATS})
              </button>
              <button
                onClick={() => setExpanded((v) => !v)}
                title={expanded ? 'Compact size' : 'Expand chat'}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-[#0B1320] cursor-pointer"
              >
                {expanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                onClick={handleClose}
                title="Close & save to queue"
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-[#0B1320] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body: Queue View or Active Conversation */}
          {showQueue ? (
            <div
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 bg-white space-y-3"
              style={{ scrollbarWidth: 'thin' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">
                  Last {MAX_SAVED_CHATS} chats (auto-resets every 12h)
                </span>
                <button
                  onClick={handleNewChat}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1320] text-white text-[11px] font-semibold hover:bg-[#1a2740] cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> New Chat
                </button>
              </div>

              {queue.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  No recent chats saved yet. Start a conversation!
                </div>
              ) : (
                <div className="space-y-2">
                  {queue.map((t) => {
                    const isActive = t.id === activeThreadId
                    return (
                      <div
                        key={t.id}
                        onClick={() => handleOpenThread(t)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isActive
                            ? 'bg-sky-50/70 border-sky-400'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#0B1320] truncate">
                            {t.title || 'New Chat'}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {t.messages.length} messages · {formatTime(t.updatedAt)}
                          </div>
                        </div>
                        <button
                          onClick={(e) => handleDeleteThread(e, t.id)}
                          title="Delete chat"
                          className="p-1.5 rounded-md hover:bg-rose-100 text-slate-400 hover:text-rose-600 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ) : (
            <div
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 space-y-3 bg-white"
              style={{ scrollbarWidth: 'thin' }}
            >
              {messages.length === 0 ? (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-slate-100 px-4 py-3 text-xs leading-relaxed text-[#0B1320]">
                    Hi! I&apos;m <strong className="font-bold">Apex AI</strong>. Ask me anything
                    about portal navigation, KYC, mandates, commissions, or active projects.
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {STARTER_QUESTIONS.map((q) => (
                      <button
                        key={q}
                        onClick={() => sendMessage(q)}
                        className="text-left px-3.5 py-2 rounded-full bg-white border border-slate-200 text-[11px] font-medium text-[#0B1320] hover:border-sky-500 hover:text-sky-800 cursor-pointer transition-colors shadow-xs"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-[#0B1320] text-white'
                          : 'bg-slate-100 text-[#0B1320]'
                      }`}
                    >
                      {m.role === 'assistant'
                        ? renderFormattedText(m.content, handleClose)
                        : m.content}
                      {Array.isArray(m.attachments) && m.attachments.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {m.attachments.map((att) => (
                            <SentAttachmentChip
                              key={att.id}
                              attachment={att}
                              portal="agent"
                              tone={m.role === 'user' ? 'dark' : 'light'}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                    {m.role === 'assistant' && (
                      <button
                        onClick={() => handleCopy(m.id, m.content)}
                        className="mt-1 inline-flex items-center gap-1 text-[10px] text-slate-500 hover:text-[#0B1320] cursor-pointer px-1"
                      >
                        {copiedId === m.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copy
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ))
              )}

              {sending && (
                <div className="flex items-start">
                  <div className="px-3.5 py-2 rounded-2xl bg-slate-100 text-[11px] text-slate-500 animate-pulse">
                    Thinking...
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}

          {/* Input Bar (supports paperclip, drag-and-drop, & Ctrl+V screenshot paste) */}
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDraggingFile(true)
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleDrop}
            className={`p-3 border-t shrink-0 transition-colors ${
              isDraggingFile ? 'bg-sky-50 border-sky-400' : 'bg-white border-slate-200'
            }`}
          >
            <AttachmentChipsStrip
              items={pendingAttachments}
              onRemove={(localId) =>
                setPendingAttachments((prev) => prev.filter((item) => item.localId !== localId))
              }
            />
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (showQueue) setShowQueue(false)
                sendMessage(input)
              }}
              className="flex items-center gap-2"
            >
              <AttachmentTriggerButton
                disabled={sending}
                maxReached={pendingAttachments.length >= 3}
                onFilesSelected={handleFilesSelected}
              />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onPaste={handlePaste}
                placeholder={isDraggingFile ? 'Drop file to attach...' : 'Ask Apex AI or paste screenshot...'}
                disabled={sending}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={
                  sending ||
                  hasUploadingAttachment ||
                  (!input.trim() && !pendingAttachments.some((a) => a.status === 'ready'))
                }
                className="px-4 py-2.5 rounded-xl bg-[#0B1320] text-white text-xs font-semibold hover:bg-[#1a2740] disabled:opacity-40 cursor-pointer shrink-0"
              >
                Send
              </button>
            </form>
          </div>
        </BackgroundGradient>
      )}

      {/* Floating Launcher: compact Apex logo circle on mobile, full pill on desktop */}
      <BackgroundGradient
        containerClassName="rounded-full p-[2.5px] shadow-xl hover:scale-[1.03] transition-transform"
        gradientClassName="rounded-full"
        className="rounded-full bg-white"
      >
        <button
          onClick={() => (open ? handleClose() : setOpen(true))}
          className="flex items-center gap-2.5 p-2 md:pl-2.5 md:pr-4 md:py-2 text-[#0B1320] cursor-pointer"
          aria-label={open ? 'Close Apex AI' : 'Ask Apex AI'}
        >
          <div className="w-8 h-8 md:w-7 md:h-7 rounded-full border border-slate-200 bg-white flex items-center justify-center p-0.5 shrink-0">
            <Image
              src="/apex-logo-icon.png"
              alt="Apex AI"
              width={22}
              height={22}
              className="w-full h-full object-contain"
            />
          </div>
          <span className="hidden md:inline text-xs font-bold tracking-tight whitespace-nowrap">
            {open ? 'Close Apex AI' : 'Ask Apex AI'}
          </span>
        </button>
      </BackgroundGradient>
    </div>
  )
}
