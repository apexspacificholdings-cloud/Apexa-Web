import crypto from 'crypto'
import fs from 'fs/promises'
import path from 'path'
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import { db } from '@/lib/db'
import { embedBatch, embedText } from './embeddings'

export type SourceType = 'PROPERTY' | 'COUNTRY' | 'SERVICE' | 'INSIGHT' | 'LLMS_TXT'
export type Visibility = 'PUBLIC' | 'INTERNAL'

export interface KnowledgeSearchResult {
  id: string
  sourceType: SourceType
  sourceId: string
  chunkIndex: number
  visibility: Visibility
  content: string
  metadata: Record<string, unknown> | null
  similarity: number
}

const markdownSplitter = new RecursiveCharacterTextSplitter({
  chunkSize: 900,
  chunkOverlap: 150,
})

function formatVectorLiteral(vec: number[]): string {
  return `[${vec.join(',')}]`
}

/**
 * Removes all KnowledgeChunk rows for a given source record.
 */
export async function deleteKnowledgeChunks(
  sourceType: SourceType,
  sourceId: string
): Promise<number> {
  const result = await db.knowledgeChunk.deleteMany({
    where: { sourceType, sourceId },
  })
  return result.count
}

/**
 * Atomically embeds and replaces all KnowledgeChunk rows for a source record.
 */
async function replaceSourceChunks(params: {
  sourceType: SourceType
  sourceId: string
  visibility: Visibility
  chunks: Array<{ content: string; metadata: Record<string, unknown> }>
}): Promise<{ action: 'indexed' | 'deleted'; count: number }> {
  const validChunks = params.chunks
    .map((c) => ({ content: c.content.trim(), metadata: c.metadata }))
    .filter((c) => c.content.length > 0)

  if (validChunks.length === 0) {
    await deleteKnowledgeChunks(params.sourceType, params.sourceId)
    return { action: 'deleted', count: 0 }
  }

  const vectors = await embedBatch(validChunks.map((c) => c.content))

  await db.$transaction(async (tx) => {
    await tx.knowledgeChunk.deleteMany({
      where: { sourceType: params.sourceType, sourceId: params.sourceId },
    })

    for (let i = 0; i < validChunks.length; i++) {
      const id = `kc_${crypto.randomUUID().replace(/-/g, '')}`
      const vectorLit = formatVectorLiteral(vectors[i])
      await tx.$executeRawUnsafe(
        `INSERT INTO "KnowledgeChunk" ("id", "sourceType", "sourceId", "chunkIndex", "visibility", "content", "metadata", "embedding", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::vector, NOW(), NOW())`,
        id,
        params.sourceType,
        params.sourceId,
        i,
        params.visibility,
        validChunks[i].content,
        JSON.stringify(validChunks[i].metadata),
        vectorLit
      )
    }
  })

  return { action: 'indexed', count: validChunks.length }
}

/**
 * Syncs a Property into KnowledgeChunk (or deletes its chunks if draft/archived/hidden).
 */
export async function syncPropertyChunks(propertyId: string) {
  const property = await db.property.findUnique({
    where: { id: propertyId },
    include: {
      country: { select: { slug: true, name: true, displayName: true } },
      services: { include: { service: { select: { name: true, slug: true } } } },
    },
  })

  if (
    !property ||
    !property.isPublished ||
    !property.isPubliclyVisible ||
    property.isArchived
  ) {
    await deleteKnowledgeChunks('PROPERTY', propertyId)
    return { action: 'deleted' as const, count: 0 }
  }

  const countrySlug = property.country?.slug || 'dubai'
  const countryName = property.country?.displayName || property.country?.name || countrySlug
  const url = `/collection/${countrySlug}/${property.slug}`
  const priceText = property.hasCompletedDeal
    ? 'Acquired'
    : property.isPOA
      ? 'Price on Application (POA)'
      : property.price || 'Available upon request'

  const serviceNames = property.services
    .map((ps) => ps.service?.name)
    .filter(Boolean)
    .join(', ')

  const lines = [
    `Property: ${property.name}`,
    `Market / Country: ${countryName}`,
    property.cityName ? `City: ${property.cityName}` : null,
    property.locationLine ? `Location: ${property.locationLine}` : null,
    property.type ? `Type: ${property.type}` : null,
    serviceNames ? `Service Pillars: ${serviceNames}` : null,
    property.beds ? `Bedrooms: ${property.beds}` : null,
    property.baths ? `Bathrooms: ${property.baths}` : null,
    property.area ? `Area: ${property.area}` : null,
    `Price: ${priceText}`,
    property.tagline ? `Tagline: ${property.tagline}` : null,
    property.shortDescription ? `Summary: ${property.shortDescription}` : null,
    property.description ? `Description: ${property.description}` : null,
    property.highlights.length > 0
      ? `Key Architectural Highlights: ${property.highlights.join(' | ')}`
      : null,
    `URL: ${url}`,
  ].filter(Boolean)

  return replaceSourceChunks({
    sourceType: 'PROPERTY',
    sourceId: property.id,
    visibility: 'PUBLIC',
    chunks: [
      {
        content: lines.join('\n'),
        metadata: {
          title: property.name,
          slug: property.slug,
          country: countryName,
          countrySlug,
          city: property.cityName || null,
          url,
        },
      },
    ],
  })
}

