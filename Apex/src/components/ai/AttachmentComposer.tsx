'use client'

import React, { useRef } from 'react'
import {
  Paperclip,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileText,
  Image as ImageIcon,
  ExternalLink,
} from 'lucide-react'

export interface PendingAttachmentItem {
  localId: string
  attachmentId?: string
  fileName: string
  mimeType: string
  sizeBytes: number
  progress: number
  status: 'uploading' | 'verifying' | 'ready' | 'error'
  error?: string
}

export interface SentAttachmentBadge {
  id: string
  fileName: string
  mimeType?: string | null
  detectedMime?: string | null
  sizeBytes?: number | null
  summary?: string | null
}

export const ACCEPT_ATTACHMENT_ATTR =
  'image/jpeg,image/png,image/webp,image/avif,application/pdf,.docx,.txt,.md,.markdown'

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function isImageMime(mime?: string | null, fileName?: string): boolean {
  if (mime && mime.startsWith('image/')) return true
  return /\.(png|jpe?g|webp|avif)$/i.test(fileName || '')
}

/**
 * Runs the 3-step private R2 upload flow for a single file:
 * 1. POST /api/ai/attachments/presign (gets 5-min staging PUT URL)
 * 2. XHR PUT directly to Cloudflare R2 (real upload progress, zero Next.js RAM load)
 * 3. POST /api/ai/attachments/:id/confirm (server verifies magic bytes & promotes to ai-verified/)
 */
export async function uploadAiAttachment(
  file: File,
  opts: {
    portal?: 'agent' | 'admin'
    onUpdate: (patch: Partial<PendingAttachmentItem>) => void
  }
): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.portal === 'agent' ? { 'x-ai-portal': 'agent' } : {}),
  }

  // Step 1: Presign staging upload
  const presignRes = await fetch('/api/ai/attachments/presign', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({
      fileName: file.name || `upload-${Date.now()}.png`,
      mimeType: file.type || undefined,
      sizeBytes: file.size,
    }),
  })

  const presignData = await presignRes.json().catch(() => ({}))
  if (!presignRes.ok || !presignData?.uploadUrl || !presignData?.attachmentId) {
    throw new Error(presignData?.error || 'Could not start file upload.')
  }

  const attachmentId: string = presignData.attachmentId
  opts.onUpdate({ attachmentId, status: 'uploading', progress: 5 })

  // Step 2: Direct browser -> Cloudflare R2 PUT with real progress tracking
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', presignData.uploadUrl, true)
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        const pct = Math.min(95, Math.max(5, Math.round((evt.loaded / evt.total) * 100)))
        opts.onUpdate({ progress: pct })
      }
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve()
      else reject(new Error(`Storage upload failed (HTTP ${xhr.status}).`))
    }

    xhr.onerror = () => reject(new Error('Network error uploading file to storage.'))
    xhr.send(file)
  })

  // Step 3: Server-side magic-byte validation & promotion to ai-verified/
  opts.onUpdate({ status: 'verifying', progress: 100 })

  const confirmRes = await fetch(`/api/ai/attachments/${attachmentId}/confirm`, {
    method: 'POST',
    headers: opts.portal === 'agent' ? { 'x-ai-portal': 'agent' } : undefined,
    credentials: 'include',
  })

  const confirmData = await confirmRes.json().catch(() => ({}))
  if (!confirmRes.ok || !confirmData?.success) {
    throw new Error(confirmData?.error || 'File verification failed.')
  }

  opts.onUpdate({
    status: 'ready',
    progress: 100,
    mimeType: confirmData.detectedMime || file.type,
    sizeBytes: confirmData.sizeBytes ?? file.size,
  })
}

/**
 * Fetches a fresh 2-minute private signed GET URL and opens the attachment safely.
 */
export async function openPrivateAttachment(
  attachmentId: string,
  portal?: 'agent' | 'admin'
): Promise<void> {
  const res = await fetch(`/api/ai/attachments/${attachmentId}/view`, {
    method: 'GET',
    headers: portal === 'agent' ? { 'x-ai-portal': 'agent' } : undefined,
    credentials: 'include',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'Could not open attachment preview.')
  }
  window.open(data.url, '_blank', 'noopener,noreferrer')
}

/**
 * Renders a compact clickable badge for attachments inside chat bubbles / transcripts.
 */
