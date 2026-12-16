import { NextResponse } from 'next/server'
import { requireAdminOnlyAiUser } from '@/lib/ai/auth'
import { checkRateLimit } from '@/lib/ai/rateLimit'
import { AiError, toResponse } from '@/lib/ai/errors'
import { generateStructured } from '@/lib/ai/invoke'
import { INSIGHT_SYSTEM_PROMPT, buildGenerateInsightPrompt } from '@/lib/ai/prompts'
import {
  generateInsightReq,
  generateInsightModel,
  generateInsightFinal,
} from '@/lib/ai/schemas'

export const runtime = 'nodejs'
export const maxDuration = 60

/**
 * POST /api/ai/generate-insight
 * Admin-only endpoint that drafts a Markdown InsightArticle + 3-6 FAQs + "X min read".
 */
export async function POST(req: Request) {
  try {
    const admin = await requireAdminOnlyAiUser(req)
    checkRateLimit(`admin:${admin.id}`)

    const rawBody = await req.json().catch(() => null)
    const parsed = generateInsightReq.safeParse(rawBody)
    if (!parsed.success) {
      throw new AiError(
        400,
        parsed.error.issues[0]?.message || 'Invalid request body.',
        { code: 'AI_INVALID_REQUEST' }
      )
    }

    const { topic, category, audience, keyPoints, useWebSearch } = parsed.data

    const result = await generateStructured({
      task: 'text',
      auditTask: 'generate_insight',
      userId: admin.id,
      userRole: 'ADMIN',
      name: 'insight_article_draft',
      system: INSIGHT_SYSTEM_PROMPT,
      temperature: 0.45,
      modelSchema: generateInsightModel,
      final: generateInsightFinal,
      useWebSearch,
      webSearchQuery: useWebSearch
        ? `${topic} ${category} real estate regulations market trends`
        : undefined,
      content: buildGenerateInsightPrompt({
        topic,
        category,
        audience,
        keyPoints,
      }),
    })

    return NextResponse.json(result)
  } catch (err) {
    return toResponse(err)
  }
}