/**
 * Syncs a Country into KnowledgeChunk (or deletes its chunks if unpublished).
 */
export async function syncCountryChunks(countryId: string) {
  const country = await db.country.findUnique({ where: { id: countryId } })

  if (!country || !country.isPublished) {
    await deleteKnowledgeChunks('COUNTRY', countryId)
    return { action: 'deleted' as const, count: 0 }
  }

  const url = `/collection/${country.slug}`
  const lines = [
    `Destination Market: ${country.displayName || country.name}`,
    `Region: ${country.region}`,
    country.cities ? `Key Hubs & Cities: ${country.cities}` : null,
    country.tagline ? `Tagline: ${country.tagline}` : null,
    country.description ? `Overview: ${country.description}` : null,
    `URL: ${url}`,
  ].filter(Boolean)

  return replaceSourceChunks({
    sourceType: 'COUNTRY',
    sourceId: country.id,
    visibility: 'PUBLIC',
    chunks: [
      {
        content: lines.join('\n'),
        metadata: {
          title: country.displayName || country.name,
          slug: country.slug,
          region: country.region,
          url,
        },
      },
    ],
  })
}

/**
 * Syncs a ServiceCategory into KnowledgeChunk (or deletes its chunks if unpublished).
 */
export async function syncServiceChunks(serviceId: string) {
  const service = await db.serviceCategory.findUnique({ where: { id: serviceId } })

  if (!service || !service.isPublished) {
    await deleteKnowledgeChunks('SERVICE', serviceId)
    return { action: 'deleted' as const, count: 0 }
  }

  const url = `/services/${service.slug}`
  const lines = [
    `Service Pillar: ${service.name}`,
    service.subtitle ? `Subtitle: ${service.subtitle}` : null,
    service.tagline ? `Tagline: ${service.tagline}` : null,
    service.description ? `Description: ${service.description}` : null,
    service.heroDescription ? `Editorial Overview: ${service.heroDescription}` : null,
    service.architecturalFocus.length > 0
      ? `Architectural Focus: ${service.architecturalFocus.join(' | ')}`
      : null,
    `URL: ${url}`,
  ].filter(Boolean)

  return replaceSourceChunks({
    sourceType: 'SERVICE',
    sourceId: service.id,
    visibility: 'PUBLIC',
    chunks: [
      {
        content: lines.join('\n'),
        metadata: {
          title: service.name,
          slug: service.slug,
          url,
        },
      },
    ],
  })
}

/**
 * Syncs an InsightArticle into KnowledgeChunk (splitting long Markdown into chunks).
 */
export async function syncInsightChunks(articleId: string) {
  const article = await (db as any).insightArticle?.findUnique({
    where: { id: articleId },
  })

  if (!article || !article.isPublished) {
    await deleteKnowledgeChunks('INSIGHT', articleId)
    return { action: 'deleted' as const, count: 0 }
  }

  const url = `/insights/${article.slug}`
  const header = `Insight Article: ${article.title} (${article.category})\nURL: ${url}`
  const bodyChunks = await markdownSplitter.splitText(
    `${article.excerpt ? `${article.excerpt}\n\n` : ''}${article.content || ''}`
  )

  return replaceSourceChunks({
    sourceType: 'INSIGHT',
    sourceId: article.id,
    visibility: 'PUBLIC',
    chunks: bodyChunks.map((chunk) => ({
      content: `${header}\n\n${chunk}`,
      metadata: {
        title: article.title,
        slug: article.slug,
        category: article.category,
        url,
      },
    })),
  })
}

