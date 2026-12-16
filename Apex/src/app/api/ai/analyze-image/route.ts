import { NextResponse } from 'next/server'
import { requireAiUser } from '@/lib/ai/auth'
import { checkRateLimit } from '@/lib/ai/rateLimit'
import { AiError, toResponse } from '@/lib/ai/errors'
import { fetchImageAsDataUrl } from '@/lib/ai/fetchImage'
import { generateStructured } from '@/lib/ai/invoke'
import { CMS_SYSTEM_PROMPT, buildAnalyzeImagePrompt } from '@/lib/ai/prompts'
import { analyzeReq, analyzeModel, analyzeFinal } from '@/lib/ai/schemas'

export const runtime = 'nodejs'
export const maxDuration = 60

/**
 * POST /api/ai/analyze-image
 * Analyzes an uploaded Cloudflare R2 property image using the configured Vision model
 * and returns { alt, description } for a gallery slot.
 */
export async function POST(req: Request) {
  try {
    const user = await requireAiUser(req)
    checkRateLimit(`${user.kind}:${user.id}`)

    const rawBody = await req.json().catch(() => null)
    const parsed = analyzeReq.safeParse(rawBody)
    if (!parsed.success) {
      throw new AiError(400, 'Invalid request body. Provide a valid imageUrl.', {
        code: 'AI_INVALID_REQUEST',
      })
    }

    const { dataUrl } = await fetchImageAsDataUrl(parsed.data.imageUrl)

    const result = await generateStructured({
      task: 'vision',
      auditTask: 'analyze_image',
      userId: user.id,
      userRole: user.kind === 'admin' ? 'ADMIN' : 'AGENT',
      name: 'gallery_slot',
      system: CMS_SYSTEM_PROMPT,
      temperature: 0.5,
      modelSchema: analyzeModel,
      final: analyzeFinal,
      content: [
        { type: 'text', text: buildAnalyzeImagePrompt(parsed.data.context) },
        { type: 'image_url', image_url: { url: dataUrl } },
      ],
    })

    return NextResponse.json(result)
  } catch (err) {
    return toResponse(err)
  }
}
