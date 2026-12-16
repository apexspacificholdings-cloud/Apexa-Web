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
