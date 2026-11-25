import { db } from '@/lib/db'
import { randomUUID } from 'crypto'

export async function ensureInsightArticleTableExists() {
  try {
    await db.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "InsightArticle" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "slug" TEXT NOT NULL UNIQUE,
        "title" TEXT NOT NULL,
        "excerpt" TEXT NOT NULL,
        "content" TEXT NOT NULL,
        "coverImageUrl" TEXT,
        "category" TEXT NOT NULL DEFAULT 'Market Analysis',
        "authorName" TEXT NOT NULL DEFAULT 'Apex Pacific Advisory',
        "authorRole" TEXT DEFAULT 'Senior Acquisition Partner',
        "readTime" TEXT DEFAULT '5 min read',
        "isPublished" BOOLEAN NOT NULL DEFAULT true,
        "isFeatured" BOOLEAN NOT NULL DEFAULT false,
        "displayOrder" INTEGER NOT NULL DEFAULT 0,
        "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "faqs" JSONB,
        "metaTitle" TEXT,
        "metaDescription" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `)
    await db.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "InsightArticle_isPublished_publishedAt_idx" ON "InsightArticle"("isPublished", "publishedAt" DESC)`
    )
    await db.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "InsightArticle_slug_idx" ON "InsightArticle"("slug")`
    )
  } catch (err) {
    console.error('[InsightArticle] ensureInsightArticleTableExists error:', err)
  }
}

export async function getPublishedArticles() {
  await ensureInsightArticleTableExists()
  if (typeof (db as any)?.insightArticle?.findMany === 'function') {
    try {
      return await (db as any).insightArticle.findMany({
        where: { isPublished: true },
        orderBy: [
          { isFeatured: 'desc' },
          { displayOrder: 'asc' },
          { publishedAt: 'desc' },
        ],
      })
    } catch (e) {
      console.warn('Prisma findMany fallback to raw SQL:', e)
    }
  }

  try {
    const rows: any[] = await db.$queryRawUnsafe(`
      SELECT * FROM "InsightArticle"
      WHERE "isPublished" = true
      ORDER BY "isFeatured" DESC, "displayOrder" ASC, "publishedAt" DESC
    `)
    return rows || []
  } catch (err) {
    console.error('getPublishedArticles error:', err)
    return []
  }
}

export async function getInsightArticleBySlug(slug: string) {
  await ensureInsightArticleTableExists()
  if (typeof (db as any)?.insightArticle?.findUnique === 'function') {
    try {
      return await (db as any).insightArticle.findUnique({ where: { slug } })
    } catch (e) {
      console.warn('Prisma findUnique fallback to raw SQL:', e)
    }
  }

  try {
    const rows: any[] = await db.$queryRawUnsafe(
      `SELECT * FROM "InsightArticle" WHERE "slug" = $1 LIMIT 1`,
      slug
    )
    return rows[0] || null
  } catch (err) {
    console.error('getInsightArticleBySlug error:', err)
    return null
  }
}

export async function getInsightArticleById(id: string) {
  await ensureInsightArticleTableExists()
  if (typeof (db as any)?.insightArticle?.findUnique === 'function') {
    try {
      return await (db as any).insightArticle.findUnique({ where: { id } })
    } catch (e) {
      console.warn('Prisma findUnique fallback to raw SQL:', e)
    }
  }

  try {
    const rows: any[] = await db.$queryRawUnsafe(
      `SELECT * FROM "InsightArticle" WHERE "id" = $1 LIMIT 1`,
      id
    )
    return rows[0] || null
  } catch (err) {
    console.error('getInsightArticleById error:', err)
    return null
  }
}

export async function isSlugTaken(slug: string, excludeId?: string): Promise<boolean> {
  await ensureInsightArticleTableExists()
  if (typeof (db as any)?.insightArticle?.findFirst === 'function') {
    try {
      const existing = await (db as any).insightArticle.findFirst({
        where: {
          slug,
          ...(excludeId ? { NOT: { id: excludeId } } : {}),
        },
      })
      return Boolean(existing)
    } catch (e) {
      console.warn('Prisma isSlugTaken fallback to raw SQL:', e)
    }
  }

  try {
    let rows: any[] = []
    if (excludeId) {
      rows = await db.$queryRawUnsafe(
        `SELECT "id" FROM "InsightArticle" WHERE "slug" = $1 AND "id" != $2 LIMIT 1`,
        slug,
        excludeId
      )
    } else {
      rows = await db.$queryRawUnsafe(
        `SELECT "id" FROM "InsightArticle" WHERE "slug" = $1 LIMIT 1`,
        slug
      )
    }
    return rows.length > 0
  } catch (err) {
    console.error('isSlugTaken error:', err)
    return false
  }
}

export async function getAllArticlesAdmin(filters?: {
  category?: string | null
  status?: string | null
  search?: string | null
}) {
  await ensureInsightArticleTableExists()
  if (typeof (db as any)?.insightArticle?.findMany === 'function') {
    try {
      const where: any = {}
      if (filters?.category && filters.category !== 'ALL') where.category = filters.category
      if (filters?.status === 'published') where.isPublished = true
      else if (filters?.status === 'draft') where.isPublished = false
      if (filters?.search) {
        where.OR = [
          { title: { contains: filters.search, mode: 'insensitive' } },
          { excerpt: { contains: filters.search, mode: 'insensitive' } },
        ]
      }
      return await (db as any).insightArticle.findMany({
        where,
        orderBy: [{ displayOrder: 'asc' }, { publishedAt: 'desc' }],
      })
    } catch (e) {
      console.warn('Prisma getAllArticlesAdmin fallback to raw SQL:', e)
    }
  }

  try {
    let sql = `SELECT * FROM "InsightArticle" WHERE 1=1`
    const params: any[] = []
    if (filters?.category && filters.category !== 'ALL') {
      params.push(filters.category)
      sql += ` AND "category" = $${params.length}`
    }
    if (filters?.status === 'published') {
      sql += ` AND "isPublished" = true`
    } else if (filters?.status === 'draft') {
      sql += ` AND "isPublished" = false`
    }
    if (filters?.search) {
      params.push(`%${filters.search}%`)
      sql += ` AND ("title" ILIKE $${params.length} OR "excerpt" ILIKE $${params.length})`
    }
    sql += ` ORDER BY "displayOrder" ASC, "publishedAt" DESC`
    const rows: any[] = await db.$queryRawUnsafe(sql, ...params)
    return rows || []
  } catch (err) {
    console.error('getAllArticlesAdmin error:', err)
    return []
  }
}

export async function createInsightArticle(data: any) {
  await ensureInsightArticleTableExists()
  if (typeof (db as any)?.insightArticle?.create === 'function') {
    try {
      return await (db as any).insightArticle.create({ data })
    } catch (e) {
      console.warn('Prisma create fallback to raw SQL:', e)
    }
  }

  const id = randomUUID()
  const now = new Date()
  const faqsJson = JSON.stringify(Array.isArray(data.faqs) ? data.faqs : [])
  await db.$executeRawUnsafe(
    `INSERT INTO "InsightArticle" (
      "id", "slug", "title", "excerpt", "content", "coverImageUrl",
      "category", "authorName", "authorRole", "readTime", "isPublished",
      "isFeatured", "displayOrder", "publishedAt", "faqs", "metaTitle",
      "metaDescription", "createdAt", "updatedAt"
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, $16, $17, $18, $19
    )`,
    id,
    data.slug,
    data.title,
    data.excerpt,
    data.content,
    data.coverImageUrl || null,
    data.category || 'Market Analysis',
    data.authorName || 'Apex Pacific Advisory',
    data.authorRole || 'Senior Acquisition Partner',
    data.readTime || '5 min read',
    data.isPublished !== undefined ? Boolean(data.isPublished) : true,
    Boolean(data.isFeatured),
    Number(data.displayOrder) || 0,
    data.publishedAt ? new Date(data.publishedAt) : now,
    faqsJson,
    data.metaTitle || data.title,
    data.metaDescription || data.excerpt,
    now,
    now
  )
  return await getInsightArticleById(id)
}

export async function updateInsightArticle(id: string, data: any) {
  await ensureInsightArticleTableExists()
  if (typeof (db as any)?.insightArticle?.update === 'function') {
    try {
      return await (db as any).insightArticle.update({ where: { id }, data })
    } catch (e) {
      console.warn('Prisma update fallback to raw SQL:', e)
    }
  }

  const now = new Date()
  const faqsJson = JSON.stringify(Array.isArray(data.faqs) ? data.faqs : [])
  await db.$executeRawUnsafe(
    `UPDATE "InsightArticle" SET
      "slug" = $2,
      "title" = $3,
      "excerpt" = $4,
      "content" = $5,
      "coverImageUrl" = $6,
      "category" = $7,
      "authorName" = $8,
      "authorRole" = $9,
      "readTime" = $10,
      "isPublished" = $11,
      "isFeatured" = $12,
      "displayOrder" = $13,
      "publishedAt" = COALESCE($14, "publishedAt"),
      "faqs" = $15::jsonb,
      "metaTitle" = $16,
      "metaDescription" = $17,
      "updatedAt" = $18
    WHERE "id" = $1`,
    id,
    data.slug,
    data.title,
    data.excerpt,
    data.content,
    data.coverImageUrl || null,
    data.category || 'Market Analysis',
    data.authorName || 'Apex Pacific Advisory',
    data.authorRole || 'Senior Acquisition Partner',
    data.readTime || '5 min read',
    data.isPublished !== undefined ? Boolean(data.isPublished) : true,
    Boolean(data.isFeatured),
    Number(data.displayOrder) || 0,
    data.publishedAt ? new Date(data.publishedAt) : null,
    faqsJson,
    data.metaTitle || data.title,
    data.metaDescription || data.excerpt,
    now
  )
  return await getInsightArticleById(id)
}

export async function deleteInsightArticle(id: string) {
  await ensureInsightArticleTableExists()
  if (typeof (db as any)?.insightArticle?.delete === 'function') {
    try {
      return await (db as any).insightArticle.delete({ where: { id } })
    } catch (e) {
      console.warn('Prisma delete fallback to raw SQL:', e)
    }
  }

  await db.$executeRawUnsafe(`DELETE FROM "InsightArticle" WHERE "id" = $1`, id)
  return { id }
}
