import { NextResponse } from 'next/server'
import { requireAiUser } from '@/lib/ai/auth'
import { checkRateLimit } from '@/lib/ai/rateLimit'
import { AiError, toResponse } from '@/lib/ai/errors'
import { generateStructured } from '@/lib/ai/invoke'
import { CMS_SYSTEM_PROMPT, buildCopyPrompt } from '@/lib/ai/prompts'
import {
  copyReq,
  expandCopyFields,
  copyModelSchema,
  copyFinalSchema,
} from '@/lib/ai/schemas'

export const runtime = 'nodejs'
export const maxDuration = 60

/**
 * POST /api/ai/generate-copy
 * Generates editorial copy, 6 architectural highlights, and SEO meta tags
 * for Property (Admin + Verified Agent), Country (Admin only), or Service (Admin only).
 */
export async function POST(req: Request) {
  try {
    const user = await requireAiUser(req)
    checkRateLimit(`${user.kind}:${user.id}`)

    const rawBody = await req.json().catch(() => null)
    const parsed = copyReq.safeParse(rawBody)
    if (!parsed.success) {
      throw new AiError(
        400,
        parsed.error.issues[0]?.message || 'Invalid request body.',
        { code: 'AI_INVALID_REQUEST' }
      )
    }

    const { entity, fields, context } = parsed.data

    // RBAC: Agents may only generate copy for property listings
    if (user.kind === 'agent' && entity !== 'property') {
      throw new AiError(
        403,
        'Forbidden: Agents can only generate copy for property listings.',
        { code: 'AI_ADMIN_ONLY' }
      )
    }

    const keys = expandCopyFields(fields)

    // Reject nonsensical entity + field combinations
    if (keys.includes('type') && entity !== 'property') {
      throw new AiError(
        400,
        'Field "type" is only supported for property copy.',
        { code: 'AI_INVALID_FIELD_COMBINATION' }
      )
    }
    if (keys.includes('highlights') && entity !== 'property') {
      throw new AiError(
        400,
        'Field "highlights" is only supported for property copy.',
        { code: 'AI_INVALID_FIELD_COMBINATION' }
      )
    }
    if (keys.includes('heroDescription') && entity !== 'service') {
      throw new AiError(
        400,
        'Field "heroDescription" is only supported for service copy.',
        { code: 'AI_INVALID_FIELD_COMBINATION' }
      )
    }

    const hasLocation = Boolean(
      context.cityName?.trim() ||
        context.countryName?.trim() ||
        context.locationLine?.trim()
    )
    const useWebSearch =
      entity === 'property' &&
      (parsed.data.useWebSearch ?? hasLocation)

    const webSearchQuery = [
      context.name,
      context.cityName,
      context.countryName,
      'real estate project',
    ]
      .filter(Boolean)
      .join(' ')

    const result = await generateStructured({
      task: 'text',
      auditTask: `generate_copy_${entity}`,
      userId: user.id,
      userRole: user.kind === 'admin' ? 'ADMIN' : 'AGENT',
      name: `${entity}_copy`,
      system: CMS_SYSTEM_PROMPT,
      temperature: 0.5,
      modelSchema: copyModelSchema(keys),
      final: copyFinalSchema(keys),
      content: buildCopyPrompt(entity, keys, context, useWebSearch),
      useWebSearch,
      webSearchQuery,
    })

    return NextResponse.json(result)
  } catch (err) {
    return toResponse(err)
  }
}
