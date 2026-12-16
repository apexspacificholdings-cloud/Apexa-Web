'use client'

import React, { useState } from 'react'
import {
  Sparkles,
  Copy,
  Check,
  ArrowDownToLine,
  Loader2,
  X,
  AlertCircle,
} from 'lucide-react'
import { useAiStatus } from '@/hooks/useAiStatus'
import { ApexAiLogoIcon, APEX_AI_BUTTON_CLASS, APEX_AI_BUTTON_STYLE } from '@/components/ai/ApexAiButton'

export type CrmDraftMode = 'lead_followup' | 'admin_message'
export type CrmChannel = 'EMAIL' | 'WHATSAPP' | 'CALL_SCRIPT' | 'INTERNAL'

export interface GeneratedCrmDraft {
  subject: string
  message: string
  suggestedNextStep: string
  channel: CrmChannel
}

interface ApexAiCrmChatboxProps {
  mode: CrmDraftMode
  leadId?: string
  defaultChannel?: CrmChannel
  previousThread?: string
  includeKbSearch?: boolean
  buttonLabel?: string
  placeholder?: string
  panelClassName?: string
  onInsert: (draft: GeneratedCrmDraft) => void
}

const CHANNEL_OPTIONS: Array<{ value: CrmChannel; label: string }> = [
  { value: 'EMAIL', label: 'Email' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'CALL_SCRIPT', label: 'Call Script' },
  { value: 'INTERNAL', label: 'Internal Note' },
]

