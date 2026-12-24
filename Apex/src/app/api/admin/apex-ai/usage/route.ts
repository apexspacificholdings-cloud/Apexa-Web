import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { toResponse } from '@/lib/ai/errors'
import { AI_TASKS } from '@/lib/ai/observability'

export const dynamic = 'force-dynamic'

type RangeKey = '1d' | '7d' | '30d' | 'all'
type ScopeFilter = 'ALL' | 'AGENT' | 'ADMIN' | 'CLIENT' | 'KB'

const RANGE_MS: Record<Exclude<RangeKey, 'all'>, number> = {
  '1d': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
}

const SCOPE_TASKS: Record<Exclude<ScopeFilter, 'ALL'>, string[]> = {
  AGENT: [AI_TASKS.BOT_CHAT_AGENT],
  ADMIN: [AI_TASKS.BOT_CHAT_ADMIN],
  CLIENT: [AI_TASKS.BOT_CHAT_CLIENT],
  KB: [AI_TASKS.KB_UPLOAD_EMBED, AI_TASKS.KB_CRAWL_EMBED],
}

/**
 * GET /api/admin/apex-ai/usage?range=1d|7d|30d|all&scope=ALL|AGENT|ADMIN|CLIENT|KB
 * Returns token usage, call counts, latency, and recent audit logs filtered by date range and bot scope.
 */
export async function GET(req: Request) {
  try {
    await requireAdminOnlyAiUser(req)

    const { searchParams } = new URL(req.url)
    const rawRange = (searchParams.get('range') || '7d').trim().toLowerCase()
    const range: RangeKey =
      rawRange === '1d' || rawRange === '7d' || rawRange === '30d' || rawRange === 'all'
        ? rawRange
        : '7d'

    const rawScope = (searchParams.get('scope') || 'ALL').trim().toUpperCase()
    const scope: ScopeFilter =
      rawScope === 'AGENT' || rawScope === 'ADMIN' || rawScope === 'CLIENT' || rawScope === 'KB'
        ? rawScope
        : 'ALL'

    const where: Record<string, any> = {}
    if (range !== 'all') {
      where.createdAt = { gte: new Date(Date.now() - RANGE_MS[range]) }
    }
    if (scope !== 'ALL') {
      where.task = { in: SCOPE_TASKS[scope] }
    }

    const [aggregate, byStatus, byTask, cacheHits, recentLogs] = await Promise.all([
      db.aiAuditLog.aggregate({
        where,
        _count: { _all: true },
        _avg: { latencyMs: true },
        _sum: { promptTokens: true, completionTokens: true },
      }),
      db.aiAuditLog.groupBy({
        by: ['status'],
        where,
        _count: { _all: true },
      }),
      db.aiAuditLog.groupBy({
        by: ['task'],
        where,
        _count: { _all: true },
        _avg: { latencyMs: true },
        _sum: { promptTokens: true, completionTokens: true },
        orderBy: { _count: { task: 'desc' } },
        take: 20,
      }),
      db.aiAuditLog.count({
        where: { ...where, cacheHit: true },
      }),
      db.aiAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          createdAt: true,
          userId: true,
          userRole: true,
          task: true,
          provider: true,
          model: true,
          cacheHit: true,
          latencyMs: true,
          promptTokens: true,
          completionTokens: true,
          status: true,
          errorCode: true,
        },
      }),
    ])

    const statusCounts: Record<string, number> = {
      SUCCESS: 0,
      REJECTED: 0,
      ERROR: 0,
    }
    for (const row of byStatus) {
      statusCounts[row.status] = row._count._all
    }

    const totalPromptTokens = aggregate._sum.promptTokens ?? 0
    const totalCompletionTokens = aggregate._sum.completionTokens ?? 0

    return NextResponse.json({
      range,
      scope,
      summary: {
        totalCalls: aggregate._count._all,
        successCount: statusCounts.SUCCESS,
        rejectedCount: statusCounts.REJECTED,
        errorCount: statusCounts.ERROR,
        cacheHits,
        avgLatencyMs: Math.round(aggregate._avg.latencyMs ?? 0),
        totalPromptTokens,
        totalCompletionTokens,
        totalTokens: totalPromptTokens + totalCompletionTokens,
      },
      byTask: byTask.map((t) => ({
        task: t.task,
        count: t._count._all,
        avgLatencyMs: Math.round(t._avg.latencyMs ?? 0),
        promptTokens: t._sum.promptTokens ?? 0,
        completionTokens: t._sum.completionTokens ?? 0,
        totalTokens: (t._sum.promptTokens ?? 0) + (t._sum.completionTokens ?? 0),
      })),
      recentLogs,
    })
  } catch (err) {
    return toResponse(err)
  }
}
