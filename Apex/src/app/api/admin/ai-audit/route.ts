import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { toResponse } from '@/lib/ai/errors'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/ai-audit
 * Returns aggregated AiAuditLog metrics and recent execution traces for Admin observability.
 */
export async function GET(req: Request) {
  try {
    await requireAdminOnlyAiUser(req)

    const { searchParams } = new URL(req.url)
    const statusFilter = searchParams.get('status')?.toUpperCase()
    const validStatus =
      statusFilter === 'SUCCESS' ||
      statusFilter === 'REJECTED' ||
      statusFilter === 'ERROR'
        ? statusFilter
        : undefined

    const [aggregate, byStatus, byTask, recentLogs] = await Promise.all([
      db.aiAuditLog.aggregate({
        _count: { _all: true },
        _avg: { latencyMs: true },
        _sum: { promptTokens: true, completionTokens: true },
      }),
      db.aiAuditLog.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      db.aiAuditLog.groupBy({
        by: ['task'],
        _count: { _all: true },
        _avg: { latencyMs: true },
        orderBy: { _count: { task: 'desc' } },
        take: 15,
      }),
      db.aiAuditLog.findMany({
        where: validStatus ? { status: validStatus } : undefined,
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

    const cacheHits = await db.aiAuditLog.count({ where: { cacheHit: true } })

    const statusCounts: Record<string, number> = {
      SUCCESS: 0,
      REJECTED: 0,
      ERROR: 0,
    }
    for (const row of byStatus) {
      statusCounts[row.status] = row._count._all
    }

    return NextResponse.json({
      summary: {
        totalCalls: aggregate._count._all,
        successCount: statusCounts.SUCCESS,
        rejectedCount: statusCounts.REJECTED,
        errorCount: statusCounts.ERROR,
        cacheHits,
        avgLatencyMs: Math.round(aggregate._avg.latencyMs ?? 0),
        totalPromptTokens: aggregate._sum.promptTokens ?? 0,
        totalCompletionTokens: aggregate._sum.completionTokens ?? 0,
      },
      byTask: byTask.map((t) => ({
        task: t.task,
        count: t._count._all,
        avgLatencyMs: Math.round(t._avg.latencyMs ?? 0),
      })),
      recentLogs,
    })
  } catch (err) {
    return toResponse(err)
  }
}