export default function ApexAiCrmChatbox({
  mode,
  leadId,
  defaultChannel = mode === 'admin_message' ? 'INTERNAL' : 'EMAIL',
  previousThread,
  includeKbSearch = mode === 'lead_followup',
  buttonLabel = 'Apex AI',
  placeholder,
  panelClassName,
  onInsert,
}: ApexAiCrmChatboxProps) {
  const aiStatus = useAiStatus()
  const [open, setOpen] = useState(false)
  const [channel, setChannel] = useState<CrmChannel>(defaultChannel)
  const [agentNote, setAgentNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<GeneratedCrmDraft | null>(null)
  const [copied, setCopied] = useState(false)
  const [inserted, setInserted] = useState(false)

  const aiUnavailable = !aiStatus.loading && !aiStatus.text

  function handleClose() {
    setOpen(false)
    setAgentNote('')
    setDraft(null)
    setError(null)
    setCopied(false)
    setInserted(false)
  }

  async function handleGenerate(e?: React.FormEvent) {
    if (e) e.preventDefault()
    const trimmed = agentNote.trim()
    if (trimmed.length < 2) {
      setError('Enter a short note or instruction (at least 2 characters).')
      return
    }

    setLoading(true)
    setError(null)
    setInserted(false)
    setCopied(false)

    try {
      const res = await fetch('/api/ai/crm-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-ai-portal': 'agent',
        },
        credentials: 'include',
        body: JSON.stringify({
          mode,
          ...(leadId ? { leadId } : {}),
          channel,
          agentNote: trimmed,
          includeKbSearch,
          ...(previousThread ? { previousThread } : {}),
        }),
      })

      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || `Failed to generate draft (${res.status})`)
      }

      setDraft({
        subject: data.subject || '',
        message: data.message || '',
        suggestedNextStep: data.suggestedNextStep || '',
        channel,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate draft.')
    } finally {
      setLoading(false)
    }
  }

  async function handleCopy() {
    if (!draft) return
    const text = draft.subject
      ? `Subject: ${draft.subject}\n\n${draft.message}`
      : draft.message
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Could not copy to clipboard. Please copy manually.')
    }
  }

  function handleInsert() {
    if (!draft) return
    onInsert(draft)
    setInserted(true)
    setTimeout(() => setInserted(false), 2500)
  }

  const defaultPlaceholder =
    mode === 'lead_followup'
      ? 'e.g., Follow up on Dubai Marina shortlist and propose a viewing on Thursday afternoon'
      : 'e.g., Ask Admin to confirm client commission split or expedite mandate review'

  return (
    <div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => (open ? handleClose() : setOpen(true))}
          disabled={aiUnavailable}
          title={
            aiUnavailable
              ? 'Apex AI is currently not configured'
              : 'Draft a tailored message with Apex AI'
          }
          className={APEX_AI_BUTTON_CLASS}
          style={APEX_AI_BUTTON_STYLE}
        >
          <ApexAiLogoIcon size={15} />
          <span>{buttonLabel}</span>
        </button>
        {aiUnavailable && (
          <span className="text-[11px] text-[#64748B]">
            AI provider not configured
          </span>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Apex AI Assistant"
          data-lenis-prevent
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className={
            panelClassName ||
            'fixed right-4 top-20 z-50 flex max-h-[calc(100dvh-11rem)] w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-[#D8D0C5] bg-[#FAF8F5] shadow-2xl overscroll-contain'
          }
        >
          <div className="flex items-center justify-between bg-[#0B1325] px-4 py-3 text-white shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white">
                <ApexAiLogoIcon size={17} />
              </span>
              <div>
                <p className="text-xs font-semibold text-white">
                  Apex AI Assistant
                </p>
                <p className="text-[11px] text-white/70">
                  {mode === 'lead_followup'
                    ? 'Grounded in this lead’s CRM history'
                    : 'Draft a concise message to Admin'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Apex AI chatbox"
              className="rounded-md p-1 text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            data-lenis-prevent
            className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4"
          >
            {mode === 'lead_followup' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#475569]">
                  Channel:
                </span>
                {CHANNEL_OPTIONS.filter((opt) => opt.value !== 'INTERNAL').map(
                  (opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setChannel(opt.value)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                        channel === opt.value
                          ? 'bg-[#0B1325] text-white'
                          : 'border border-[#D8D0C5] bg-white text-[#0B1325] hover:bg-[#F5EFE6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                )}
              </div>
            )}

            <div>
              <textarea
                rows={3}
                value={agentNote}
                onChange={(e) => setAgentNote(e.target.value)}
                placeholder={placeholder || defaultPlaceholder}
                className="w-full resize-y overflow-y-auto rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-xs text-[#0B1325] placeholder:text-[#94A3B8] focus:border-[#0B1325] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#64748B]">
                Review & edit before sending.
              </span>
              <button
                type="button"
                onClick={() => handleGenerate()}
                disabled={loading || aiUnavailable}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1325] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#16223F] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Drafting...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Generate Draft</span>
                  </>
                )}
              </button>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {draft && (
              <div className="space-y-2.5 rounded-xl border border-[#D8D0C5] bg-white p-3">
                {draft.subject && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Subject
                    </p>
                    <p className="text-xs font-semibold text-[#0B1325]">
                      {draft.subject}
                    </p>
                  </div>
                )}

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Draft Message
                  </p>
                  <div
                    data-lenis-prevent
                    className="mt-1 max-h-44 overflow-y-auto overscroll-contain whitespace-pre-wrap text-xs leading-relaxed text-[#1E293B] pr-1"
                  >
                    {draft.message}
                  </div>
                </div>

                {draft.suggestedNextStep && (
                  <div className="rounded-md bg-[#F5EFE6] px-2.5 py-1.5 text-[11px] text-[#0B1325]">
                    <span className="font-semibold">Suggested next step: </span>
                    {draft.suggestedNextStep}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D8D0C5] bg-white px-2.5 py-1 text-xs font-medium text-[#0B1325] transition hover:bg-[#F5EFE6]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#0B1325]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleInsert}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1325] px-2.5 py-1 text-xs font-medium text-white transition hover:bg-[#16223F]"
                  >
                    {inserted ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Inserted</span>
                      </>
                    ) : (
                      <>
                        <ArrowDownToLine className="h-3.5 w-3.5" />
                        <span>Insert into Message Box</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
