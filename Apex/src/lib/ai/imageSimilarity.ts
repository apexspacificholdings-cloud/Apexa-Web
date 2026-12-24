import { db } from '@/lib/db'
import { embedText } from '@/lib/ai/embeddings'
import {
  invokeVisionJson,
  normalizeImageBuffer,
  type VisionCallResult,
} from '@/lib/ai/visionAdapter'
import type { BotScope } from '@/lib/ai/modelFactory'

/**
 * NOTE: This module implements SEMANTIC VISUAL SIMILARITY:
 *   Image -> Vision AI structured architectural descriptor (JSON) -> Text Embedding (768-dim) -> pgvector cosine search.
 * It matches style, room type, architecture, materials, pool/view features, lighting, and setting.
 * It is NOT pixel-level/CLIP image-vector similarity (exact camera angle or identical furniture deduplication).
 */

export const DESCRIPTOR_VERSION = 'v1'

export interface PropertyVisualDescriptor {
  roomType: string
  architecturalStyle: string
  keyFeatures: string[]
  materials: string[]
  colorPalette: string[]
  lighting: string
  setting: string
  luxuryTier: string
  summary: string
}

export interface RawSimilarityRow {
  propertyId: string
  propertyName: string
  slug: string
  cityName: string | null
  countrySlug: string | null
  price: string | null
  propertyType: string | null
  matchedImageId: string
  matchedImageUrl: string
  similarity: number
}

export interface SimilarPropertyMatch {
  propertyId: string
  name: string
  slug: string
  cityName: string | null
  countrySlug: string | null
  price: string | null
  propertyType: string | null
  matchedImageId: string
  matchedImageUrl: string
  similarity: number
}

const DESCRIPTOR_SYSTEM_PROMPT =
  'You are an architectural and luxury real estate visual analyst. Describe only what is visibly present in the photo. Do not guess prices, locations, or property names.'

const DESCRIPTOR_USER_PROMPT = `Analyze this real estate photo and return a JSON object with these exact keys:
{
  "roomType": "e.g. exterior facade, infinity pool terrace, living room, kitchen, bedroom, penthouse lounge, lobby, aerial view",
  "architecturalStyle": "e.g. ultra-modern minimalist, contemporary tropical, mediterranean, neoclassical, art deco",
  "keyFeatures": ["up to 6 visible features e.g. infinity pool, floor-to-ceiling glass, double-height ceiling, private beach, chandelier"],
  "materials": ["up to 5 visible materials e.g. white marble, warm oak, travertine, glass, brushed brass, concrete"],
  "colorPalette": ["up to 4 dominant colors e.g. warm white, sand beige, charcoal, ocean blue"],
  "lighting": "e.g. golden hour sunset, bright natural daylight, moody evening architectural lighting",
  "setting": "e.g. waterfront, beachfront, skyline view, desert, golf course, lush tropical garden, urban high-rise",
  "luxuryTier": "e.g. ultra-prime, luxury, boutique upscale",
  "summary": "2 concise factual sentences describing the visual appearance and architectural mood."
}`

/**
 * Resolves the canonical embedding model name matching src/lib/ai/embeddings.ts
 * so similarity queries NEVER compare vectors from incompatible models.
 */
export function getActiveEmbeddingModelName(): string {
  const explicitModel = (process.env.AI_EMBEDDING_MODEL || '').trim()
  if (explicitModel) return explicitModel

  const explicitProvider = (
    process.env.AI_EMBEDDING_PROVIDER ||
    process.env.ADMIN_AGENT_AI_PROVIDER ||
    ''
  )
    .trim()
    .toLowerCase()

  if (explicitProvider === 'openai') return 'text-embedding-3-small'
  if (explicitProvider === 'gemini') return 'gemini-embedding-001'
  if (
    process.env.ADMIN_AGENT_BOT ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY
  ) {
    return 'gemini-embedding-001'
  }
  return 'text-embedding-3-small'
}

function toStringList(input: unknown, maxItems: number): string[] {
  if (!Array.isArray(input)) return []
  return input
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .slice(0, maxItems)
}

/**
 * Normalizes untrusted LLM JSON output into a clean, consistent PropertyVisualDescriptor.
 */
export function sanitizeDescriptor(raw: unknown): PropertyVisualDescriptor {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const str = (key: string, fallback = 'unspecified') => {
    const val = String(obj[key] || '').trim()
    return val || fallback
  }

  return {
    roomType: str('roomType'),
    architecturalStyle: str('architecturalStyle'),
    keyFeatures: toStringList(obj.keyFeatures, 6),
    materials: toStringList(obj.materials, 5),
    colorPalette: toStringList(obj.colorPalette, 4),
    lighting: str('lighting'),
    setting: str('setting'),
    luxuryTier: str('luxuryTier', 'luxury'),
    summary: str('summary', 'Luxury real estate photograph.'),
  }
}

/**
 * Converts a structured visual descriptor into a deterministic text block for 768-dim embedding.
 */
