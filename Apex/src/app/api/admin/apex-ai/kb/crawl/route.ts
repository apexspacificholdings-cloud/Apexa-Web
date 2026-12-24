import { NextResponse } from 'next/server'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { toResponse, AiError } from '@/lib/ai/errors'
import { runKnowledgeCrawl, runWebsiteCrawl } from '@/lib/ai/crawler'
import type { BotScope } from '@/lib/ai/modelFactory'

export const dynamic = 'force-dynamic'

const VALID_SCOPES: BotScope[] = ['CLIENT', 'AGENT', 'ADMIN']

/**
 * POST /api/admin/apex-ai/kb/crawl
 * Body: { scope: "CLIENT" | "AGENT" | "ADMIN", url?: string, maxPages?: number }
 * - If `url` is provided, crawls the same-origin website pages and indexes them as CRAWL_WEB chunks.
 * - Otherwise, runs the live PostgreSQL portfolio crawl (exact active/sold counts + listings).
 */
export async function POST(req: Request) {
  try {
    const admin = await requireAdminOnlyAiUser(req)
    const body = await req.json().catch(() => ({}))
    const rawScope = String(body?.scope || '').trim().toUpperCase()

    if (!VALID_SCOPES.includes(rawScope as BotScope)) {
      throw new AiError(400, 'Invalid scope. Must be CLIENT, AGENT, or ADMIN.', {
        code: 'INVALID_KB_SCOPE',
      })
    }

    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : ''
    const maxPages =
      typeof body?.maxPages === 'number' && Number.isFinite(body.maxPages)
        ? body.maxPages
        : 12

    const result = rawUrl
      ? await runWebsiteCrawl(rawScope as BotScope, rawUrl, {
          maxPages,
          triggeredByAdminId: admin.id ?? null,
        })
      : await runKnowledgeCrawl(rawScope as BotScope, admin.id ?? null)

    return NextResponse.json({
      success: true,
      ...result,
    })
  } catch (err) {
    return toResponse(err)
  }
}
