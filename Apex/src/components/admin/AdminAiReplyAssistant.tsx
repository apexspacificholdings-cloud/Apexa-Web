'use client'

import React, { useState } from 'react'
import { Sparkles, FileText, ArrowDownToLine, Copy, Check, Loader2, X, AlertCircle } from 'lucide-react'
import { useAiStatus } from '@/hooks/useAiStatus'
import { ApexAiLogoIcon, APEX_AI_BUTTON_CLASS, APEX_AI_BUTTON_STYLE } from '@/components/ai/ApexAiButton'

interface AdminAiReplyAssistantProps {
  leadId?: string | null
  previousThread: string
  variant?: 'light' | 'dark'
  onInsert: (draft: { subject: string; message: string }) => void
}

export default function AdminAiReplyAssistant({
  leadId,
  previousThread,
  variant = 'light',
  onInsert,
}: AdminAiReplyAssistantProps) {
  const aiStatus = useAiStatus()
  const [open, setOpen] = useState(false)
  const [instruction, setInstruction] = useState('')
  const [loading, setLoading] = useState(false)
  const [summarizing, setSummarizing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<{
    subject: string
    message: string
    suggestedNextStep: string
  } | null>(null)
  const [summary, setSummary] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const aiUnavailable = !aiStatus.loading && !aiStatus.text
  const isDark = variant === 'dark'

  async function callDraftApi(agentNote: string) {
    const res = await fetch('/api/ai/crm-draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        mode: 'admin_reply',
        ...(leadId ? { leadId } : {}),
        channel: 'EMAIL',
        agentNote,
        previousThread: previousThread.slice(0, 3800),
      }),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) {
      throw new Error(data?.error || `AI request failed (${res.status})`)
    }
    return data as { subject: string; message: string; suggestedNextStep: string }
  }

  async function handleGenerateDraft() {
    const note = instruction.trim() || 'Draft a polite, clear reply addressing the client enquiry and proposing next steps.'
    setLoading(true)
    setError(null)
    try {
      const data = await callDraftApi(note)
      setDraft(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate reply.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSummarize() {
    setSummarizing(true)
    setError(null)
    try {
      const data = await callDraftApi(
        'Summarize this enquiry and conversation thread concisely (key client intent, properties mentioned, and current status). Put the concise summary in "message" and the recommended next action in "suggestedNextStep".'
      )
      setSummary(`${data.message}${data.suggestedNextStep ? `\n\nNext step: ${data.suggestedNextStep}` : ''}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to summarize thread.')
    } finally {
      setSummarizing(false)
    }
  }

  async function handleCopy() {
    if (!draft) return
    try {
      await navigator.clipboard.writeText(
        draft.subject ? `Subject: ${draft.subject}\n\n${draft.message}` : draft.message
      )
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Could not copy to clipboard.')
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          disabled={aiUnavailable}
          className={APEX_AI_BUTTON_CLASS}
          style={APEX_AI_BUTTON_STYLE}
        >
          <ApexAiLogoIcon size={14} />
          <span>Apex AI — Draft Reply</span>
        </button>

        <button
          type="button"
          onClick={handleSummarize}
          disabled={aiUnavailable || summarizing}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition cursor-pointer disabled:opacity-50 ${
            isDark
              ? 'border border-white/15 bg-[#070E1C] text-[#7DD3FC] hover:border-[#7DD3FC]/50'
              : 'border border-black/15 bg-white text-[#0B1320] hover:bg-slate-50'
          }`}
        >
          {summarizing ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <FileText className="w-3 h-3" />
          )}
          <span>{summarizing ? 'Summarizing...' : 'Summarize Thread'}</span>
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {summary && (
        <div
          className={`rounded-lg p-3 text-[11px] leading-relaxed whitespace-pre-wrap relative ${
            isDark
              ? 'bg-[#070E1C] border border-[#7DD3FC]/30 text-gray-200'
              : 'bg-[#F5EFE6] border border-[#D8D0C5] text-[#0B1325]'
          }`}
        >
          <button
            type="button"
            onClick={() => setSummary(null)}
            className="absolute top-2 right-2 opacity-60 hover:opacity-100 cursor-pointer"
            aria-label="Close summary"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          <p className="font-semibold uppercase tracking-wider text-[10px] mb-1 opacity-75">
            Thread Summary
          </p>
          {summary}
        </div>
      )}

      {open && (
        <div
          className={`rounded-lg p-3 space-y-2.5 ${
            isDark
              ? 'bg-[#070E1C] border border-white/15 text-white'
              : 'bg-[#FAF8F5] border border-[#D8D0C5] text-[#0B1325]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Apex AI Reply Assistant
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                setDraft(null)
              }}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Optional instruction (e.g. Confirm viewing availability & ask for budget)"
              className={`flex-1 rounded-md px-2.5 py-1.5 text-xs focus:outline-none ${
                isDark
                  ? 'bg-[#040810] border border-white/15 text-white placeholder-gray-500'
                  : 'bg-white border border-[#D8D0C5] text-[#0B1325] placeholder-slate-400'
              }`}
            />
            <button
              type="button"
              onClick={handleGenerateDraft}
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0B1325] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#16223F] disabled:opacity-50 cursor-pointer border border-white/15"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{loading ? 'Drafting...' : 'Generate'}</span>
            </button>
          </div>

          {draft && (
            <div
              className={`rounded-md p-2.5 space-y-2 text-xs ${
                isDark ? 'bg-[#040810] border border-white/10' : 'bg-white border border-[#D8D0C5]'
              }`}
            >
              {draft.subject && (
                <p className="font-semibold">Subject: {draft.subject}</p>
              )}
              <p className="whitespace-pre-wrap leading-relaxed opacity-90 max-h-40 overflow-y-auto">
                {draft.message}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    isDark ? 'border border-white/15 text-gray-200' : 'border border-[#D8D0C5] text-[#0B1325]'
                  }`}
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onInsert({ subject: draft.subject, message: draft.message })
                  }}
                  className="inline-flex items-center gap-1 rounded bg-[#F5EFE6] px-2.5 py-1 text-[11px] font-semibold text-[#0B1325] hover:bg-[#EDE4D6] cursor-pointer"
                >
                  <ArrowDownToLine className="w-3 h-3" />
                  <span>Insert into Reply</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
