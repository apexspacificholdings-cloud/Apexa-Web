'use client'

import React, { useState } from 'react'
import {
  MessageSquare,
  Send,
  CheckCircle2,
  Clock,
  AlertCircle,
  HelpCircle,
  Mail,
  ChevronDown,
  ChevronUp,
  Building,
  Headphones,
} from 'lucide-react'
import AgentLayoutShell from './AgentLayoutShell'
import ApexAiCrmChatbox from './ApexAiCrmChatbox'

export interface SupportReply {
  id: string
  senderEmail: string | null
  body: string
  direction: string
  deliveryStatus: string
  subject: string | null
}

export interface SupportEnquiry {
  id: string
  enquiryRef: string
  subject: string | null
  message: string | null
  serviceInterest: string | null
  status: string
  submittedAt: string
  replies: SupportReply[]
}

interface AgentMessagesClientProps {
  agent: {
    id: string
    agentCode: string
    name: string
    email?: string
    phone?: string
    avatarUrl?: string | null
    agencyName?: string | null
    verificationStatus: string
  }
  initialEnquiries: SupportEnquiry[]
}

export default function AgentMessagesClient({
  agent,
  initialEnquiries,
}: AgentMessagesClientProps) {
  const [enquiries, setEnquiries] = useState<SupportEnquiry[]>(initialEnquiries)
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('Mandate Listing Review')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(
    initialEnquiries[0]?.id || null
  )

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!subject.trim() || !message.trim()) {
      setError('Please provide both a subject and your inquiry message.')
      return
    }

    setSubmitting(true)
    setError(null)
    setSuccess(null)

    try {
      const res = await fetch('/api/agent/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: subject.trim(),
          category,
          message: message.trim(),
        }),
      })

      const data = await res.json()
      if (res.ok) {
        setSuccess(`Advisory ticket ${data.enquiryRef} submitted. An executive advisor will review and respond.`)
        setSubject('')
        setMessage('')

        // Refresh inquiries list
        const refreshRes = await fetch('/api/agent/support')
        if (refreshRes.ok) {
          const refData = await refreshRes.json()
          setEnquiries(refData.enquiries)
        }
      } else {
        setError(data.error || 'Failed to submit inquiry')
      }
    } catch (err) {
      setError('An unexpected network error occurred.')
    } finally {
      setSubmitting(false)
    }
  }

  function getStatusBadge(status: string) {
    switch (status) {
      case 'CLOSED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-300">
            Resolved & Closed
          </span>
        )
      case 'IN_PROGRESS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-100 text-sky-800 border border-sky-300">
            <Clock className="w-3 h-3 text-sky-600" />
            Under Advisory Review
          </span>
        )
      case 'NEW':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-300">
            <Clock className="w-3 h-3 text-amber-600" />
            Logged & Awaiting Response
          </span>
        )
    }
  }

  return (
    <AgentLayoutShell agent={agent}>
      <div className="w-full space-y-8 font-sans">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#0B1320]/10">
          <div>
            <div className="flex items-center gap-2">
              <Headphones className="w-6 h-6 text-[#0B1320]/80" />
              <h1 className="text-2xl sm:text-3xl font-serif text-[#0B1320]">
                Advisory Support & Communications
              </h1>
            </div>
            <p className="text-xs text-[#0B1320]/60 mt-1">
              Direct liaison desk with Apex Pacific Holdings administration, compliance officers, and deal coordinators.
            </p>
          </div>

          <div className="text-xs text-[#0B1320]/70 flex items-center gap-2 bg-white px-3.5 py-2 rounded-lg border border-[#0B1320]/10 shadow-sm">
            <Mail className="w-4 h-4 text-[#0B1320]/50" />
            <span>advisory@apexpacificholdings.com</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* New Ticket Form (5 cols) */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-[#0B1320]/10 shadow-sm p-6 space-y-4">
            <div>
              <h2 className="text-sm font-serif font-semibold text-[#0B1320]">
                Submit Advisory Request
              </h2>
              <p className="text-xs text-[#0B1320]/50 mt-0.5">
                Send confidential messages regarding mandates, legal reviews, or settlement verifications.
              </p>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#0B1320] mb-1">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Title Deed Verification Query"
                  className="w-full max-h-72 overflow-y-auto resize-y px-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] text-xs placeholder-[#0B1320]/40 focus:outline-none focus:ring-1 focus:ring-[#0B1320]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0B1320] mb-1">
                  Inquiry Topic
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] text-xs focus:outline-none focus:ring-1 focus:ring-[#0B1320]"
                >
                  <option value="Mandate Listing Review">Mandate Listing Review</option>
                  <option value="Commission & Settlement Remittance">Commission & Settlement Remittance</option>
                  <option value="Legal & KYC Compliance">Legal & KYC Compliance</option>
                  <option value="Exclusive Mandate Agreements">Exclusive Mandate Agreements</option>
                  <option value="Platform Assistance">Platform Assistance</option>
                </select>
              </div>

              <div>
                <div className="mb-2">
                  <ApexAiCrmChatbox
                    mode="admin_message"
                    defaultChannel="INTERNAL"
                    includeKbSearch={false}
                    previousThread={(() => {
                      const activeThread = enquiries.find(
                        (item) => item.id === expandedId
                      )
                      if (!activeThread) return undefined
                      const repliesText = activeThread.replies
                        .slice(-3)
                        .map((r) => `Admin Reply: ${r.body}`)
                        .join('\n')
                      return [
                        `Topic: ${category}`,
                        `Subject: ${activeThread.subject || 'Support Request'}`,
                        `Message: ${activeThread.message || ''}`,
                        repliesText,
                      ]
                        .filter(Boolean)
                        .join('\n')
                        .slice(0, 3500)
                    })()}
                    onInsert={(draft) => {
                      if (draft.subject) setSubject(draft.subject)
                      setMessage(draft.message)
                    }}
                  />
                </div>
                <label className="block text-xs font-medium text-[#0B1320] mb-1">
                  Detailed Message *
                </label>
                <textarea
                  required
                  rows={8}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onWheel={(e) => {
                    const el = e.currentTarget
                    if (el.scrollHeight > el.clientHeight) {
                      e.stopPropagation()
                    }
                  }}
                  data-lenis-prevent
                  placeholder="Detail your request, property reference code, or specific adjustment needed..."
                  className="w-full min-h-[160px] max-h-96 overflow-y-auto overscroll-contain resize-y px-3.5 py-2.5 rounded-lg border border-[#0B1320]/20 bg-white text-[#0B1320] text-xs placeholder-[#0B1320]/40 focus:outline-none focus:ring-1 focus:ring-[#0B1320]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-[#0B1320] text-white text-xs font-medium hover:bg-[#0B1320]/90 transition shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Transmitting...' : 'Dispatch Message'}</span>
              </button>
            </form>
          </div>

          {/* Conversation History & Previous Inquiries (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            <div>
              <h2 className="text-sm font-serif font-semibold text-[#0B1320]">
                Communications & Inquiry Threads
              </h2>
              <p className="text-xs text-[#0B1320]/50 mt-0.5">
                Past inquiries submitted to the administrative desk with official responses.
              </p>
            </div>

            {enquiries.length === 0 ? (
              <div className="p-12 bg-white rounded-xl border border-[#0B1320]/10 text-center space-y-2 shadow-sm">
                <MessageSquare className="w-8 h-8 text-[#0B1320]/20 mx-auto" />
                <p className="text-xs text-[#0B1320]/50">
                  No communication threads logged yet. Submit a message on the left to connect with our advisory desk.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {enquiries.map((item) => {
                  const isExpanded = expandedId === item.id
                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-xl border border-[#0B1320]/10 shadow-sm overflow-hidden transition"
                    >
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        className="w-full p-4 sm:p-5 flex items-start justify-between gap-4 text-left hover:bg-[#0B1320]/[0.01]"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] font-semibold text-[#0B1320]/70">
                              {item.enquiryRef}
                            </span>
                            {getStatusBadge(item.status)}
                          </div>
                          <h3 className="text-xs font-bold text-[#0B1320]">
                            {item.subject || 'Support Request'}
                          </h3>
                          <p className="text-[10px] text-[#0B1320]/40 font-mono">
                            Logged: {new Date(item.submittedAt).toLocaleString()}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 pt-1 text-[#0B1320]/50">
                          {item.replies.length > 0 && (
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                              {item.replies.length} {item.replies.length === 1 ? 'Reply' : 'Replies'}
                            </span>
                          )}
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="px-5 pb-5 pt-2 border-t border-[#0B1320]/5 space-y-4 bg-slate-50/50">
                          {/* Original Message */}
                          <div className="p-3.5 bg-white rounded-lg border border-[#0B1320]/10 space-y-1">
                            <span className="text-[10px] uppercase font-mono text-[#0B1320]/50 font-semibold block">
                              Your Message
                            </span>
                            <p className="text-xs text-[#0B1320]/80 whitespace-pre-wrap leading-relaxed">
                              {item.message}
                            </p>
                          </div>

                          {/* Admin Replies */}
                          {item.replies.length > 0 ? (
                            <div className="space-y-3">
                              <span className="text-[10px] uppercase font-mono text-emerald-800 font-semibold block">
                                Administration Response
                              </span>
                              {item.replies.map((reply) => (
                                <div
                                  key={reply.id}
                                  className="p-3.5 bg-emerald-50/60 rounded-lg border border-emerald-200 space-y-1"
                                >
                                  <div className="flex items-center justify-between text-[11px] text-emerald-900 font-semibold">
                                    <span>Apex Pacific Executive Desk</span>
                                    <span className="text-[10px] font-mono text-emerald-700/60 font-normal">
                                      Official Reply
                                    </span>
                                  </div>
                                  <p className="text-xs text-emerald-950 whitespace-pre-wrap leading-relaxed">
                                    {reply.body}
                                  </p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[11px] text-[#0B1320]/50 italic">
                              Our advisory team has received your ticket and is preparing a formal response.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </AgentLayoutShell>
  )
}
