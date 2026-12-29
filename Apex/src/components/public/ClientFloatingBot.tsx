'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import {
  X,
  ArrowDown,
  Phone,
  User,
  Mail,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  MoreHorizontal,
  Volume2,
  VolumeX,
  RotateCcw,
  Maximize2,
  Minimize2,
  MessageSquareOff,
} from 'lucide-react'
import { BackgroundGradient } from '@/components/ui/background-gradient'

type AdvisorFormState = 'NOT_OFFERED' | 'OFFERED' | 'DISMISSED' | 'SUBMITTED'

interface ClientMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  sender: 'USER' | 'AI' | 'HUMAN_ADMIN'
  createdAt?: string
}

interface SavedClientChat {
  id: string
  title: string
  sessionId: string | null
  messages: ClientMessage[]
  mode: 'AI' | 'HUMAN'
  hasLead: boolean
  advisorFormState: AdvisorFormState
  updatedAt: number
}

const MAX_SAVED_CHATS = 5
const QUEUE_TTL_MS = 14 * 24 * 60 * 60 * 1000 // 14 days
const QUEUE_STORAGE_KEY = 'apex_client_ai_chat_queue_v1'
const MUTE_STORAGE_KEY = 'apex_client_ai_muted_v1'

function playSoftChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(587.33, ctx.currentTime)
    gain.gain.setValueAtTime(0.04, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.26)
  } catch {
    // Ignore browser autoplay restrictions
  }
}

function loadChatQueue(): SavedClientChat[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(QUEUE_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const now = Date.now()
    return parsed
      .filter(
        (c): c is SavedClientChat =>
          Boolean(c && typeof c.id === 'string' && Array.isArray(c.messages)) &&
          now - (Number(c.updatedAt) || 0) < QUEUE_TTL_MS
      )
      .slice(0, MAX_SAVED_CHATS)
  } catch {
    return []
  }
}

function saveChatQueue(items: SavedClientChat[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      QUEUE_STORAGE_KEY,
      JSON.stringify(items.slice(0, MAX_SAVED_CHATS))
    )
  } catch {
    // Non-fatal storage quota error
  }
}

