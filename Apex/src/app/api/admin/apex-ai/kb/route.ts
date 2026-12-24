import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { toResponse } from '@/lib/ai/errors'
import type { BotScope } from '@/lib/ai/modelFactory'

export const dynamic = 'force-dynamic'

const VALID_SCOPES: BotScope[] = ['CLIENT', 'AGENT', 'ADMIN']

function parseScope(raw: string | null): BotScope {
  const upper = (raw || 'AGENT').trim().toUpperCase()
  return VALID_SCOPES.includes(upper as BotScope) ? (upper as BotScope) : 'AGENT'
}

/**
 * GET /api/admin/apex-ai/kb?scope=CLIENT|AGENT|ADMIN
 * Lists uploaded KnowledgeDocument records, recent CrawlRun history,
 * and total KnowledgeChunk counts grouped by sourceType for the selected scope.
 */
export async function GET(req: Request) {
  try {
    await requireAdminOnlyAiUser(req)

    const { searchParams } = new URL(req.url)
    const scope = parseScope(searchParams.get('scope'))

    const [documents, crawlRuns, chunkGroups, totalChunks] = await Promise.all([
      db.knowledgeDocument.findMany({
        where: { kbScope: scope },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          fileName: true,
          kbScope: true,
          mimeType: true,
          sizeBytes: true,
          status: true,
          errorMessage: true,
          chunkCount: true,
          tokenEstimate: true,
          isActive: true,
          uploadedByAdminId: true,
          lastIndexedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      db.crawlRun.findMany({
        where: { kbScope: scope },
        orderBy: { startedAt: 'desc' },
        take: 10,
      }),
      db.knowledgeChunk.groupBy({
        by: ['sourceType'],
        where: { kbScope: scope },
        _count: { _all: true },
      }),
      db.knowledgeChunk.count({
        where: { kbScope: scope },
      }),
    ])

    const chunksBySourceType: Record<string, number> = {}
    for (const g of chunkGroups) {
      chunksBySourceType[g.sourceType] = g._count._all
    }

    return NextResponse.json({
      scope,
      totalChunks,
      chunksBySourceType,
      documents,
      crawlRuns,
      lastCrawl: crawlRuns[0] ?? null,
    })
  } catch (err) {
    return toResponse(err)
  }
}
