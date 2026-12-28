import crypto from 'crypto'
import { db } from '@/lib/db'
import { embedBatch } from '@/lib/ai/embeddings'
import { resolveBotConfig, type BotScope } from '@/lib/ai/modelFactory'
import { AI_TASKS, estimateTokens, recordBotAiAudit } from '@/lib/ai/observability'

const EMBED_BATCH_SIZE = 20
const EMBED_BATCH_DELAY_MS = 400

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function formatVectorLiteral(vector: number[]): string {
  return `[${vector.join(',')}]`
}

interface PendingChunk {
  sourceType: 'CRAWL_SUMMARY' | 'CRAWL_PROPERTY' | 'CRAWL_COUNTRY' | 'CRAWL_SERVICE'
  sourceId: string
  content: string
  metadata: Record<string, unknown>
}

export interface CrawlResult {
  crawlRunId: string
  kbScope: BotScope
  itemsProcessed: number
  chunksCreated: number
  tokenEstimate: number
  summary: Record<string, unknown>
}

/**
 * Crawls live PostgreSQL portfolio data and indexes BOTH:
 * 1) Exact aggregate count summaries ("How many active projects are in Apex?")
 * 2) Per-entity detail chunks (properties, countries, services)
 *
 * Strictly uses ADMIN_AGENT_BOT for embeddings and NEVER exposes confidential
 * owner pricing or admin-only data in CLIENT or AGENT scopes.
 */
