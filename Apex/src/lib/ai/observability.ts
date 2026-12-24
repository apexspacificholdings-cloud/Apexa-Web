import { db } from '@/lib/db'

export interface AiAuditEntry {
  userId?: string | null
  userRole: 'ADMIN' | 'AGENT' | 'PUBLIC'
  task: string
  provider: string
  model: string
  cacheHit?: boolean
  latencyMs: number
  promptTokens?: number | null
  completionTokens?: number | null
  status: 'SUCCESS' | 'REJECTED' | 'ERROR'
  errorCode?: string | null
}

/**
 * Records an AI request in both structured server logs and the PostgreSQL AiAuditLog table.
 * Non-fatal: DB logging errors are caught and warned so they never break the AI response.
 */
export async function recordAiAudit(entry: AiAuditEntry): Promise<void> {
  const payload = {
    userId: entry.userId ?? null,
    userRole: entry.userRole,
    task: entry.task,
    provider: entry.provider,
    model: entry.model,
    cacheHit: Boolean(entry.cacheHit),
    latencyMs: Math.max(0, Math.round(entry.latencyMs)),
    promptTokens: entry.promptTokens ?? null,
    completionTokens: entry.completionTokens ?? null,
    status: entry.status,
    errorCode: entry.errorCode ?? null,
  }

  console.info('[ai]', JSON.stringify(payload))

  try {
    await db.aiAuditLog.create({ data: payload })
  } catch (err) {
    console.warn('[ai:observability] Failed to persist AiAuditLog:', err)
  }
}

export const AI_TASKS = {
  BOT_CHAT_AGENT: 'bot_chat_agent',
  BOT_CHAT_ADMIN: 'bot_chat_admin',
  BOT_CHAT_CLIENT: 'bot_chat_client',
  KB_UPLOAD_EMBED: 'kb_upload_embed',
  KB_CRAWL_EMBED: 'kb_crawl_embed',
  VISION_ATTACHMENT: 'vision_attachment',
  KB_OCR_INGEST: 'kb_ocr_ingest',
  PROPERTY_IMAGE_INDEX: 'property_image_index',
} as const

export type BotAiTask = (typeof AI_TASKS)[keyof typeof AI_TASKS]

/**
 * Lightweight deterministic token estimator (~4 chars/token) used when
 * embedding endpoints do not return explicit token usage counts.
 */
export function estimateTokens(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return Math.max(1, Math.ceil(trimmed.length / 4))
}

export interface BotAiAuditEntry {
  userId?: string | null
  userRole: 'ADMIN' | 'AGENT' | 'PUBLIC'
  task: BotAiTask
  provider: string
  model: string
  cacheHit?: boolean
  latencyMs: number
  promptTokens?: number | null
  completionTokens?: number | null
  status: 'SUCCESS' | 'REJECTED' | 'ERROR'
  errorCode?: string | null
}

/**
 * Convenience wrapper around recordAiAudit() enforcing canonical task names
 * so the Admin Apex AI Token Usage dashboard can filter accurately by scope and date range.
 */
export async function recordBotAiAudit(entry: BotAiAuditEntry): Promise<void> {
  await recordAiAudit(entry)
}