export function formatDescriptorForEmbedding(desc: PropertyVisualDescriptor): string {
  return [
    `Room / View: ${desc.roomType}`,
    `Architectural Style: ${desc.architecturalStyle}`,
    desc.keyFeatures.length > 0 ? `Key Features: ${desc.keyFeatures.join(', ')}` : null,
    desc.materials.length > 0 ? `Materials: ${desc.materials.join(', ')}` : null,
    desc.colorPalette.length > 0 ? `Color Palette: ${desc.colorPalette.join(', ')}` : null,
    `Lighting: ${desc.lighting}`,
    `Setting: ${desc.setting}`,
    `Tier: ${desc.luxuryTier}`,
    `Visual Summary: ${desc.summary}`,
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * Groups image-level similarity rows by propertyId, keeping the single highest-scoring image
 * for each property and returning up to `limit` matches sorted descending by similarity.
 */
export function groupMatchesByProperty(
  rows: RawSimilarityRow[],
  limit = 6
): SimilarPropertyMatch[] {
  const bestByProperty = new Map<string, SimilarPropertyMatch>()

  for (const row of rows) {
    const sim = Math.round(Number(row.similarity || 0) * 1000) / 1000
    const existing = bestByProperty.get(row.propertyId)
    if (!existing || sim > existing.similarity) {
      bestByProperty.set(row.propertyId, {
        propertyId: row.propertyId,
        name: row.propertyName,
        slug: row.slug,
        cityName: row.cityName,
        countrySlug: row.countrySlug,
        price: row.price,
        propertyType: row.propertyType,
        matchedImageId: row.matchedImageId,
        matchedImageUrl: row.matchedImageUrl,
        similarity: sim,
      })
    }
  }

  return Array.from(bestByProperty.values())
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, Math.max(1, limit))
}

/**
 * Extracts a structured visual descriptor from any property/reference image buffer.
 * Uses maxDimension: 1024 to cut vision tokens while retaining architectural detail.
 */
export async function describePropertyImage(
  imageBuffer: Buffer,
  opts?: { scope?: BotScope }
): Promise<{
  descriptor: PropertyVisualDescriptor
  descriptorText: string
  usage: VisionCallResult
}> {
  const normalized = await normalizeImageBuffer(imageBuffer, {
    maxDimension: 1024,
    quality: 80,
  })

  const result = await invokeVisionJson<Record<string, unknown>>({
    systemPrompt: DESCRIPTOR_SYSTEM_PROMPT,
    prompt: DESCRIPTOR_USER_PROMPT,
    images: [normalized],
    scope: opts?.scope,
    temperature: 0.1,
  })

  const descriptor = sanitizeDescriptor(result.data)
  const descriptorText = formatDescriptorForEmbedding(descriptor)

  return { descriptor, descriptorText, usage: result }
}

/**
 * Finds visually/stylistically similar PUBLISHED, NON-ARCHIVED properties using pgvector cosine search.
 * Strictly filters by embeddingModel and descriptorVersion so incompatible vectors are never compared.
 */
export async function findSimilarProperties(params: {
  queryBuffer: Buffer
  limit?: number
  countrySlug?: string | null
  propertyType?: string | null
  scope?: BotScope
}): Promise<{
  method: 'semantic_visual_descriptor'
  descriptorVersion: string
  embeddingModel: string
  queryDescriptor: PropertyVisualDescriptor
  matches: SimilarPropertyMatch[]
}> {
  const limit = Math.min(20, Math.max(1, params.limit ?? 6))
  const embeddingModel = getActiveEmbeddingModelName()
  const { descriptor, descriptorText } = await describePropertyImage(params.queryBuffer, {
    scope: params.scope,
  })

  const vector = await embedText(descriptorText, { useBotKey: true })
  const vectorLit = `[${vector.join(',')}]`

  // Fetch extra image rows so grouping by propertyId still yields `limit` unique properties
  const imageFetchLimit = Math.max(limit * 6, 30)

  const queryParams: unknown[] = [vectorLit, embeddingModel, DESCRIPTOR_VERSION]
  const extraFilters: string[] = []

  if (params.countrySlug && params.countrySlug.trim()) {
    queryParams.push(params.countrySlug.trim().toLowerCase())
    extraFilters.push(`LOWER(c."slug") = $${queryParams.length}`)
  }

  if (params.propertyType && params.propertyType.trim()) {
    queryParams.push(params.propertyType.trim().toLowerCase())
    extraFilters.push(`LOWER(p."type") = $${queryParams.length}`)
  }

  queryParams.push(imageFetchLimit)
  const limitPlaceholder = `$${queryParams.length}`
  const extraWhere = extraFilters.length > 0 ? `AND ${extraFilters.join(' AND ')}` : ''

  const rows = await db.$queryRawUnsafe<RawSimilarityRow[]>(
    `SELECT
       p."id" AS "propertyId",
       p."name" AS "propertyName",
       p."slug" AS "slug",
       p."cityName" AS "cityName",
       c."slug" AS "countrySlug",
       p."price" AS "price",
       p."type" AS "propertyType",
       pi."id" AS "matchedImageId",
       pi."url" AS "matchedImageUrl",
       (1 - (pie."embedding" <=> $1::vector))::float8 AS "similarity"
     FROM "PropertyImageEmbedding" pie
     INNER JOIN "PropertyImage" pi ON pie."propertyImageId" = pi."id"
     INNER JOIN "Property" p ON pie."propertyId" = p."id"
     LEFT JOIN "Country" c ON p."countryId" = c."id"
     WHERE pie."status" = 'INDEXED'
       AND pie."embedding" IS NOT NULL
       AND pie."embeddingModel" = $2
       AND pie."descriptorVersion" = $3
       AND p."isPublished" = true
       AND p."isArchived" = false
       ${extraWhere}
     ORDER BY pie."embedding" <=> $1::vector ASC
     LIMIT ${limitPlaceholder}`,
    ...queryParams
  )

  return {
    method: 'semantic_visual_descriptor',
    descriptorVersion: DESCRIPTOR_VERSION,
    embeddingModel,
    queryDescriptor: descriptor,
    matches: groupMatchesByProperty(rows || [], limit),
  }
}
