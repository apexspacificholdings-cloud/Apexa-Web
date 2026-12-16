import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { requireAiUser, assertLeadAccess } from '@/lib/ai/auth'
import { checkRateLimit } from '@/lib/ai/rateLimit'
import { AiError, toResponse } from '@/lib/ai/errors'
import { searchKnowledgeChunks } from '@/lib/ai/knowledgeSync'
import { generateStructured } from '@/lib/ai/invoke'
import { wrapUserInput } from '@/lib/ai/guardrails'

export const runtime = 'nodejs'
export const maxDuration = 60

const matchReqSchema = z.object({
  leadId: z.string().trim().min(1, 'leadId is required').max(100),
})

const matchModelSchema = z.object({
  matches: z
    .array(
      z.object({
        propertyId: z.string(),
        fitReason: z
          .string()
          .describe('1 concise sentence explaining why this property fits the client requirements'),
      })
    )
    .max(5),
})

const matchFinalSchema = z.object({
  matches: z
    .array(
      z.object({
        propertyId: z.string().min(1),
        fitReason: z.string().min(8).max(240),
      })
    )
    .max(5),
})

/**
 * POST /api/ai/match-properties
 * Matches published properties from pgvector KnowledgeChunk against a Lead's Buying Requirements.
 */
export async function POST(req: Request) {
  try {
    const user = await requireAiUser(req)
    checkRateLimit(`${user.kind}:${user.id}`)

    const rawBody = await req.json().catch(() => null)
    const parsed = matchReqSchema.safeParse(rawBody)
    if (!parsed.success) {
      throw new AiError(
        400,
        parsed.error.issues[0]?.message || 'Invalid request body.',
        { code: 'AI_INVALID_REQUEST' }
      )
    }

    const { leadId } = parsed.data
    await assertLeadAccess(user, leadId)

    const lead = await db.lead.findUnique({
      where: { id: leadId },
      select: {
        preferredCountry: true,
        preferredCategory: true,
        budgetMin: true,
        budgetMax: true,
        budgetCurrency: true,
        preferredBedrooms: true,
        purchasePurpose: true,
        requirementsSummary: true,
        propertyInterests: {
          select: { propertyId: true },
        },
      },
    })

    if (!lead) {
      throw new AiError(404, 'Lead not found.', { code: 'AI_LEAD_NOT_FOUND' })
    }

    const excludedIds = new Set(lead.propertyInterests.map((pi) => pi.propertyId))

    const queryParts = [
      lead.preferredCountry,
      lead.preferredCategory,
      lead.preferredBedrooms ? `${lead.preferredBedrooms} bedroom` : null,
      lead.purchasePurpose,
      lead.requirementsSummary,
    ].filter(Boolean)

    const searchQuery =
      queryParts.length > 0
        ? queryParts.join(' ')
        : 'luxury residence waterfront villa penthouse investment'

    const chunks = await searchKnowledgeChunks(searchQuery, {
      visibility: 'PUBLIC',
      sourceTypes: ['PROPERTY'],
      limit: 15,
    })

    const simById = new Map<string, number>()
    for (const c of chunks) {
      if (!excludedIds.has(c.sourceId) && !simById.has(c.sourceId)) {
        simById.set(c.sourceId, c.similarity)
      }
    }

    const candidateIds = Array.from(simById.keys())
    const candidates =
      candidateIds.length > 0
        ? await db.property.findMany({
            where: {
              id: { in: candidateIds },
              isPublished: true,
              hasCompletedDeal: false,
            },
            select: {
              id: true,
              name: true,
              cityName: true,
              type: true,
              price: true,
              isPOA: true,
              beds: true,
              country: { select: { name: true, displayName: true } },
            },
          })
        : await db.property.findMany({
            where: {
              id: { notIn: Array.from(excludedIds) },
              isPublished: true,
              hasCompletedDeal: false,
            },
            take: 6,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              name: true,
              cityName: true,
              type: true,
              price: true,
              isPOA: true,
              beds: true,
              country: { select: { name: true, displayName: true } },
            },
          })

    if (candidates.length === 0) {
      return NextResponse.json({ matches: [] })
    }

    const candidateMap = new Map(candidates.map((p) => [p.id, p]))

    const reqText = [
      `Country: ${lead.preferredCountry || 'Any'}`,
      `Category: ${lead.preferredCategory || 'Any'}`,
      `Budget: ${lead.budgetMin?.toString() || '?'} - ${lead.budgetMax?.toString() || '?'} ${lead.budgetCurrency || ''}`,
      `Bedrooms: ${lead.preferredBedrooms ?? 'Any'}`,
      `Purpose: ${lead.purchasePurpose || 'Any'}`,
      lead.requirementsSummary ? `Notes: ${lead.requirementsSummary}` : null,
    ]
      .filter(Boolean)
      .join('\n')

    const candText = candidates
      .map((p) => {
        const cName = p.country?.displayName || p.country?.name || 'Global'
        return `ID=${p.id} | ${p.name} | ${p.cityName || ''}, ${cName} | ${p.type || 'Residence'} | ${p.isPOA ? 'POA' : p.price || 'POA'} | Beds=${p.beds || 'N/A'}`
      })
      .join('\n')

    const ranked = await generateStructured({
      task: 'text',
      auditTask: 'match_properties',
      userId: user.id,
      userRole: user.kind === 'admin' ? 'ADMIN' : 'AGENT',
      name: 'match_properties',
      system:
        'You are a private-wealth real estate portfolio matcher. Select up to 4 best-fitting properties from the provided candidate list using ONLY the given property IDs and write 1 concise fitReason per match.',
      temperature: 0.2,
      modelSchema: matchModelSchema,
      final: matchFinalSchema,
      skipCache: true,
      useWebSearch: false,
      content: `${wrapUserInput(reqText, 'context')}\n\nCandidate Properties:\n${wrapUserInput(candText, 'context')}`,
    })

    const matches = ranked.matches
      .map((m) => {
        const prop = candidateMap.get(m.propertyId)
        if (!prop) return null
        return {
          id: prop.id,
          name: prop.name,
          cityName: prop.cityName,
          countryName: prop.country?.displayName || prop.country?.name || '',
          type: prop.type,
          price: prop.isPOA ? 'Price on Application' : prop.price,
          beds: prop.beds,
          fitReason: m.fitReason,
          similarity: simById.get(prop.id) ?? 0,
        }
      })
      .filter(Boolean)

    return NextResponse.json({ matches })
  } catch (err) {
    return toResponse(err)
  }
}