export async function runKnowledgeCrawl(
  scope: BotScope,
  triggeredByAdminId?: string | null
): Promise<CrawlResult> {
  const startedAt = Date.now()
  const botCfg = resolveBotConfig(scope)
  const provider = botCfg.provider
  const embedModel =
    provider === 'gemini' ? 'gemini-embedding-001' : 'text-embedding-3-small'

  const run = await db.crawlRun.create({
    data: {
      kbScope: scope,
      source: 'PORTAL_DB',
      status: 'RUNNING',
      triggeredByAdminId: triggeredByAdminId ?? null,
    },
  })

  try {
    const [properties, countries, services] = await Promise.all([
      db.property.findMany({
        where: {
          isPublished: true,
          isPubliclyVisible: true,
          isArchived: false,
        },
        include: {
          country: { select: { slug: true, name: true, displayName: true } },
          services: { include: { service: { select: { name: true, slug: true } } } },
        },
        orderBy: { name: 'asc' },
      }),
      db.country.findMany({
        where: { isPublished: true },
        orderBy: { displayName: 'asc' },
      }),
      db.serviceCategory.findMany({
        where: { isPublished: true },
        orderBy: { name: 'asc' },
      }),
    ])

    const activeProperties = properties.filter((p) => !p.hasCompletedDeal)
    const soldProperties = properties.filter((p) => p.hasCompletedDeal)

    const byCountry: Record<string, number> = {}
    const byType: Record<string, number> = {}
    for (const p of activeProperties) {
      const cName = p.country?.displayName || p.country?.name || 'Other'
      byCountry[cName] = (byCountry[cName] || 0) + 1
      const tName = p.type || 'Residence'
      byType[tName] = (byType[tName] || 0) + 1
    }

    const nowIso = new Date().toISOString().split('T')[0]
    const countryBreakdownText = Object.entries(byCountry)
      .sort((a, b) => b[1] - a[1])
      .map(([c, count]) => `${c}: ${count}`)
      .join(', ')
    const typeBreakdownText = Object.entries(byType)
      .sort((a, b) => b[1] - a[1])
      .map(([t, count]) => `${t}: ${count}`)
      .join(', ')

    const activeNamesList = activeProperties
      .slice(0, 40)
      .map((p) => `${p.name} (${p.country?.displayName || p.country?.name || p.cityName || 'Global'})`)
      .join('; ')

    const summaryLines = [
      `Apex Pacific Holdings — Live Portfolio Summary (Snapshot date: ${nowIso}, Scope: ${scope})`,
      `Total Published Properties: ${properties.length}`,
      `Active Available Projects: ${activeProperties.length}`,
      `Sold / Acquired Projects: ${soldProperties.length}`,
      `Published Countries (${countries.length}): ${countries.map((c) => c.displayName || c.name).join(', ')}`,
      `Active Projects by Country: ${countryBreakdownText || 'None'}`,
      `Active Projects by Type: ${typeBreakdownText || 'None'}`,
      `Advisory Services (${services.length}): ${services.map((s) => s.name).join(', ')}`,
      activeNamesList ? `Active Project List: ${activeNamesList}` : null,
    ].filter(Boolean)

    let adminExtraSummary: Record<string, unknown> = {}
    if (scope === 'ADMIN') {
      const [pendingSubmissions, verifiedAgents, totalLeads] = await Promise.all([
        db.property.count({ where: { submissionStatus: 'PENDING_REVIEW' } }),
        db.agent.count({ where: { verificationStatus: 'VERIFIED' } }),
        db.lead.count({ where: { isDeleted: false } }),
      ])
      summaryLines.push(
        `Pending Agent Property Submissions: ${pendingSubmissions}`,
        `Verified Agents in Network: ${verifiedAgents}`,
        `Total Active Buyer Leads: ${totalLeads}`
      )
      adminExtraSummary = {
        pendingSubmissions,
        verifiedAgents,
        totalLeads,
      }
    }

    const summaryJson: Record<string, unknown> = {
      snapshotDate: nowIso,
      totalPublishedProperties: properties.length,
      activeProjects: activeProperties.length,
      soldProjects: soldProperties.length,
      countriesCount: countries.length,
      servicesCount: services.length,
      byCountry,
      byType,
      ...adminExtraSummary,
    }

    const scopeKey = scope.toLowerCase()
    const pendingChunks: PendingChunk[] = [
      {
        sourceType: 'CRAWL_SUMMARY',
        sourceId: `summary_${scopeKey}`,
        content: summaryLines.join('\n'),
        metadata: {
          title: `Live Portfolio Summary (${nowIso})`,
          kbScope: scope,
          ...summaryJson,
        },
      },
    ]

    // Per-property detail chunks (strictly public/safe fields only — NO ownerExpectedPrice)
    for (const p of properties) {
      const countrySlug = p.country?.slug || 'global'
      const countryName = p.country?.displayName || p.country?.name || countrySlug
      const priceText = p.hasCompletedDeal
        ? 'Sold / Acquired'
        : p.isPOA
          ? 'Price on Application (POA)'
          : p.price || 'Available upon request'
      const serviceNames = p.services
        .map((ps) => ps.service?.name)
        .filter(Boolean)
        .join(', ')

      const lines = [
        `Property: ${p.name}`,
        `Status: ${p.hasCompletedDeal ? 'Sold / Acquired' : 'Active / Available'}`,
        `Country: ${countryName}`,
        p.cityName ? `City: ${p.cityName}` : null,
        p.locationLine ? `Location: ${p.locationLine}` : null,
        p.type ? `Type: ${p.type}` : null,
        serviceNames ? `Service Pillars: ${serviceNames}` : null,
        p.beds ? `Bedrooms: ${p.beds}` : null,
        p.baths ? `Bathrooms: ${p.baths}` : null,
        p.area ? `Area: ${p.area}` : null,
        `Asking Price: ${priceText}`,
        p.tagline ? `Tagline: ${p.tagline}` : null,
        p.shortDescription ? `Summary: ${p.shortDescription}` : null,
        p.highlights?.length ? `Highlights: ${p.highlights.join(' | ')}` : null,
        `Public URL: /collection/${countrySlug}/${p.slug}`,
      ].filter(Boolean)

      pendingChunks.push({
        sourceType: 'CRAWL_PROPERTY',
        sourceId: `${scopeKey}_prop_${p.id}`,
        content: lines.join('\n'),
        metadata: {
          title: p.name,
          slug: p.slug,
          country: countryName,
          status: p.hasCompletedDeal ? 'SOLD' : 'ACTIVE',
          kbScope: scope,
          url: `/collection/${countrySlug}/${p.slug}`,
        },
      })
    }

    // Per-country chunks
    for (const c of countries) {
      const count = byCountry[c.displayName || c.name] || 0
      const lines = [
        `Country Market: ${c.displayName || c.name}`,
        `Active Projects Here: ${count}`,
        c.description ? `Overview: ${c.description}` : null,
        `Public URL: /collection/${c.slug}`,
      ].filter(Boolean)

      pendingChunks.push({
        sourceType: 'CRAWL_COUNTRY',
        sourceId: `${scopeKey}_country_${c.id}`,
        content: lines.join('\n'),
        metadata: {
          title: c.displayName || c.name,
          slug: c.slug,
          activeProjects: count,
          kbScope: scope,
        },
      })
    }

    // Per-service chunks
    for (const s of services) {
      const lines = [
        `Advisory Service: ${s.name}`,
        s.description ? `Description: ${s.description}` : null,
        `Public URL: /services/${s.slug}`,
      ].filter(Boolean)

      pendingChunks.push({
        sourceType: 'CRAWL_SERVICE',
        sourceId: `${scopeKey}_service_${s.id}`,
        content: lines.join('\n'),
        metadata: {
          title: s.name,
          slug: s.slug,
          kbScope: scope,
        },
      })
    }

    // Embed in batches strictly using ADMIN_AGENT_BOT
    const allVectors: number[][] = []
    let totalTokens = 0
    for (let i = 0; i < pendingChunks.length; i += EMBED_BATCH_SIZE) {
      const slice = pendingChunks.slice(i, i + EMBED_BATCH_SIZE)
      const texts = slice.map((c) => c.content)
      totalTokens += texts.reduce((acc, t) => acc + estimateTokens(t), 0)
      const vectors = await embedBatch(texts, { useBotKey: true })
      allVectors.push(...vectors)
      if (i + EMBED_BATCH_SIZE < pendingChunks.length) {
        await sleep(EMBED_BATCH_DELAY_MS)
      }
    }

    const visibility = scope === 'CLIENT' ? 'PUBLIC' : 'INTERNAL'
    const crawlSourceTypes = [
      'CRAWL_SUMMARY',
      'CRAWL_PROPERTY',
      'CRAWL_COUNTRY',
      'CRAWL_SERVICE',
    ]

    // Atomically replace ONLY crawled chunks for this kbScope (leaves uploaded KB_DOC intact)
    await db.$transaction(async (tx) => {
      await tx.knowledgeChunk.deleteMany({
        where: {
          kbScope: scope,
          sourceType: { in: crawlSourceTypes },
        },
      })

      for (let i = 0; i < pendingChunks.length; i++) {
        const chunk = pendingChunks[i]
        const id = `kc_${crypto.randomUUID().replace(/-/g, '')}`
        const vectorLit = formatVectorLiteral(allVectors[i])
        await tx.$executeRawUnsafe(
          `INSERT INTO "KnowledgeChunk" ("id", "sourceType", "sourceId", "chunkIndex", "visibility", "kbScope", "content", "metadata", "embedding", "createdAt", "updatedAt")
           VALUES ($1, $2, $3, 0, $4, $5, $6, $7::jsonb, $8::vector, NOW(), NOW())`,
          id,
          chunk.sourceType,
          chunk.sourceId,
          visibility,
          scope,
          chunk.content,
          JSON.stringify(chunk.metadata),
          vectorLit
        )
      }
    })

    const itemsProcessed = properties.length + countries.length + services.length

    await db.crawlRun.update({
      where: { id: run.id },
      data: {
        status: 'COMPLETED',
        itemsProcessed,
        chunksCreated: pendingChunks.length,
        tokenEstimate: totalTokens,
        summary: summaryJson as any,
        finishedAt: new Date(),
      },
    })

    await recordBotAiAudit({
      userId: triggeredByAdminId ?? null,
      userRole: 'ADMIN',
      task: AI_TASKS.KB_CRAWL_EMBED,
      provider,
      model: embedModel,
      latencyMs: Date.now() - startedAt,
      promptTokens: totalTokens,
      completionTokens: 0,
      status: 'SUCCESS',
    })

    return {
      crawlRunId: run.id,
      kbScope: scope,
      itemsProcessed,
      chunksCreated: pendingChunks.length,
      tokenEstimate: totalTokens,
      summary: summaryJson,
    }
  } catch (err: any) {
    await db.crawlRun
      .update({
        where: { id: run.id },
        data: {
          status: 'FAILED',
          errorMessage: String(err?.message || 'Crawl failed').slice(0, 1000),
          finishedAt: new Date(),
        },
      })
      .catch(() => { })

    await recordBotAiAudit({
      userId: triggeredByAdminId ?? null,
      userRole: 'ADMIN',
      task: AI_TASKS.KB_CRAWL_EMBED,
      provider,
      model: embedModel,
      latencyMs: Date.now() - startedAt,
      status: 'ERROR',
      errorCode: err?.code || 'KB_CRAWL_ERROR',
    })

    throw err
  }
}