/**
 * Syncs public/llms.txt into KnowledgeChunk.
 */
export async function syncLlmsTxtChunks() {
  const llmsPath = path.join(process.cwd(), 'public', 'llms.txt')
  let raw = ''
  try {
    raw = await fs.readFile(llmsPath, 'utf-8')
  } catch {
    await deleteKnowledgeChunks('LLMS_TXT', 'llms-txt')
    return { action: 'deleted' as const, count: 0 }
  }

  const textChunks = await markdownSplitter.splitText(raw)
  return replaceSourceChunks({
    sourceType: 'LLMS_TXT',
    sourceId: 'llms-txt',
    visibility: 'PUBLIC',
    chunks: textChunks.map((chunk) => ({
      content: chunk,
      metadata: {
        title: 'Apex Pacific Holdings — Company Overview',
        url: '/about',
      },
    })),
  })
}

/**
 * Unified dispatcher to sync or remove KnowledgeChunks for any supported source.
 */
export async function syncKnowledgeChunks(sourceType: SourceType, sourceId: string) {
  switch (sourceType) {
    case 'PROPERTY':
      return syncPropertyChunks(sourceId)
    case 'COUNTRY':
      return syncCountryChunks(sourceId)
    case 'SERVICE':
      return syncServiceChunks(sourceId)
    case 'INSIGHT':
      return syncInsightChunks(sourceId)
    case 'LLMS_TXT':
      return syncLlmsTxtChunks()
  }
}

/**
 * Non-blocking fire-and-forget sync hook for CMS mutation routes.
 * Never throws or blocks the HTTP response if the embedding API is unavailable.
 */
export function scheduleKnowledgeSync(sourceType: SourceType, sourceId: string) {
  void syncKnowledgeChunks(sourceType, sourceId).catch((err) => {
    console.warn(`[KnowledgeSync] Non-fatal sync error (${sourceType}:${sourceId}):`, err)
  })
}

/**
 * Non-blocking fire-and-forget delete hook for CMS archive/delete routes.
 */
export function scheduleKnowledgeDelete(sourceType: SourceType, sourceId: string) {
  void deleteKnowledgeChunks(sourceType, sourceId).catch((err) => {
    console.warn(`[KnowledgeSync] Non-fatal delete error (${sourceType}:${sourceId}):`, err)
  })
}

/**
 * Runs a cosine similarity search (<=>) against KnowledgeChunk using pgvector.
 */
export async function searchKnowledgeChunks(
  query: string,
  opts: {
    visibility?: Visibility
    limit?: number
    sourceTypes?: SourceType[]
  } = {}
): Promise<KnowledgeSearchResult[]> {
  const visibility = opts.visibility ?? 'PUBLIC'
  const limit = Math.min(Math.max(opts.limit ?? 5, 1), 20)
  const queryVector = formatVectorLiteral(await embedText(query))

  if (opts.sourceTypes && opts.sourceTypes.length > 0) {
    return db.$queryRawUnsafe<KnowledgeSearchResult[]>(
      `SELECT "id", "sourceType", "sourceId", "chunkIndex", "visibility", "content", "metadata",
              (1 - ("embedding" <=> $1::vector))::float8 AS similarity
       FROM "KnowledgeChunk"
       WHERE "visibility" = $2
         AND "embedding" IS NOT NULL
         AND "sourceType" = ANY($3::text[])
       ORDER BY "embedding" <=> $1::vector ASC
       LIMIT $4`,
      queryVector,
      visibility,
      opts.sourceTypes,
      limit
    )
  }

  return db.$queryRawUnsafe<KnowledgeSearchResult[]>(
    `SELECT "id", "sourceType", "sourceId", "chunkIndex", "visibility", "content", "metadata",
            (1 - ("embedding" <=> $1::vector))::float8 AS similarity
     FROM "KnowledgeChunk"
     WHERE "visibility" = $2
       AND "embedding" IS NOT NULL
     ORDER BY "embedding" <=> $1::vector ASC
     LIMIT $3`,
    queryVector,
    visibility,
    limit
  )
}