const STARTER_CHIPS = [
  'Explore Dubai projects',
  'Investment opportunities',
  'Payment plan options',
  'Talk to an advisor',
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
      const safe =
        href.startsWith('/collection') ||
        href.startsWith('/services') ||
        href.startsWith('/insights') ||
        href.startsWith('/about') ||
        href.startsWith('/contact')
      if (safe) {
        nodes.push(
          <Link
            key={`lnk_${keyIdx++}`}
            href={href}
            className="text-[#0B1320] underline decoration-[#0B1320]/40 underline-offset-2 font-medium hover:decoration-[#0B1320]"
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

export function ClientFloatingBot() {
  const pathname = usePathname()
  const isInternalRoute =
    pathname?.startsWith('/admin') || pathname?.startsWith('/agent')

  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ClientMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [mode, setMode] = useState<'AI' | 'HUMAN'>('AI')
  const [hasLead, setHasLead] = useState(false)
  const [advisorFormState, setAdvisorFormState] =
    useState<AdvisorFormState>('NOT_OFFERED')
  const [leadName, setLeadName] = useState('')
  const [leadPhone, setLeadPhone] = useState('')
  const [leadEmail, setLeadEmail] = useState('')
  const [leadWebsite, setLeadWebsite] = useState('') // honeypot
  const [leadSubmitting, setLeadSubmitting] = useState(false)
  const [leadError, setLeadError] = useState('')
  const [chatError, setChatError] = useState('')
  const [hydrated, setHydrated] = useState(false)
  const sendingRef = useRef(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [muted, setMuted] = useState(false)
  const [chatEnded, setChatEnded] = useState(false)
  const [showTranscriptForm, setShowTranscriptForm] = useState(false)
  const [transcriptEmail, setTranscriptEmail] = useState('')
  const [transcriptSending, setTranscriptSending] = useState(false)
  const [transcriptStatus, setTranscriptStatus] = useState('')
  const [chatQueue, setChatQueue] = useState<SavedClientChat[]>([])
  const [activeThreadId, setActiveThreadId] = useState<string>(
    () => `thread_${Date.now()}`
  )
  const activeSessionIdRef = useRef<string | null>(null)

  // Hydrate FIFO 5-chat queue & sound preference from localStorage
  useEffect(() => {
    setChatQueue(loadChatQueue())
    try {
      setMuted(window.localStorage.getItem(MUTE_STORAGE_KEY) === '1')
    } catch {
      // ignore
    }
  }, [])

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0')
      } catch {
        // ignore
      }
      return next
    })
    setShowMenu(false)
  }

  const handleSendTranscript = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!transcriptEmail.trim() || transcriptSending) return
    setTranscriptSending(true)
    setTranscriptStatus('')
    try {
      const res = await fetch('/api/public/ai/transcript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: transcriptEmail.trim() }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Could not send transcript.')
      setTranscriptStatus('Transcript sent to your email.')
      setTimeout(() => {
        setShowTranscriptForm(false)
        setTranscriptStatus('')
      }, 2000)
    } catch (err: any) {
      setTranscriptStatus(err?.message || 'Failed to send email.')
    } finally {
      setTranscriptSending(false)
    }
  }

  const handleEndChat = () => {
    setShowMenu(false)
    if (messages.length > 0) {
      upsertCurrentChatToQueue(messages, mode, hasLead, advisorFormState)
    }
    setChatEnded(true)
  }

  // Persist current conversation into FIFO queue (top 5 most recent, oldest evicted)
  const upsertCurrentChatToQueue = useCallback(
    (
      nextMessages: ClientMessage[],
      nextMode: 'AI' | 'HUMAN',
      nextHasLead: boolean,
      nextFormState: AdvisorFormState,
      nextSessionId?: string | null
    ) => {
      if (nextMessages.length === 0) return
      const firstUser = nextMessages.find((m) => m.sender === 'USER')
      const title = (firstUser?.content || 'New Conversation').slice(0, 60)
      const sid =
        nextSessionId !== undefined ? nextSessionId : activeSessionIdRef.current
      if (nextSessionId !== undefined) activeSessionIdRef.current = nextSessionId

      setChatQueue((prev) => {
        const filtered = prev.filter((item) => item.id !== activeThreadId)
        const updatedItem: SavedClientChat = {
          id: activeThreadId,
          title,
          sessionId: sid,
          messages: nextMessages,
          mode: nextMode,
          hasLead: nextHasLead,
          advisorFormState: nextFormState,
          updatedAt: Date.now(),
        }
        const next = [updatedItem, ...filtered].slice(0, MAX_SAVED_CHATS)
        saveChatQueue(next)
        return next
      })
    },
    [activeThreadId]
  )

  const handleStartNewChat = async () => {
    if (messages.length > 0) {
      upsertCurrentChatToQueue(messages, mode, hasLead, advisorFormState)
    }
    try {
      await fetch('/api/public/ai/chat', { method: 'DELETE' })
    } catch {
      // Non-fatal
    }
    activeSessionIdRef.current = null
    lastMessageIdRef.current = null
    setActiveThreadId(`thread_${Date.now()}`)
    setMessages([])
    setMode('AI')
    setHasLead(false)
    setAdvisorFormState('NOT_OFFERED')
    setChatError('')
    setLeadError('')
    setShowHistory(false)
    setShowMenu(false)
    setChatEnded(false)
    setShowTranscriptForm(false)
    isNearBottomRef.current = true
    setHasUnreadBelow(false)
  }

  const handleSelectSavedChat = (item: SavedClientChat) => {
    activeSessionIdRef.current = item.sessionId
    lastMessageIdRef.current =
      item.messages.length > 0 ? item.messages[item.messages.length - 1].id : null
    setActiveThreadId(item.id)
    setMessages(item.messages)
    setMode(item.mode)
    setHasLead(item.hasLead)
    setAdvisorFormState(item.advisorFormState)
    setChatError('')
    setLeadError('')
    setShowHistory(false)
    requestAnimationFrame(() => scrollToBottom('auto'))
  }

  const handleDeleteSavedChat = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    setChatQueue((prev) => {
      const next = prev.filter((item) => item.id !== id)
      saveChatQueue(next)
      return next
    })
  }

  // Conditional scroll state — NEVER yank user back down while reading older messages
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const isNearBottomRef = useRef(true)
  const [hasUnreadBelow, setHasUnreadBelow] = useState(false)
  const lastMessageIdRef = useRef<string | null>(null)

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior })
    isNearBottomRef.current = true
    setHasUnreadBelow(false)
  }, [])

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const nearBottom = distanceFromBottom < 80
    isNearBottomRef.current = nearBottom
    if (nearBottom) {
      setHasUnreadBelow(false)
    }
  }, [])

  const fetchSession = useCallback(async () => {
    // Avoid racing with an in-flight POST sendMessage (prevents "Thinking..." appearing under a polled reply)
    if (sendingRef.current) return
    try {
      const res = await fetch('/api/public/ai/chat', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      const incoming: ClientMessage[] = Array.isArray(data?.messages)
        ? data.messages
        : []
      const incomingLastId =
        incoming.length > 0 ? incoming[incoming.length - 1].id : null

      // Only update message state if messages actually changed (prevents unnecessary re-renders & scroll jumps)
      if (incomingLastId !== lastMessageIdRef.current) {
        const hadMessagesBefore = lastMessageIdRef.current !== null
        lastMessageIdRef.current = incomingLastId
        setMessages(incoming)

        if (hadMessagesBefore) {
          if (isNearBottomRef.current) {
            requestAnimationFrame(() => scrollToBottom('smooth'))
          } else {
            setHasUnreadBelow(true)
          }
        }
      }

      if (data?.session) {
        activeSessionIdRef.current = data.session.id
        const nextMode = data.session.mode === 'HUMAN' ? 'HUMAN' : 'AI'
        const nextHasLead = Boolean(data.session.hasLead)
        const nextFormState = (data.session.advisorFormState ||
          advisorFormState) as AdvisorFormState
        setMode((prev) => (prev === nextMode ? prev : nextMode))
        setHasLead(nextHasLead)
        if (data.session.advisorFormState) {
          setAdvisorFormState(nextFormState)
        }
        if (incoming.length > 0) {
          upsertCurrentChatToQueue(
            incoming,
            nextMode,
            nextHasLead,
            nextFormState,
            data.session.id
          )
        }
      }
    } catch {
      // Non-fatal background refresh error
    } finally {
      setHydrated(true)
    }
  }, [scrollToBottom, advisorFormState, upsertCurrentChatToQueue])

  // Load existing session once when widget first opens
  useEffect(() => {
    if (isInternalRoute || !open || hydrated) return
    void fetchSession().then(() => {
      requestAnimationFrame(() => scrollToBottom('auto'))
    })
  }, [isInternalRoute, open, hydrated, fetchSession, scrollToBottom])

  // Poll live human Admin replies every 4s while chat is open in HUMAN mode
  useEffect(() => {
    if (isInternalRoute || !open || mode !== 'HUMAN') return
    const timer = setInterval(() => {
      void fetchSession()
    }, 4000)
    return () => clearInterval(timer)
  }, [isInternalRoute, open, mode, fetchSession])

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim()
    if (!text || sending) return
    setChatError('')
    setInput('')

    const optimisticId = `tmp_${Date.now()}`
    const optimisticMsg: ClientMessage = {
      id: optimisticId,
      role: 'user',
      content: text,
      sender: 'USER',
    }
    lastMessageIdRef.current = optimisticId
    setMessages((prev) => [...prev, optimisticMsg])
    sendingRef.current = true
    setSending(true)
    // User explicitly sent a message, so scroll down once to show it
    requestAnimationFrame(() => scrollToBottom('smooth'))

    try {
      const res = await fetch('/api/public/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to send message right now.')
      }

      const nextMode: 'AI' | 'HUMAN' = data.mode === 'HUMAN' ? 'HUMAN' : 'AI'
      const nextHasLead = Boolean(data.hasLead || hasLead)
      const nextFormState = (data.advisorFormState ||
        advisorFormState) as AdvisorFormState

      if (data.mode === 'HUMAN') setMode('HUMAN')
      if (data.hasLead) setHasLead(true)
      if (data.advisorFormState) {
        setAdvisorFormState(nextFormState)
      }

      if (typeof data.reply === 'string' && data.reply.trim()) {
        const aiId = `ai_${Date.now()}`
        lastMessageIdRef.current = aiId
        const nextList: ClientMessage[] = [
          ...messages,
          optimisticMsg,
          {
            id: aiId,
            role: 'assistant',
            content: data.reply,
            sender: 'AI',
          },
        ]
        setMessages(nextList)
        upsertCurrentChatToQueue(
          nextList,
          nextMode,
          nextHasLead,
          nextFormState,
          data.sessionId ?? activeSessionIdRef.current
        )
        if (isNearBottomRef.current) {
          requestAnimationFrame(() => scrollToBottom('smooth'))
        } else {
          setHasUnreadBelow(true)
        }
        if (!muted) playSoftChime()
      } else {
        const nextList: ClientMessage[] = [...messages, optimisticMsg]
        upsertCurrentChatToQueue(
          nextList,
          nextMode,
          nextHasLead,
          nextFormState,
          data.sessionId ?? activeSessionIdRef.current
        )
      }
    } catch (err: any) {
      setChatError(err?.message || 'Connection issue. Please try again.')
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  const handleDismissLeadCard = async () => {
    setAdvisorFormState('DISMISSED')
    try {
      await fetch('/api/public/ai/chat', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DISMISS_ADVISOR_FORM' }),
      })
    } catch {
      // Non-fatal
    }
  }

  const handleSubmitLead = async (e: React.FormEvent) => {
    e.preventDefault()
    if (leadSubmitting) return
    setLeadError('')
    setLeadSubmitting(true)

    try {
      const res = await fetch('/api/public/ai/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: leadName.trim(),
          phone: leadPhone.trim(),
          email: leadEmail.trim() || undefined,
          website: leadWebsite,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || 'Please enter a valid name and mobile number.')
      }

      if (leadEmail.trim()) setTranscriptEmail(leadEmail.trim())
      setHasLead(true)
      setAdvisorFormState('SUBMITTED')
      const confirmId = `lead_ok_${Date.now()}`
      lastMessageIdRef.current = confirmId
      const confirmText = `Thank you, **${leadName.trim()}**. I've shared your details (**${leadPhone.trim()}**${leadEmail.trim() ? `, **${leadEmail.trim()}**` : ''}) with our advisory team, and they will reach out shortly. Feel free to keep asking any questions here in the meantime.`
      setMessages((prev) => [
        ...prev,
        {
          id: confirmId,
          role: 'assistant',
          content: confirmText,
          sender: 'AI',
        },
      ])
      if (isNearBottomRef.current) {
        requestAnimationFrame(() => scrollToBottom('smooth'))
      } else {
        setHasUnreadBelow(true)
      }
    } catch (err: any) {
      setLeadError(err?.message || 'Could not save your details.')
    } finally {
      setLeadSubmitting(false)
    }
  }

  const showAdvisorCard =
    !hasLead && advisorFormState === 'OFFERED'

  if (isInternalRoute) return null

  return (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+8.75rem)] sm:bottom-24 right-4 sm:right-8 z-50 flex flex-col items-end gap-3">
      {open && (
        <div data-lenis-prevent data-lenis-prevent-wheel data-lenis-prevent-touch>
        <BackgroundGradient
          containerClassName="rounded-3xl shadow-2xl transition-all duration-200"
          className={`${
            expanded
              ? 'w-[460px] max-w-[calc(100vw-2rem)] h-[640px] max-h-[calc(100vh-8rem)]'
              : 'w-[380px] max-w-[calc(100vw-2rem)] h-[520px] max-h-[calc(100vh-11rem)] sm:max-h-[calc(100vh-9rem)]'
          } rounded-[21px] overflow-hidden flex flex-col bg-white text-[#0B1320] transition-all duration-200`}
        >
          {/* Header — matches AgentFloatingBot style with left-arrow chat history toggle */}
          <div className="px-3.5 py-3 bg-white border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                aria-label={showHistory ? 'Back to chat' : 'View recent chats'}
                title={showHistory ? 'Back to chat' : `Recent chats (${chatQueue.length}/${MAX_SAVED_CHATS})`}
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                  showHistory
                    ? 'bg-[#0B1320] text-white border-[#0B1320]'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-[#0B1320] hover:border-slate-300'
                }`}
              >
                {showHistory ? (
                  <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  <ChevronLeft className="w-3.5 h-3.5" />
                )}
              </button>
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
                  {showHistory ? 'Recent Chats' : 'Apex AI'}
                </div>
                <div className="text-[11px] flex items-center gap-1.5 text-slate-500 truncate">
                  {showHistory ? (
                    <span>
                      Top {MAX_SAVED_CHATS} saved ({chatQueue.length}/{MAX_SAVED_CHATS})
                    </span>
                  ) : (
                    <>
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          mode === 'HUMAN' ? 'bg-amber-500' : 'bg-sky-500'
                        }`}
                      />
                      {mode === 'HUMAN'
                        ? 'Advisory Team Connected'
                        : 'Private Concierge'}
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="relative flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowMenu((v) => !v)}
                aria-label="Chat options"
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#0B1320] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-label={expanded ? 'Minimize chat' : 'Expand chat'}
                className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-500 hover:text-[#0B1320] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {expanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Apex AI"
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#0B1320] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              {showMenu && (
                <div className="absolute right-0 top-10 z-30 w-52 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 text-xs text-[#0B1320]">
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                  >
                    {muted ? (
                      <Volume2 className="w-3.5 h-3.5 text-slate-500" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    <span>{muted ? 'Unmute Sound' : 'Mute Sound'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false)
                      setShowTranscriptForm(true)
                      if (leadEmail && !transcriptEmail) setTranscriptEmail(leadEmail)
                    }}
                    className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                    <span>Email chat transcript</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleStartNewChat()}
                    className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    <span>Restart conversation</span>
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={handleEndChat}
                    className="w-full px-3.5 py-2 flex items-center gap-2.5 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left font-medium"
                  >
                    <MessageSquareOff className="w-3.5 h-3.5" />
                    <span>End chat</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {showTranscriptForm && (
            <form
              onSubmit={handleSendTranscript}
              className="px-3.5 py-2.5 bg-[#FAF9F7] border-b border-slate-200/80 space-y-2 shrink-0"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#0B1320]">
                  Email chat transcript
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowTranscriptForm(false)
                    setTranscriptStatus('')
                  }}
                  className="text-[10px] text-slate-400 hover:text-[#0B1320] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  required
                  value={transcriptEmail}
                  onChange={(e) => setTranscriptEmail(e.target.value)}
                  placeholder="Enter your email"
                  style={{ backgroundColor: '#FFFFFF', color: '#0B1320' }}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#0B1320]/50"
                />
                <button
                  type="submit"
                  disabled={transcriptSending}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1320] text-white text-[11px] font-semibold hover:bg-[#1a2740] disabled:opacity-50 cursor-pointer"
                >
                  {transcriptSending ? 'Sending...' : 'Send'}
                </button>
              </div>
              {transcriptStatus && (
                <p className="text-[10px] text-slate-600">{transcriptStatus}</p>
              )}
            </form>
          )}

          {/* Chat History Queue Drawer (Top 5 FIFO Chats) */}
          {showHistory ? (
            <div
              data-lenis-prevent
              data-lenis-prevent-wheel
              data-lenis-prevent-touch
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-white p-3.5 space-y-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <button
                type="button"
                onClick={() => void handleStartNewChat()}
                className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#0B1320] text-white text-xs font-semibold hover:bg-[#1a2740] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Start New Chat</span>
              </button>

              {chatQueue.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No recent conversations yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {chatQueue.slice(0, MAX_SAVED_CHATS).map((item, idx) => {
                    const isActive = item.id === activeThreadId
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectSavedChat(item)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            handleSelectSavedChat(item)
                          }
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                          isActive
                            ? 'bg-slate-100/90 border-[#0B1320]/30'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">
                              #{idx + 1}
                            </span>
                            <span className="text-xs font-semibold text-[#0B1320] truncate">
                              {item.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
                            <span>{item.messages.length} msgs</span>
                            <span>·</span>
                            <span>
                              {new Date(item.updatedAt).toLocaleDateString([], {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                            {item.mode === 'HUMAN' && (
                              <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">
                                Advisor
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSavedChat(e, item.id)}
                          aria-label="Remove chat from history"
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
              <p className="text-[10px] text-slate-400 text-center pt-1">
                Shows your 5 most recent conversations. Older chats rotate out automatically.
              </p>
            </div>
          ) : (
            <>
          {/* Scrollable Messages Area — clean hidden scrollbar, full wheel/touch scrolling */}
          <div className="relative flex-1 min-h-0 bg-white">
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              data-lenis-prevent
              data-lenis-prevent-wheel
              data-lenis-prevent-touch
              className="h-full overflow-y-auto overscroll-contain px-4 py-3.5 space-y-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {messages.length === 0 && (
                <div className="space-y-3">
                  <div className="rounded-2xl rounded-tl-sm bg-slate-100/85 px-3.5 py-2.5 text-xs leading-relaxed text-[#0B1320]">
                    Welcome to <strong className="font-semibold">Apex Pacific Holdings</strong>. How may I assist you with our international residences and investment opportunities today?
                  </div>
                  <div className="flex flex-col items-start gap-2">
                    {STARTER_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => void sendMessage(chip)}
                        className="text-xs font-medium px-3.5 py-2 rounded-full bg-white border border-slate-200 text-[#0B1320] hover:border-[#0B1320]/40 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => {
                const isUser = msg.sender === 'USER'
                const isHumanAdmin = msg.sender === 'HUMAN_ADMIN'
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    {isHumanAdmin && (
                      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0B1320]/70 mb-1 px-1">
                        Apex Advisor
                      </span>
                    )}
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-[#0B1320] text-white rounded-tr-sm'
                          : isHumanAdmin
                            ? 'bg-[#F8F6F2] border border-[#0B1320]/15 text-[#0B1320] rounded-tl-sm'
                            : 'bg-slate-100/85 text-[#0B1320] rounded-tl-sm'
                      }`}
                    >
                      {isUser ? msg.content : renderFormattedText(msg.content)}
                    </div>
                  </div>
                )
              })}

              {sending && (
                <div className="flex items-start">
                  <div className="rounded-2xl rounded-tl-sm bg-slate-100/85 px-3.5 py-2.5 text-xs text-slate-500">
                    {mode === 'HUMAN' ? 'Sending to advisor...' : 'Thinking...'}
                  </div>
                </div>
              )}

              {/* Contextual Luxury Advisor Connection Card (only shown when AI identifies meaningful interest) */}
              {showAdvisorCard && (
                <form
                  onSubmit={handleSubmitLead}
                  className="rounded-2xl bg-[#FAF9F7] border border-[#0B1320]/12 p-4 space-y-3 shadow-sm transition-all duration-300"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#0B1320]/55">
                        Private Advisory
                      </div>
                      <div className="text-xs font-semibold text-[#0B1320] mt-0.5 leading-snug">
                        Connect with an Apex Property Advisor
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDismissLeadCard()}
                      className="text-[11px] text-slate-400 hover:text-[#0B1320] transition-colors cursor-pointer shrink-0"
                    >
                      Maybe later
                    </button>
                  </div>

                  {/* Honeypot */}
                  <input
                    type="text"
                    name="website"
                    value={leadWebsite}
                    onChange={(e) => setLeadWebsite(e.target.value)}
                    className="hidden"
                    tabIndex={-1}
                    autoComplete="off"
                  />

                  <div className="space-y-2">
                    <div className="relative">
                      <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        value={leadName}
                        onChange={(e) => setLeadName(e.target.value)}
                        placeholder="Full name"
                        style={{ backgroundColor: '#FFFFFF', color: '#0B1320' }}
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#0B1320]/50"
                      />
                    </div>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="tel"
                        required
                        value={leadPhone}
                        onChange={(e) => setLeadPhone(e.target.value)}
                        placeholder="Mobile / WhatsApp (with country code)"
                        style={{ backgroundColor: '#FFFFFF', color: '#0B1320' }}
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#0B1320]/50"
                      />
                    </div>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        value={leadEmail}
                        onChange={(e) => setLeadEmail(e.target.value)}
                        placeholder="Email address (optional)"
                        style={{ backgroundColor: '#FFFFFF', color: '#0B1320' }}
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#0B1320]/50"
                      />
                    </div>
                  </div>

                  {leadError && (
                    <p className="text-[11px] text-rose-600">{leadError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={leadSubmitting}
                    className="w-full py-2.5 rounded-xl bg-[#0B1320] text-white text-xs font-semibold tracking-wide hover:bg-[#1a2740] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {leadSubmitting ? 'Connecting...' : 'Request Private Callback'}
                  </button>
                  <p className="text-[10px] text-slate-500 text-center leading-tight">
                    Your details are shared only with your assigned Apex Pacific advisor.
                  </p>
                </form>
              )}

              {hasLead && (
                <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 py-0.5">
                  <Check className="w-3 h-3 text-[#0B1320]/60" />
                  <span>Contact details shared with your advisor</span>
                </div>
              )}

              {chatError && (
                <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {chatError}
                </div>
              )}
            </div>

            {/* Subtle Scroll-to-Latest Pill (only appears when user scrolled up and a new message arrives) */}
            {hasUnreadBelow && (
              <button
                type="button"
                onClick={() => scrollToBottom('smooth')}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0B1320] text-white text-[11px] font-medium shadow-lg hover:bg-[#1a2740] transition-all cursor-pointer"
              >
                <span>New message</span>
                <ArrowDown className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Text-only Input — or End Chat banner */}
          {chatEnded ? (
            <div className="p-3.5 border-t border-slate-200/80 bg-[#FAF9F7] text-center space-y-2 shrink-0">
              <p className="text-xs text-slate-600">
                This conversation has ended. It remains saved in your recent chats.
              </p>
              <button
                type="button"
                onClick={() => void handleStartNewChat()}
                className="px-4 py-2 rounded-xl bg-[#0B1320] text-white text-xs font-semibold hover:bg-[#1a2740] cursor-pointer transition-colors"
              >
                Start New Conversation
              </button>
            </div>
          ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void sendMessage(input)
            }}
            className="p-3 border-t border-slate-200/80 bg-white flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1000}
              style={{ backgroundColor: '#FFFFFF', color: '#0B1320' }}
              placeholder={
                mode === 'HUMAN'
                  ? 'Write a message to our advisor...'
                  : 'Ask Apex AI...'
              }
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#0B1320]/50"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="px-4 py-2.5 rounded-xl bg-[#0B1320] text-white text-xs font-semibold hover:bg-[#1a2740] disabled:opacity-40 cursor-pointer shrink-0 transition-colors"
            >
              Send
            </button>
          </form>
          )}
            </>
          )}
        </BackgroundGradient>
        </div>
      )}

      {/* Floating Launcher — gentle floating shadow & hover lift with Apex logo */}
      <BackgroundGradient
        containerClassName="rounded-full p-[2.5px] shadow-[0_12px_36px_rgba(11,19,32,0.35)] hover:scale-[1.06] hover:-translate-y-0.5 transition-all duration-300"
        gradientClassName="rounded-full"
        className="rounded-full bg-white"
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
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