function htmlToReadableText(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const title = (titleMatch?.[1] || '').replace(/\s+/g, ' ').trim()

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h1|h2|h3|h4|h5|h6|tr|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return { title, text: cleaned }
}

function normalizePathPrefix(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '')
  return cleaned || '/'
}

function matchesPathPrefix(pathname: string, pathPrefix: string): boolean {
  if (pathPrefix === '/') return true
  const normalized = normalizePathPrefix(pathname)
  return normalized === pathPrefix || normalized.startsWith(`${pathPrefix}/`)
}

function isSkippablePath(pathname: string): boolean {
  return (
    /\.(png|jpg|jpeg|gif|webp|svg|ico|css|js|json|xml|pdf|zip|mp4|webm|woff2?)$/i.test(
      pathname
    ) ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/_next/')
  )
}

async function fetchSitemapLinks(rootOrigin: string, pathPrefix: string): Promise<string[]> {
  try {
    const res = await fetch(`${rootOrigin}/sitemap.xml`, {
      headers: { 'User-Agent': 'ApexPacificCrawler/1.0' },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return []
    const xml = await res.text()
    const locRegex = /<loc>\s*([^<\s]+)\s*<\/loc>/gi
    const found: string[] = []
    let match: RegExpExecArray | null

    while ((match = locRegex.exec(xml)) !== null) {
      try {
        const parsed = new URL(match[1].trim())
        if (parsed.origin !== rootOrigin) continue
        if (isSkippablePath(parsed.pathname)) continue
        if (!matchesPathPrefix(parsed.pathname, pathPrefix)) continue
        parsed.hash = ''
        parsed.search = ''
        const normalized = parsed.toString().replace(/\/$/, '') || rootOrigin
        found.push(normalized)
      } catch {
        // Ignore malformed sitemap URL
      }
    }
    return Array.from(new Set(found))
  } catch {
    return []
  }
}

function extractSameOriginLinks(
  html: string,
  currentUrl: URL,
  rootOrigin: string,
  pathPrefix: string
): string[] {
  const found: string[] = []
  const candidates: string[] = []

  // 1. Standard HTML href links
  const hrefRegex = /href\s*=\s*["']([^"'#]+)["']/gi
  let match: RegExpExecArray | null
  while ((match = hrefRegex.exec(html)) !== null) {
    candidates.push(match[1].trim())
  }

  // 2. Also scan Next.js RSC/script payloads for child paths under pathPrefix
  if (pathPrefix !== '/') {
    const escapedPrefix = pathPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const rscPathRegex = new RegExp(`(?:\\\\?"|'|\\s)(${escapedPrefix}/[a-zA-Z0-9/_-]+)`, 'g')
    while ((match = rscPathRegex.exec(html)) !== null) {
      candidates.push(match[1].trim())
    }
  }

  for (const raw of candidates) {
    if (
      !raw ||
      raw.startsWith('mailto:') ||
      raw.startsWith('tel:') ||
      raw.startsWith('javascript:')
    ) {
      continue
    }
    try {
      const resolved = new URL(raw, currentUrl)
      if (resolved.origin !== rootOrigin) continue
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') continue
      if (isSkippablePath(resolved.pathname)) continue
      if (!matchesPathPrefix(resolved.pathname, pathPrefix)) continue
      resolved.hash = ''
      resolved.search = ''
      const normalized = resolved.toString().replace(/\/$/, '') || resolved.origin
      found.push(normalized)
    } catch {
      // Ignore malformed links
    }
  }
  return Array.from(new Set(found))
}

function assertSafeCrawlUrl(rawUrl: string): URL {
  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    throw new Error('Invalid URL. Please enter a full URL starting with http:// or https://')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are allowed.')
  }
  const host = parsed.hostname.toLowerCase()
  // Block cloud metadata endpoint and link-local addresses
  if (host === '169.254.169.254' || host === 'metadata.google.internal') {
    throw new Error('Crawling metadata endpoints is not permitted.')
  }
  return parsed
}

/**
 * Crawls a website starting from `startUrl` (same-origin BFS up to `maxPages`),
 * splits extracted text into chunks, embeds strictly via ADMIN_AGENT_BOT,
 * and stores them in KnowledgeChunk (sourceType: "CRAWL_WEB") scoped to `kbScope`.
 */
export async function runWebsiteCrawl(
  scope: BotScope,
  startUrl: string,
  opts: { maxPages?: number; triggeredByAdminId?: string | null } = {}
): Promise<CrawlResult> {
  const { RecursiveCharacterTextSplitter } = await import('@langchain/textsplitters')
  const startedAt = Date.now()
  const maxPages = Math.min(Math.max(opts.maxPages ?? 12, 1), 30)
  const rootUrl = assertSafeCrawlUrl(startUrl)
  const rootOrigin = rootUrl.origin

  const botCfg = resolveBotConfig(scope)
  const provider = botCfg.provider
  const embedModel =
    provider === 'gemini' ? 'gemini-embedding-001' : 'text-embedding-3-small'

  const run = await db.crawlRun.create({
    data: {
      kbScope: scope,
      source: 'WEBSITE',
      status: 'RUNNING',
      triggeredByAdminId: opts.triggeredByAdminId ?? null,
    },
  })

  try {
    const pathPrefix = normalizePathPrefix(rootUrl.pathname)
    const startNormalized = rootUrl.toString().replace(/\/$/, '') || rootOrigin
    const sitemapLinks = await fetchSitemapLinks(rootOrigin, pathPrefix)
    const queue: string[] = Array.from(new Set([startNormalized, ...sitemapLinks]))
    const visited = new Set<string>()
    const crawledPages: Array<{ url: string; title: string; text: string }> = []

    while (queue.length > 0 && crawledPages.length < maxPages) {
      const urlStr = queue.shift()!
      if (visited.has(urlStr)) continue
      visited.add(urlStr)

      try {
        const res = await fetch(urlStr, {
          headers: { 'User-Agent': 'ApexPacificCrawler/1.0' },
          signal: AbortSignal.timeout(8000),
        })
        if (!res.ok) continue
        const contentType = (res.headers.get('content-type') || '').toLowerCase()
        if (!contentType.includes('text/html')) continue

        const html = await res.text()
        const { title, text } = htmlToReadableText(html)
        if (text.length >= 80) {
          crawledPages.push({
            url: urlStr,
            title: title || new URL(urlStr).pathname || rootOrigin,
            text,
          })
        }

        const nextLinks = extractSameOriginLinks(html, new URL(urlStr), rootOrigin, pathPrefix)
        for (const link of nextLinks) {
          if (!visited.has(link) && !queue.includes(link) && queue.length < maxPages * 3) {
            queue.push(link)
          }
        }
      } catch {
        // Skip unreachable or timed-out pages cleanly
      }
    }

    if (crawledPages.length === 0) {
      throw new Error(
        `No readable HTML pages could be crawled from "${startUrl}". Verify the URL is reachable.`
      )
    }

    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 150,
    })

    const pendingChunks: Array<{
      sourceId: string
      chunkIndex: number
      content: string
      metadata: Record<string, unknown>
    }> = []

    const scopeKey = scope.toLowerCase()
    const nowIso = new Date().toISOString().split('T')[0]

    for (const page of crawledPages) {
      const hash = crypto.createHash('sha1').update(page.url).digest('hex').slice(0, 12)
      const pieces = (await splitter.splitText(page.text))
        .map((c) => c.trim())
        .filter((c) => c.length > 30)

      pieces.forEach((piece, idx) => {
        pendingChunks.push({
          sourceId: `${scopeKey}_web_${hash}`,
          chunkIndex: idx,
          content: `Source URL: ${page.url}\nPage Title: ${page.title}\n\n${piece}`,
          metadata: {
            title: page.title,
            url: page.url,
            kbScope: scope,
            crawledAt: nowIso,
            chunkIndex: idx,
          },
        })
      })
    }

    const allVectors: number[][] = []
    let totalTokens = 0
    for (let i = 0; i < pendingChunks.length; i += EMBED_BATCH_SIZE) {
      const slice = pendingChunks.slice(i, i + EMBED_BATCH_SIZE)
      const texts = slice.map((c) => c.content)
      totalTokens += texts.reduce((acc, t) => acc + estimateTokens(t), 0)
      const vectors = await embedBatch(texts, { useBotKey: true })
      allVectors.push(...vectors)
      if (i + EMBED_BATCH_SIZE < pendingChunks.length) {
        await sleep(EMBED_BATCH_DELAY_MS)
      }
    }

    const visibility = scope === 'CLIENT' ? 'PUBLIC' : 'INTERNAL'

    // Replace previous CRAWL_WEB chunks for this kbScope (leaves KB_DOC and DB crawls intact)
    await db.$transaction(async (tx) => {
      await tx.knowledgeChunk.deleteMany({
        where: { kbScope: scope, sourceType: 'CRAWL_WEB' },
      })

      for (let i = 0; i < pendingChunks.length; i++) {
        const chunk = pendingChunks[i]
        const id = `kc_${crypto.randomUUID().replace(/-/g, '')}`
        const vectorLit = formatVectorLiteral(allVectors[i])
        await tx.$executeRawUnsafe(
          `INSERT INTO "KnowledgeChunk" ("id", "sourceType", "sourceId", "chunkIndex", "visibility", "kbScope", "content", "metadata", "embedding", "createdAt", "updatedAt")
           VALUES ($1, 'CRAWL_WEB', $2, $3, $4, $5, $6, $7::jsonb, $8::vector, NOW(), NOW())`,
          id,
          chunk.sourceId,
          chunk.chunkIndex,
          visibility,
          scope,
          chunk.content,
          JSON.stringify(chunk.metadata),
          vectorLit
        )
      }
    })

    const summaryJson: Record<string, unknown> = {
      source: 'WEBSITE',
      startUrl: rootUrl.toString(),
      pagesCrawled: crawledPages.length,
      pageUrls: crawledPages.map((p) => p.url),
      crawledAt: nowIso,
    }

    await db.crawlRun.update({
      where: { id: run.id },
      data: {
        status: 'COMPLETED',
        itemsProcessed: crawledPages.length,
        chunksCreated: pendingChunks.length,
        tokenEstimate: totalTokens,
        summary: summaryJson as any,
        finishedAt: new Date(),
      },
    })

    await recordBotAiAudit({
      userId: opts.triggeredByAdminId ?? null,
      userRole: 'ADMIN',
      task: AI_TASKS.KB_CRAWL_EMBED,
      provider,
      model: embedModel,
      latencyMs: Date.now() - startedAt,
      promptTokens: totalTokens,
      completionTokens: 0,
      status: 'SUCCESS',
    })

    return {
      crawlRunId: run.id,
      kbScope: scope,
      itemsProcessed: crawledPages.length,
      chunksCreated: pendingChunks.length,
      tokenEstimate: totalTokens,
      summary: summaryJson,
    }
  } catch (err: any) {
    await db.crawlRun
      .update({
        where: { id: run.id },
        data: {
          status: 'FAILED',
          errorMessage: String(err?.message || 'Website crawl failed').slice(0, 1000),
          finishedAt: new Date(),
        },
      })
      .catch(() => {})

    await recordBotAiAudit({
      userId: opts.triggeredByAdminId ?? null,
      userRole: 'ADMIN',
      task: AI_TASKS.KB_CRAWL_EMBED,
      provider,
      model: embedModel,
      latencyMs: Date.now() - startedAt,
      status: 'ERROR',
      errorCode: err?.code || 'WEB_CRAWL_ERROR',
    })

    throw err
  }
}