export function SentAttachmentChip({
  attachment,
  portal,
  tone = 'light',
}: {
  attachment: SentAttachmentBadge
  portal?: 'agent' | 'admin'
  tone?: 'light' | 'dark'
}) {
  const [opening, setOpening] = React.useState(false)
  const mime = attachment.detectedMime || attachment.mimeType
  const isImg = isImageMime(mime, attachment.fileName)

  const handleOpen = async () => {
    try {
      setOpening(true)
      await openPrivateAttachment(attachment.id, portal)
    } catch (err: any) {
      alert(err?.message || 'Unable to open attachment.')
    } finally {
      setOpening(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleOpen}
      disabled={opening}
      title={`Open ${attachment.fileName} (2-min private link)`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition max-w-full cursor-pointer disabled:opacity-60 ${
        tone === 'dark'
          ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
          : 'bg-white border-black/15 text-[#0B1320] hover:bg-slate-50'
      }`}
    >
      {opening ? (
        <Loader2 className="w-3 h-3 animate-spin shrink-0" />
      ) : isImg ? (
        <ImageIcon className="w-3 h-3 shrink-0 text-sky-600" />
      ) : (
        <FileText className="w-3 h-3 shrink-0 text-amber-700" />
      )}
      <span className="truncate max-w-[160px]">{attachment.fileName}</span>
      {attachment.sizeBytes ? (
        <span className="opacity-60 text-[10px] shrink-0">{formatBytes(attachment.sizeBytes)}</span>
      ) : null}
      <ExternalLink className="w-2.5 h-2.5 opacity-60 shrink-0" />
    </button>
  )
}

/**
 * Paperclip upload trigger button. Connect with AttachmentChipsStrip for pending file previews.
 */
export function AttachmentTriggerButton({
  disabled,
  maxReached,
  onFilesSelected,
  tone = 'light',
}: {
  disabled?: boolean
  maxReached?: boolean
  onFilesSelected: (files: File[]) => void
  tone?: 'light' | 'dark'
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || [])
    if (selected.length > 0) {
      onFilesSelected(selected)
    }
    e.target.value = ''
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT_ATTACHMENT_ATTR}
        onChange={handleChange}
        className="hidden"
      />
      <button
        type="button"
        disabled={disabled || maxReached}
        onClick={() => inputRef.current?.click()}
        title={
          maxReached
            ? 'Maximum 3 attachments per message'
            : 'Attach image, PDF, DOCX, TXT, or Markdown (or drag/paste Ctrl+V)'
        }
        className={`h-9 w-9 shrink-0 rounded-xl flex items-center justify-center border transition disabled:opacity-40 cursor-pointer ${
          tone === 'dark'
            ? 'border-white/15 bg-white/5 text-white/80 hover:bg-white/15 hover:text-white'
            : 'border-black/15 bg-white text-[#0B1320]/70 hover:bg-slate-100 hover:text-[#0B1320]'
        }`}
      >
        <Paperclip className="w-4 h-4" />
      </button>
    </>
  )
}

/**
 * Displays pending upload/verify/ready/error attachment chips above the chat input box.
 */
export function AttachmentChipsStrip({
  items,
  onRemove,
}: {
  items: PendingAttachmentItem[]
  onRemove: (localId: string) => void
}) {
  if (items.length === 0) return null

  return (
    <div className="flex flex-wrap gap-1.5 mb-2">
      {items.map((item) => {
        const isImg = isImageMime(item.mimeType, item.fileName)
        return (
          <div
            key={item.localId}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] max-w-full ${
              item.status === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : item.status === 'ready'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-slate-50 border-black/10 text-[#0B1320]'
            }`}
            title={item.error || item.fileName}
          >
            {item.status === 'uploading' || item.status === 'verifying' ? (
              <Loader2 className="w-3 h-3 animate-spin shrink-0 text-sky-600" />
            ) : item.status === 'error' ? (
              <AlertCircle className="w-3 h-3 shrink-0 text-rose-600" />
            ) : item.status === 'ready' ? (
              <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" />
            ) : isImg ? (
              <ImageIcon className="w-3 h-3 shrink-0" />
            ) : (
              <FileText className="w-3 h-3 shrink-0" />
            )}

            <span className="truncate max-w-[130px] font-medium">{item.fileName}</span>

            {item.status === 'uploading' && (
              <span className="text-[10px] font-mono text-sky-700">{item.progress}%</span>
            )}
            {item.status === 'verifying' && (
              <span className="text-[10px] text-amber-700">Verifying…</span>
            )}
            {item.status === 'error' && (
              <span className="text-[10px] text-rose-700 truncate max-w-[120px]">
                {item.error || 'Failed'}
              </span>
            )}

            <button
              type="button"
              onClick={() => onRemove(item.localId)}
              aria-label={`Remove ${item.fileName}`}
              className="p-0.5 rounded hover:bg-black/10 shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
