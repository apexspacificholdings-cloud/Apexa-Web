import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { AiError, toResponse } from '@/lib/ai/errors'
import { estimateTokens } from '@/lib/ai/observability'

export const dynamic = 'force-dynamic'

const PORTAL_SOURCE_TYPES = [
  'CRAWL_SUMMARY',
  'CRAWL_PROPERTY',
  'CRAWL_COUNTRY',
  'CRAWL_SERVICE',
]

/**
 * GET /api/admin/apex-ai/kb/crawl/[runId]/chunks
 * Returns the indexed KnowledgeChunk rows belonging to a crawl run's scope & source.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ runId: string }> }
) {
  try {
    await requireAdminOnlyAiUser(req)
    const { runId } = await context.params

    const run = await db.crawlRun.findUnique({
      where: { id: runId },
      select: {
        id: true,
        kbScope: true,
        source: true,
        status: true,
        itemsProcessed: true,
        chunksCreated: true,
        tokenEstimate: true,
        startedAt: true,
        finishedAt: true,
      },
    })

    if (!run) {
      throw new AiError(404, 'Crawl run not found.', { code: 'CRAWL_RUN_NOT_FOUND' })
    }

    const sourceTypes = run.source === 'WEBSITE' ? ['CRAWL_WEB'] : PORTAL_SOURCE_TYPES

    const chunks = await db.knowledgeChunk.findMany({
      where: {
        kbScope: run.kbScope,
        sourceType: { in: sourceTypes },
      },
      orderBy: [{ sourceType: 'asc' }, { sourceId: 'asc' }, { chunkIndex: 'asc' }],
      select: {
        id: true,
        sourceType: true,
        sourceId: true,
        chunkIndex: true,
        content: true,
        metadata: true,
        updatedAt: true,
      },
    })

    return NextResponse.json({
      success: true,
      run,
      title:
        run.source === 'WEBSITE'
          ? `Website Crawl Chunks (${run.kbScope})`
          : `Database Crawl Chunks (${run.kbScope})`,
      chunks: chunks.map((c) => {
        const meta = (c.metadata && typeof c.metadata === 'object'
          ? c.metadata
          : {}) as Record<string, any>
        return {
          id: c.id,
          chunkIndex: c.chunkIndex,
          sourceType: c.sourceType,
          sourceId: c.sourceId,
          title: typeof meta.title === 'string' ? meta.title : c.sourceType,
          url: typeof meta.url === 'string' ? meta.url : null,
          content: c.content,
          tokenEstimate: estimateTokens(c.content),
          updatedAt: c.updatedAt.toISOString(),
        }
      }),
    })
  } catch (err) {
    return toResponse(err)
  }
}
